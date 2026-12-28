/** วันที่ตามปฏิทินไทย รูปแบบ YYYY-MM-DD */
export type LocalDate = string;

const DAY = 86_400_000;
const bangkok = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok", year: "numeric", month: "2-digit", day: "2-digit" });

export const todayBangkok = (now: Date = new Date()): LocalDate => bangkok.format(now);

const ms = (d: LocalDate) => Date.parse(d + "T00:00:00Z");
const iso = (t: number): LocalDate => new Date(t).toISOString().slice(0, 10);

export const isLocalDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(ms(s)) && iso(ms(s)) === s;
export const addDays = (d: LocalDate, n: number): LocalDate => iso(ms(d) + n * DAY);
export const daysUntil = (today: LocalDate, target: LocalDate): number => Math.round((ms(target) - ms(today)) / DAY);

/** วันที่ day ของเดือนนั้น ถ้าเดือนสั้นกว่าใช้วันสุดท้าย month เริ่มที่ 0 และเกิน 11 ได้ */
export function dayInMonth(year: number, month: number, day: number): LocalDate {
  const last = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return iso(Date.UTC(year, month, Math.min(day, last)));
}

/** วันเงินออกครั้งแรกที่อยู่หลัง after */
export function nextPayDate(after: LocalDate, payDay: number): LocalDate {
  const [y, m] = after.split("-").map(Number);
  const same = dayInMonth(y, m - 1, payDay);
  return same > after ? same : dayInMonth(y, m, payDay);
}

/** วันจบรอบที่เริ่มวัน start ถ้ารอบก่อนเงินออกเร็วกว่าปกติ จะไม่ได้รอบที่สั้นแค่ไม่กี่วัน */
export function cycleEnd(start: LocalDate, payDay: number): LocalDate {
  const next = nextPayDate(start, payDay);
  return daysUntil(start, next) < 15 ? nextPayDate(next, payDay) : next;
}

/** วันเงินออกครั้งล่าสุดที่ไม่เกิน on */
export function lastPayDate(on: LocalDate, payDay: number): LocalDate {
  const [y, m] = on.split("-").map(Number);
  const same = dayInMonth(y, m - 1, payDay);
  return same <= on ? same : dayInMonth(y, m - 2, payDay);
}

const MONTHS = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
export const thaiDay = (d: LocalDate) => `${Number(d.slice(8))} ${MONTHS[Number(d.slice(5, 7)) - 1]}`;
export const thaiMonth = (d: LocalDate) => `${MONTHS[Number(d.slice(5, 7)) - 1]} ${Number(d.slice(0, 4)) + 543}`;
