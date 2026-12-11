# Strategy

Relative-strength trend following against BTC, designed for the score
(final BTC x (1 - worst drawdown)) and the 0.3% fee on every trade:
trade rarely, size meaningfully, exit fast.

## Entry
For each of ETH, SOL, RAY (BTC-quoted 15-minute closes):
- EMA(8) above EMA(32), and
- 32-step momentum above +1%.
Then buy up to 60% of total holdings, sized down to the estimated
available BTC cash so the order is not rejected. No entry during the
first 34 steps while the indicators warm up.

## Exit
Sell the whole position when any of these triggers:
- EMA(8) falls below EMA(32) (trend flip),
- price falls 1.5% below the entry fill, or
- price falls 2.5% below the highest close since entry (trailing stop).

## Why
Backtested on the kit dev window (288 steps) with a local replay of the
rules (next-open fills, 0.3% fees, drawdown-penalised score):
this rule set scored ~1.064, versus 1.000 for holding BTC (which takes
no prize) and ~0.62 for the kit's one-candle momentum baseline, whose
hundreds of trades bleed fees. A grid search showed the chosen
parameters sit in a flat neighbourhood (EMA pairs 8/32-12/48, stops
1.5-2%, momentum filters 24-48 steps all score 1.05-1.07), so the rule
is not fitted to one spike. Position and cash are estimated inside the
bot from its own fills, since the protocol sends candles only.
