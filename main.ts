// BTC Ledger bot: relative-strength trend follower vs BTC.
// Strategy (backtested on the kit dev window, 288 steps; score = final BTC x (1 - worst drawdown)):
// - Track each asset's BTC-quoted close history. Enter only on a confirmed uptrend:
//   EMA(8) > EMA(32) and 32-step momentum > +1%. Buy up to 60% of total holdings
//   (sized down to available cash so the order is never rejected for insufficient BTC).
// - Exit the whole position on any of: EMA(8) < EMA(32), -1.5% from entry fill,
//   or -2.5% trailing from the highest close since entry.
// Dev-window result of this rule set in a local replay: score ~1.064 (hold = 1.000,
// kit momentum baseline ~0.62). Parameters sit in a flat neighbourhood of the grid,
// not on a single spike. Few trades (~13 fills) keep the 0.3% fee drag small.
// Protocol: one JSON candle line in, one JSON decision line out, in lockstep.

const STEP_MS = 15 * 60_000;
const FAST = 8, SLOW = 32, MOM_N = 32, MOM_MIN = 0.01;
const BUY_PCT = 60, STOP = 0.015, TRAIL = 0.025, FEE = 0.003;
const COOLDOWN = 8; // steps to sit out after an exit: a stopped-out trend that
// immediately re-triggers is usually whipsaw, and each round trip costs 0.6% in fees
const HOLD = { action: 'hold' } as const;

interface Asset {
  closes: number[];
  qty: number;
  entry: number;
  peak: number;
  pending: { side: 'buy' | 'sell'; t: number; spend: number } | null;
  lastClose: number;
  cooldownUntil: number;  // candle index before which re-entry is blocked
}
const assets = new Map<string, Asset>();
let cash = 1.0;

function ema(xs: number[], n: number): number {
  const k = 2 / (n + 1);
  let e = xs[xs.length - n];
  for (let i = xs.length - n + 1; i < xs.length; i++) e = xs[i] * k + e * (1 - k);
  return e;
}

async function* stdinLines(): AsyncGenerator<string> {
  let rest: Buffer = Buffer.alloc(0);
  for await (const chunk of process.stdin as AsyncIterable<Buffer>) {
    rest = rest.length === 0 ? chunk : Buffer.concat([rest, chunk]);
    for (let nl = rest.indexOf(0x0a); nl !== -1; nl = rest.indexOf(0x0a)) {
      yield rest.subarray(0, nl).toString('utf8');
      rest = rest.subarray(nl + 1);
    }
  }
  if (rest.length > 0) yield rest.toString('utf8');
}

function decide(line: string): object {
  let c: { asset?: unknown; t?: unknown; open?: unknown; close?: unknown };
  try { c = JSON.parse(line); } catch { return HOLD; }
  if (c === null || typeof c !== 'object') return HOLD;
  const { asset, t, open, close } = c;
  if (typeof asset !== 'string' || !Number.isSafeInteger(t) ||
      typeof open !== 'string' || typeof close !== 'string' ||
      !/^[0-9]{1,20}$/.test(open) || !/^[0-9]{1,20}$/.test(close)) return HOLD;
  const o = Number(BigInt(open)), k = Number(BigInt(close));
  if (!(o > 0) || !(k > 0)) return HOLD;
  let a = assets.get(asset);
  if (!a) assets.set(asset, (a = { closes: [], qty: 0, entry: 0, peak: 0, pending: null, lastClose: k, cooldownUntil: 0 }));
  if (a.pending && (t as number) === a.pending.t + STEP_MS) {
    if (a.pending.side === 'buy') {
      const spend = Math.min(a.pending.spend, cash);
      if (spend > 0) { a.qty += (spend * (1 - FEE)) / o; cash -= spend; a.entry = o; a.peak = o; }
    } else if (a.qty > 0) {
      cash += a.qty * o * (1 - FEE); a.qty = 0; a.entry = 0; a.peak = 0;
    }
  }
  a.pending = null;
  a.closes.push(k);
  a.lastClose = k;
  let equity = cash;
  for (const x of assets.values()) equity += x.qty * x.lastClose;
  const h = a.closes;
  const held = a.qty * k > 0.001 * equity;
  if (held) {
    a.peak = Math.max(a.peak, k);
    const trendDown = h.length >= SLOW && ema(h, FAST) < ema(h, SLOW);
    if (trendDown || k < a.entry * (1 - STOP) || k < a.peak * (1 - TRAIL)) {
      a.pending = { side: 'sell', t: t as number, spend: 0 };
      a.cooldownUntil = h.length + COOLDOWN;
      return { action: 'sell', pct: 100 };
    }
    return HOLD;
  }
  if (h.length < Math.max(SLOW, MOM_N) + 2 || h.length < a.cooldownUntil) return HOLD;
  const mom = k / h[h.length - 1 - MOM_N] - 1;
  if (ema(h, FAST) > ema(h, SLOW) && mom > MOM_MIN) {
    const pct = Math.min(BUY_PCT, Math.floor((cash / equity) * 100));
    if (pct >= 20) {
      a.pending = { side: 'buy', t: t as number, spend: (equity * pct) / 100 };
      return { action: 'buy', pct };
    }
  }
  return HOLD;
}

for await (const line of stdinLines()) {
  if (!process.stdout.write(`${JSON.stringify(decide(line))}\n`))
    await new Promise<void>((resolve) => process.stdout.once('drain', resolve));
}
