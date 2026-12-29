import { describe, expect, it } from "vitest";
import { ratesInThb, toThb } from "./currency";

const rows = [["THB", 34.5], ["EUR", 0.92], ["JPY", 150], ["GBP", 0], ["XXX", 5]].map(([quote, rate]) => ({ date: "2026-12-29", quote: quote as string, rate: rate as number }));

describe("เงินต่างประเทศ", () => {
  it("แปลงเรทที่เทียบกับ USD เป็นบาทต่อหน่วย ข้ามสกุลที่ใช้ไม่ได้", () => {
    const rates = ratesInThb(rows);
    expect(rates.map((r) => r.currency)).toEqual(["USD", "EUR", "JPY"]);
    expect(rates[0]).toEqual({ currency: "USD", thb: 34.5, asOf: "2026-12-29" });
    expect(rates[1].thb).toBeCloseTo(37.5);
    expect(rates[2].thb).toBeCloseTo(0.23);
    expect(ratesInThb(rows.slice(1))).toEqual([]);
  });
  it("ปัดเป็นสตางค์", () => expect([toThb("20", 34.5), toThb("9.99", 34.5), toThb("1500", 0.23)]).toEqual([69000, 34466, 34500]));
});
