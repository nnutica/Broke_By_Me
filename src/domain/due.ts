import { dayInMonth, type LocalDate } from "./cycle";

export interface BillSchedule {
  frequency: "MONTHLY" | "YEARLY";
  dueDay: number;
  /** 1-12 เฉพาะรายปี */
  dueMonth?: number | null;
  startsOn: LocalDate;
  /** จำนวนครั้งทั้งหมดนับจาก startsOn ว่าง = ไม่มีวันจบ */
  count?: number | null;
}

export interface Installments { installments: number | null; installmentsPaid: number }
/** งวดที่ต้องจ่ายในแอพ ไม่รวมที่จ่ายก่อนเริ่มใช้ */
export const installmentCount = (b: Installments) => (b.installments === null ? null : b.installments - b.installmentsPaid);

/** วันครบกำหนดทุกครั้งใน [from, to) */
export function dueDates(b: BillSchedule, from: LocalDate, to: LocalDate): LocalDate[] {
  // ต้องนับจากงวดแรกเสมอ ถึงจะรู้ว่าหมดเมื่อไหร่
  if (b.count != null) return dueDates({ ...b, count: null }, b.startsOn, to).slice(0, b.count).filter((d) => d >= from);
  const start = b.startsOn > from ? b.startsOn : from;
  const [y, m] = start.split("-").map(Number);
  const [ty, tm] = to.split("-").map(Number);
  const out: LocalDate[] = [];
  for (let k = y * 12 + m - 1; k <= ty * 12 + tm - 1; k++) {
    if (b.frequency === "YEARLY" && (k % 12) + 1 !== b.dueMonth) continue;
    const d = dayInMonth(Math.floor(k / 12), k % 12, b.dueDay);
    if (d >= start && d < to) out.push(d);
  }
  return out;
}
