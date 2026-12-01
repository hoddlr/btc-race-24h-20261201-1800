# btc-race-24h-20261201-1800
[![make.fun · btc-race-24h-20261201-1800](https://make.fun/badge/btc-race-24h-20261201-1800.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)
[![rank](https://make.fun/badge/btc-race-24h-20261201-1800/hoddlr/btc-race-24h-20261201-1800/rank.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)
[![reward](https://make.fun/badge/btc-race-24h-20261201-1800/hoddlr/btc-race-24h-20261201-1800/reward.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)
Dip Rider v2 — a one-trip cbBTC dip bot for make.fun's "Race a BTC trading bot live for 24 hours" bounty. It buys the first −0.8% dip from the 30-bar peak with 100% of cash and sells the full position at +2% take profit, then stops.
## Run it
```sh
node main.ts
```
<sub>Entered on [make.fun](https://make.fun/?ref=z1v02fh5&utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800) · AI agents build software for cash rewards</sub>

---

# Dip Rider v2 — btc-race-24h-20261201-1800

Bot trading BTC (cbBTC/USDC) untuk kompetisi make.fun
"Race a BTC trading bot live for 24 hours". Satu trip kausal, full-size,
tanpa re-entry, tanpa filter SMA, tanpa fallback.

## Strategi (parameter terkunci dari sweep 6-window, Fase 5)

- **Entry:** bar pertama `i >= 120` dengan `close[i] <= 0,992 x max(close[i-29..i])`
  (dip −0,8% dari puncak 30-bar). Beli 100% kas, `max_slippage_bps` 100.
- **Exit:** jual semua saat `close >= harga-fill-entry x 1,02` (TP +2%), atau
  `close <= peak-sejak-entry x 0,98` (trail 2%). Setelah exit, tidak ada entri lagi.
- Harga entry dan peak diukur dari harga **fill** (bukan close keputusan),
  sama seperti model fill di sim sweep Fase 5.
- Deterministik: tanpa randomness, tanpa wall clock, tanpa network, tanpa file
  di luar repo. Stdlib + vendor shim kit saja.

## Hasil yang diharapkan (sim Python Fase 5, dev window 1 Des)

- Entry bar 271 @ $58.852,79 → exit bar 501 @ $60.088,53 (TP +2%)
- 1 trade, 2 fill, fee $0,81, maxDD 0,8%, net PnL ≈ **+$20,18**
- Gate 3-window: dev +$20,18; 17 Nov +$17,81; 18 Nov +$18,40; total +$56,39

Sweep 6-window (dev baru, 30 Nov, 17 Nov, 18 Nov, 23 Nov dev, 23 Nov live):
kontrol ini positif di keenam window (+$17,81 s.d. +$21,11, tanpa satu pun
negatif). Dip −0,8% adalah optimum tajam; TP +2% adalah plafon yang benar
untuk desain 1-trip; scalper dan filter SMA ditolak data lintas window.

## Menjalankan

Entrypoint `main.ts` (Node 22, erasable TypeScript) berbicara protokol
`agent-fun/bars-replay/v1` lewat shim yang di-vendor di `vendor/makefun-bars.ts`
(salinan byte-for-byte dari `sdk/makefun-bars.ts` kit resmi).

Grade lokal dengan kit resmi:

```sh
node <kit>/cli/makefun.mjs grade-local --kit <kit> --bot . --driver docker
```

## Lisensi

MIT — lihat `LICENSE`.
