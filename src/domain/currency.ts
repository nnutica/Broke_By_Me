import type { LocalDate } from "./cycle";
import type { Satang } from "./money";

export const CURRENCIES = [
  { code: "USD", name: "ดอลลาร์สหรัฐ" },
  { code: "EUR", name: "ยูโร" },
  { code: "JPY", name: "เยน" },
  { code: "GBP", name: "ปอนด์" },
  { code: "CNY", name: "หยวน" },
  { code: "KRW", name: "วอน" },
  { code: "SGD", name: "ดอลลาร์สิงคโปร์" },
  { code: "HKD", name: "ดอลลาร์ฮ่องกง" },
  { code: "TWD", name: "ดอลลาร์ไต้หวัน" },
  { code: "AUD", name: "ดอลลาร์ออสเตรเลีย" },
  { code: "CAD", name: "ดอลลาร์แคนาดา" },
  { code: "CHF", name: "ฟรังก์สวิส" },
  { code: "MYR", name: "ริงกิต" },
  { code: "INR", name: "รูปี" },
] as const;

/** thb = กี่บาทต่อ 1 หน่วยของสกุลนั้น */
export interface Rate { currency: string; thb: number; asOf: LocalDate }

export const toThb = (amount: string | number, thb: number): Satang => Math.round(Number(amount) * thb * 100);

/** แปลงคำตอบที่เทียบกับ USD ให้เป็นบาทต่อหน่วย สกุลที่ตัวเลขใช้ไม่ได้ถูกข้าม */
export function ratesInThb(rows: { date: string; quote: string; rate: number }[]): Rate[] {
  const usd = new Map([["USD", 1], ...rows.map((r) => [r.quote, r.rate] as const)]);
  const thb = rows.find((r) => r.quote === "THB");
  if (!thb || !(thb.rate > 0)) return [];
  return CURRENCIES.flatMap(({ code }) => {
    const rate = usd.get(code);
    return rate && rate > 0 && Number.isFinite(rate) ? [{ currency: code, thb: thb.rate / rate, asOf: thb.date }] : [];
  });
}
