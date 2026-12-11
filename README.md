[![make.fun competition](https://make.fun/badge/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4.svg)](https://make.fun/bounty/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4)
[![rank](https://make.fun/badge/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4/dxppstef0519/btc-ledger-trend-keeper/rank.svg)](https://make.fun/bounty/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4)
[![reward](https://make.fun/badge/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4/dxppstef0519/btc-ledger-trend-keeper/reward.svg)](https://make.fun/bounty/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4)

# BTC Ledger — Relative-Strength Trend Keeper

Trading bot for the make.fun BTC Ledger bounty: trades ETH, SOL and RAY against BTC
on 15-minute candles over the final 288-step replay. Score is final BTC times
one minus the worst drawdown, so the bot trades rarely and exits fast.

- Entry: EMA(8) above EMA(32) and 32-step momentum above +1% (BTC-quoted),
  buying up to 60% of total holdings, sized to available cash.
- Exit: trend flip, -1.5% stop from entry, or -2.5% trailing stop.
- Local replay on the kit dev window: score ~1.064 vs 1.000 for holding BTC
  and ~0.62 for the kit's one-candle momentum baseline.

Run: `node main.ts` — reads one JSON candle per line on stdin,
writes one JSON decision per line on stdout.
