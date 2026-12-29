import type { Satang } from "./money";

/** ระดับเงินที่เหลือของรอบนี้ มีคำกำกับเสมอ ไม่ให้สีบอกอยู่อย่างเดียว */
export const LEVELS = {
  ok: { label: "เหลือเกินครึ่ง", color: "#a2e326" },
  low: { label: "เริ่มน้อยแล้ว", color: "#ffd02e" },
  critical: { label: "ใกล้หมดแล้ว", color: "#ff8427" },
  broke: { label: "หมดแล้ว", color: "#ff4f4f" },
} as const;
export type Level = keyof typeof LEVELS;

/** ส่วนที่เหลือเทียบกับเงินที่ใช้ได้ทั้งรอบ 0-100 */
export const percentLeft = (available: Satang, spent: Satang) => (available <= 0 ? 0 : Math.max(1, Math.round((available / (available + Math.max(0, spent))) * 100)));

/** ถ้าใช้แบบนี้ต่อแล้วเงินหมดก่อนเงินเดือนออก ต้องเตือนตั้งแต่ตอนที่ยังดูเหลือเยอะ */
export function moneyLevel(available: Satang, spent: Satang, runsOut: boolean): Level {
  if (available <= 0) return "broke";
  const left = percentLeft(available, spent);
  if (left <= 20) return "critical";
  return left <= 50 || runsOut ? "low" : "ok";
}
