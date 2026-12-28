import type { Satang } from "./money";

export type Forecast =
  | { enough: false }
  | { enough: true; avgPerDay: Satang; endBalance: Satang; runsOutInDays: number | null };

/** ทายจากค่าเฉลี่ย 7 วันก่อนวันนี้ ต้องมีรายจ่ายอย่างน้อย 3 วันถึงจะทาย */
export function forecast(i: { available: Satang; last7Days: Satang[]; daysLeft: number }): Forecast {
  if (i.last7Days.filter((x) => x > 0).length < 3) return { enough: false };
  const avgPerDay = Math.round(i.last7Days.reduce((a, b) => a + b, 0) / i.last7Days.length);
  const endBalance = i.available - avgPerDay * i.daysLeft;
  const runsOutInDays = endBalance < 0 ? Math.max(0, Math.floor(i.available / avgPerDay)) : null;
  return { enough: true, avgPerDay, endBalance, runsOutInDays };
}

/** ยอดสิ้นวันย้อนหลัง ช่องสุดท้ายคือวันนี้ */
export function balanceHistory(availableNow: Satang, spendByDay: Satang[]): Satang[] {
  const out = new Array<Satang>(spendByDay.length);
  let v = availableNow;
  for (let d = spendByDay.length - 1; d >= 0; d--) {
    out[d] = v;
    v += spendByDay[d];
  }
  return out;
}
