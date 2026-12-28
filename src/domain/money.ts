/** จำนวนเต็มหน่วยสตางค์ */
export type Satang = number;

const MAX_BAHT = 1_000_000_000;

/** อ่านยอดเงินที่ผู้ใช้พิมพ์ รับ comma และเลขไทย คืน null เมื่ออ่านไม่ได้หรือไม่มากกว่า 0 */
export function parseBaht(raw: string): Satang | null {
  const s = raw
    .replace(/[๐-๙]/g, (d) => String(d.charCodeAt(0) - 0x0e50))
    .replace(/[,\s]/g, "");
  const m = /^(\d*)(?:\.(\d{1,2}))?$/.exec(s);
  if (!m || (!m[1] && !m[2]) || m[1].length > 12) return null;
  const baht = Number(m[1] || 0);
  const satang = baht * 100 + Number((m[2] ?? "").padEnd(2, "0"));
  return satang > 0 && baht <= MAX_BAHT ? satang : null;
}

/** เหมือน parseBaht แต่ยอมรับ 0 และช่องว่าง (= 0) */
export function parseBahtOrZero(raw: string): Satang | null {
  return /^[\s0๐.]*$/.test(raw) ? 0 : parseBaht(raw);
}

export function formatBaht(s: Satang): string {
  const abs = Math.abs(Math.round(s));
  const baht = Math.floor(abs / 100).toLocaleString("en-US");
  const rest = abs % 100;
  return (s < 0 && abs ? "−" : "") + baht + (rest ? "." + String(rest).padStart(2, "0") : "");
}
