import { describe, expect, it } from "vitest";
import { computeTax, whatIf } from "./engine";
import { rulesFor } from "./rules";
import { salaryForYear } from "./salary";
import type { Income, Section, TaxInput } from "./types";

const R = rulesFor(2569);
const B = (n: number) => n * 100;
const inc = (section: Section, baht: number, more: Partial<Income> = {}): Income => ({ section, payer: "x", gross: B(baht), withheld: 0, ...more });
const main: TaxInput = { incomes: [inc(1, 360_000)], deductions: { social_security: B(10_500) } };
const used = (i: TaxInput, id: string) => computeTax(i, R).deductions.find((d) => d.id === id)!.used;
/** เงินได้ 40(4) ไม่มีค่าใช้จ่าย จึงใช้ตั้งเงินได้สุทธิให้ได้ค่าที่ต้องการ */
const net = (baht: number) => computeTax({ incomes: [inc(4, baht + 60_000)], deductions: {} }, R);

describe("ภาษี 2569", () => {
  it("เงินเดือน 30,000", () => expect(computeTax(main, R)).toMatchObject({ net: B(189_500), tax: B(1_975) }));
  it("ขอบขั้นภาษี", () => {
    expect(net(150_000).progressive).toBe(0);
    expect(net(150_001).progressive).toBe(5);
    expect(net(300_000).progressive).toBe(B(7_500));
    expect(net(6_000_000).progressive).toBe(B(1_265_000 + 350_000));
  });
  it("ยังไม่กรอกอะไรเลย", () => expect(computeTax({ incomes: [], deductions: {} }, R)).toMatchObject({ tax: 0, net: 0, balance: 0 }));
  it("เพดานกลุ่มและเพดานตามรายได้", () => {
    const i: TaxInput = { incomes: main.incomes, deductions: { life_insurance: B(90_000), health_insurance: B(25_000), rmf: B(200_000) } };
    expect(used(i, "life_insurance") + used(i, "health_insurance")).toBe(B(100_000));
    expect(used(i, "rmf")).toBe(B(108_000));
  });
  it("ตรงกับตัวอย่างที่เผยแพร่", () => {
    // jibijubu.com/blog/file-tax-online-2569: เงินเดือน 70,000 ลดหย่อน 70,500 เทียบกับ 180,500 ต่างกัน 16,500
    const at70k = (deductions: TaxInput["deductions"]) => computeTax({ incomes: [inc(1, 840_000)], deductions }, R);
    const before = at70k({ social_security: B(10_500) });
    const after = at70k({ social_security: B(10_500), life_insurance: B(25_000), parents_health: B(15_000), rmf: B(40_000), parents: B(30_000) });
    expect([before.totalDeductions, after.totalDeductions]).toEqual([B(70_500), B(180_500)]);
    expect(before.tax - after.tax).toBe(B(16_500));
    // thaipbs.or.th/news/content/574802: เงินเดือน 30,000 ต้องลดหย่อนเพิ่มอีก 39,500 ถึงจะไม่เสียภาษี
    expect(computeTax({ ...main, deductions: { ...main.deductions, rmf: B(39_500) } }, R).tax).toBe(0);
    expect(computeTax({ ...main, deductions: { ...main.deductions, rmf: B(39_400) } }, R).tax).toBe(B(5));
  });
  it("ประกันบำนาญใช้วงเงินประกันชีวิตที่เหลือก่อน", () => {
    const i = (life: number, pension: number): TaxInput => ({ incomes: [inc(1, 2_000_000)], deductions: { life_insurance: B(life), pension_insurance: B(pension) } });
    expect(used(i(0, 400_000), "pension_insurance")).toBe(B(300_000));
    expect(used(i(100_000, 400_000), "pension_insurance")).toBe(B(200_000));
    expect(used(i(70_000, 50_000), "pension_insurance")).toBe(B(50_000));
    // ส่วนที่ใช้วงเงินประกันชีวิตไม่กินเพดานกลุ่มเกษียณ
    expect(used({ ...i(0, 300_000), deductions: { pension_insurance: B(300_000), rmf: B(500_000) } }, "rmf") + used({ ...i(0, 300_000), deductions: { pension_insurance: B(300_000), rmf: B(500_000) } }, "pension_insurance")).toBe(B(600_000));
  });
  it("กองทุนสำรองเลี้ยงชีพคิด 15% จากเงินเดือน ไม่รวมงานนอก", () => expect(used({ incomes: [inc(1, 360_000), inc(2, 300_000)], deductions: { provident: B(90_000) } }, "provident")).toBe(B(54_000)));
  it("ประณีตศิลป์เหมา 60%", () => expect(computeTax({ incomes: [inc(6, 100_000, { subtype: "art" })], deductions: {} }, R).expense).toBe(B(60_000)));
  it("บริจาค 2 เท่าหักก่อน แต่ละอย่างไม่เกิน 10% ของที่เหลือ", () => {
    const i: TaxInput = { incomes: main.incomes, deductions: { donation: B(50_000), donation_double: B(5_000) } };
    expect(used(i, "donation_double")).toBe(B(10_000));
    expect(used(i, "donation")).toBe(B(19_000)); // 10% ของ 200,000 - 10,000
  });
  it("เงินเดือนกับฟรีแลนซ์ใช้เพดาน 100,000 ร่วมกัน", () => expect(computeTax({ incomes: [inc(1, 360_000), inc(2, 300_000)], deductions: {} }, R).expense).toBe(B(100_000)));
  it("เปลี่ยนงานกลางปีได้ผลเท่ากับนายจ้างเดียว", () =>
    expect(computeTax({ ...main, incomes: [inc(1, 180_000), inc(1, 180_000)] }, R).tax).toBe(B(1_975)));
  it("วิธี 0.5% ไม่เกิน 5,000 ได้ยกเว้น", () =>
    expect(computeTax({ incomes: [inc(8, 800_000, { subtype: "p60" })], deductions: {} }, R)).toMatchObject({ halfPercent: B(4_000), method: "progressive", tax: B(5_500) }));
  it("วิธี 0.5% เมื่อสูงกว่า", () =>
    expect(computeTax({ incomes: [inc(8, 3_000_000, { actualExpense: B(2_900_000) })], deductions: {} }, R)).toMatchObject({ method: "half-percent", tax: B(15_000) }));
  it("ถูกหักไว้เกินได้คืน", () => expect(computeTax({ ...main, incomes: [inc(1, 360_000, { withheld: B(3_000) })] }, R).balance).toBe(-B(1_025)));
  it("จำลองซื้อ RMF", () => {
    expect(whatIf(main, R, "rmf", B(10_000))).toEqual({ paid: B(10_000), usable: B(10_000), taxSaved: B(500) });
    expect(whatIf(main, R, "rmf", B(100_000)).taxSaved).toBe(B(1_975));
    expect(whatIf(main, R, "rmf", B(150_000)).usable).toBe(B(108_000));
  });
  it("เงินเดือนเปลี่ยนกลางปี", () => {
    const p = { employer: null, sso: B(875), withholding: 0, provident: 0 };
    const r = salaryForYear([{ ...p, effectiveMonth: "2026-07-01", gross: B(40_000) }, { ...p, effectiveMonth: "2026-01-01", gross: B(30_000) }], 2569);
    expect(r).toEqual({ incomes: [{ payer: "เงินเดือน", gross: B(420_000), withheld: 0 }], sso: B(10_500), provident: 0 });
  });
  it("เริ่มงานกลางปีและย้ายงาน", () => {
    const p = { sso: 0, withholding: B(100), provident: 0 };
    const r = salaryForYear([{ ...p, employer: "A", effectiveMonth: "2026-05-01", gross: B(20_000) }, { ...p, employer: "B", effectiveMonth: "2026-12-01", gross: B(35_000) }], 2569);
    expect(r.incomes).toEqual([{ payer: "A", gross: B(140_000), withheld: B(700) }, { payer: "B", gross: B(35_000), withheld: B(100) }]);
  });
});
