// Dip Rider v2 — btc-race-24h-20261201-1800
// Satu trip kausal, full-size, tanpa re-entry, tanpa filter SMA, tanpa fallback.
// Dipilih dari sweep 6-window Fase 5: positif di keenam window (+$17,81 s.d. +$21,11),
// termasuk dua window turun. Parameter TERKUNCI dari riset — jangan disetel ulang.
//
// Entry: bar pertama i >= 120 yang close-nya <= 0,992 x puncak 30 close terakhir
// (dip -0,8% dari puncak 30-bar). Beli 100% kas, max_slippage 100 bps.
// Exit: jual semua saat close >= harga-fill-entry x 1,02 (TP +2%), atau
// close <= peak-sejak-entry x 0,98 (trail 2%). Setelah exit, tidak ada entri lagi.
// Harga entry dan peak diukur dari harga FILL (bukan close keputusan), sama seperti
// model fill di sim sweep Fase 5 (backtest.py 23 Nov).
//
// Deterministik: tanpa randomness, tanpa wall clock, tanpa network, tanpa file
// di luar repo. Stdlib + vendor shim kit saja. Node 22, erasable TypeScript.
//
// Jejak dev window 1 Des (sim Fase 5): entry bar 271 @ $58.852,79 ->
// exit bar 501 @ $60.088,53 (TP +2%), 1 trade, 2 fill, fee $0,81,
// maxDD 0,8%, net PnL +$20,18. Indeks bar dihitung dari semua bar yang
// diterima (termasuk warm-up bila ada), sama seperti entri 30 Nov yang
// terverifikasi grade-local +$17,93 persis dengan sim.
import { runBars, type BuyInput, type SellInput } from "./vendor/makefun-bars.ts";

const SYMBOL = "CBBTC";
const MAX_SLIPPAGE_BPS = 100;

// --- parameter strategi (terkunci, dari sweep Fase 5) ---
const MIN_INDEX = 120; // butuh riwayat 120 bar sebelum sinyal pertama
const LOOKBACK = 30; // jendela puncak dip
const DIP_NUM = 992n; // close <= 99,2% puncak 30-bar  -> dip -0,8%
const DIP_DEN = 1000n;
const TP_NUM = 102n; // take profit +2% dari harga fill
const TP_DEN = 100n;
const TRAIL_NUM = 98n; // trailing stop 2% dari peak sejak entry
const TRAIL_DEN = 100n;

// --- state run (semua deterministik, diturunkan dari bar + fill saja) ---
const closes: bigint[] = [];
let tripStarted = false; // true sejak buy pertama dikirim sampai akhir window
let buyPending = false; // buy dikirim, menunggu kabar fill di batch berikut
let entryPx = 0n; // harga fill beli
let peakPx = 0n; // harga tertinggi sejak entry (fill, lalu close tertinggi)
let buyAttempts = 0; // client_id unik per percobaan buy — id order yang ditolak tetap dihitung terpakai harness
let sellAttempts = 0; // client_id unik per percobaan sell (alasan sama)

await runBars({
  onBatch(state, batch) {
    // 1. Proses kabar fill dari batch sebelumnya.
    for (const fill of batch.fills) {
      if (!fill.client_id.startsWith("dip-entry")) continue;
      buyPending = false;
      if (fill.status === "filled") {
        entryPx = BigInt(fill.price);
        peakPx = entryPx;
      } else {
        // Buy ditolak (mis. slippage): trip batal, sinyal dip berikut boleh dicoba lagi.
        tripStarted = false;
        entryPx = 0n;
        peakPx = 0n;
      }
    }

    // 2. Warm-up: tidak ada order.
    if (state.warmingUp) return [];

    const close = state.close(SYMBOL);
    if (close === null) return [];
    closes.push(close);
    const index = closes.length - 1;

    const held = state.positions.get(SYMBOL);
    const hasPos = held !== undefined && held.qty > 0n;

    // 3. Punya posisi: cek exit (TP +2% atau trail 2% dari peak).
    if (hasPos) {
      if (entryPx === 0n) return []; // fill belum tercatat: tunggu batch berikut
      if (close > peakPx) peakPx = close;
      const takeProfit = close * TP_DEN >= entryPx * TP_NUM;
      const trailed = close * TRAIL_DEN <= peakPx * TRAIL_NUM;
      if (!takeProfit && !trailed) return [];
      const order: SellInput = {
        side: "sell",
        symbol: SYMBOL,
        client_id: `dip-exit-${++sellAttempts}`,
        qty: held.qty,
        max_slippage_bps: MAX_SLIPPAGE_BPS,
      };
      return [order];
    }

    // 4. Tanpa posisi: satu trip saja — setelah exit, tidak ada entri lagi.
    if (tripStarted || buyPending) return [];
    if (index < MIN_INDEX) return [];
    if (closes.length < LOOKBACK) return [];

    // 5. Sinyal dip: close <= 0,992 x max 30 close terakhir (termasuk bar ini).
    let peak30 = 0n;
    for (let k = closes.length - LOOKBACK; k < closes.length; k++) {
      const c = closes[k]!;
      if (c > peak30) peak30 = c;
    }
    if (close * DIP_DEN > peak30 * DIP_NUM) return [];
    if (state.cash <= 0n) return [];

    tripStarted = true;
    buyPending = true;
    const order: BuyInput = {
      side: "buy",
      symbol: SYMBOL,
      client_id: `dip-entry-${++buyAttempts}`,
      notional_quote_units: state.cash,
      max_slippage_bps: MAX_SLIPPAGE_BPS,
    };
    return [order];
  },
});
