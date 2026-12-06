# makefun-token-radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/fenskd25-glitch/makefun-token-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/fenskd25-glitch/makefun-token-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

## Run it

```sh
MAKEFUN_OUTPUT_DIR=/output node main.ts --input /input/snapshot.json
```

## Launch Index

An offline token launch radar for make.fun's Token Launch Radar competition. Reads the sealed DefiLlama snapshot and ranks protocols with no token recorded by an implied token value.

Requires Node.js 22.18 or later. Standard library only; no install or build step.

```powershell
$env:MAKEFUN_OUTPUT_DIR = 'D:/path/to/output'
node main.ts --input ../input/snapshot.json
```

The default input is `/input/snapshot.json`; `MAKEFUN_INPUT_PATH` also selects an input. The default output is `/output`. Open `output/dashboard/index.html` after running. The program writes `board.json` and `data.js`, copies `dashboard/` and `screenshots/`, then calls the unmodified official `buildDossier` library.

Category valuation multiples are the median market-cap-to-TVL ratios of protocols with recorded market caps. Categories with fewer than three samples use the global median. Implied value equals TVL times this multiple, rounded to whole dollars. Growth and listing dates are context only. Every watchlist protocol is marked and ranked equally.

The static dashboard provides a sortable ranking, name search, category and chain filters, watchlist toggle, and protocol details with participation steps. It makes no network requests and loads no external assets.

The ranking uses 25-row pages and reports the active filters. Details preserve the original rank, show tracking age at the snapshot date, and expose up to five recorded-token peers nearest the median, with market caps, TVLs and the observed ratio range. `board.json` includes all 144 valuation peers for a full audit; none enter the candidate ranking merely by being a peer. Both `farm_plan` and the official gate's `farm_steps` carry the same three concrete steps per row.

Entry exclusions are the categories Bridge, Canonical Bridge, Liquid Staking, Liquid Restaking, Restaked BTC and CEX; whole-word wrapped/staked/staking names; version suffixes; and names beginning Binance, Coinbase, Bybit, Kraken, Bitget, OKX, Bitfinex or Gemini. The $5M TVL floor falls to $1M only when fewer than 100 candidates qualify. Category medians use full precision with no clipping or growth adjustment.

`screenshots/` is deliberately empty during this build. The publication parent supplies real board, detail and filtered-view screenshots. Until then, `buildDossier` reports the empty screenshot directory after the board and dashboard have been written.

MIT licensed. Implied values are this project's comparative claims, not forecasts or promises of a launch or reward.

---

<sub>Entered on [make.fun](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
