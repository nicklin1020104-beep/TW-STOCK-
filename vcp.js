// VCP 收斂：股價強勢、最近 10 天波動收窄、量縮（賣壓變少），等突破
// ① 近 10 日價格區間（最高－最低）÷ 最低 < 8%
// ② 近 10 日均量 ≤ 前一波上漲均量的 65%
// ③ 收盤在 50 日線之上，且距 52 週高點不超過 25%
const P = {
  RANGE_DAYS: 10, // 收斂天數
  RANGE_MAX: 8, // 區間 %
  VOL_MAX: 0.65, // 量縮倍數
  MA: 50,
  FROM_HIGH_MAX: 25, // 距 52 週高點 %
  YEAR: 250, // 52 週約 250 個交易日
  LEG_LOOK: 60, // 往前找「前一波上漲」的範圍（收斂之前）
  LEG_MIN_UP: 10, // 一波上漲至少漲幅 %
  MIN_BARS: 60,
};

function findVcp(allDays, AT, opts = {}) {
  const { filter = () => true } = opts;
  const today = allDays[AT].data;
  const out = [];
  for (const code of Object.keys(today)) {
    const q = today[code];
    if (q.close == null || !filter(code)) continue;
    const bars = [];
    for (let i = Math.max(0, AT - P.YEAR + 1); i <= AT; i++) {
      const b = allDays[i].data[code];
      if (!b || b.close == null || b.vol == null) continue;
      bars.push(b.high != null && b.low != null ? b : { ...b, high: Math.max(b.open || b.close, b.close), low: Math.min(b.open || b.close, b.close) });
    }
    if (bars.length < P.MIN_BARS) continue;
    const n = bars.length, close = q.close;
    // ③ 強勢股：50 日線之上、離 52 週高點不遠
    const ma = bars.slice(n - P.MA).reduce((a, b) => a + b.close, 0) / P.MA;
    const high52 = Math.max(...bars.map((b) => b.high));
    const fromHigh = (1 - close / high52) * 100;
    if (close <= ma || fromHigh > P.FROM_HIGH_MAX) continue;
    // ① 近 10 日價格收斂
    const win = bars.slice(n - P.RANGE_DAYS);
    const hi10 = Math.max(...win.map((b) => b.high)), lo10 = Math.min(...win.map((b) => b.low));
    const range = (hi10 / lo10 - 1) * 100;
    if (range >= P.RANGE_MAX) continue;
    // ② 前一波上漲：收斂前 60 天內的最高點，往前找它之前的最低點，這段就是上漲波
    const pre = bars.slice(Math.max(0, n - P.RANGE_DAYS - P.LEG_LOOK), n - P.RANGE_DAYS);
    if (pre.length < 15) continue;
    let H = 0;
    pre.forEach((b, i) => { if (b.high >= pre[H].high) H = i; });
    let L = 0;
    for (let i = 0; i <= H; i++) if (pre[i].low <= pre[L].low) L = i;
    if (H - L < 3) continue;
    const legUp = (pre[H].high / pre[L].low - 1) * 100;
    if (legUp < P.LEG_MIN_UP) continue;
    const legVol = pre.slice(L, H + 1).reduce((a, b) => a + b.vol, 0) / (H - L + 1);
    const vol10 = win.reduce((a, b) => a + b.vol, 0) / win.length;
    const volRatio = vol10 / legVol;
    if (!(volRatio <= P.VOL_MAX)) continue;
    const prev = bars[n - 2].close;
    out.push({
      code, name: q.name, mkt: q.mkt, close, chg: prev ? (close / prev - 1) * 100 : null,
      range, volRatio, vsMa: (close / ma - 1) * 100, fromHigh, high52,
      pivot: hi10, toPivot: (close / hi10 - 1) * 100,
      legUp, legDays: H - L + 1, lots: Math.round(q.vol / 1000),
      path: bars.slice(n - 60).map((b) => b.close),
    });
  }
  return out.sort((a, b) => a.range - b.range);
}

module.exports = { findVcp, VCP_PARAMS: P };
