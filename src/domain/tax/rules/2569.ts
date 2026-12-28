// กติกาลดหย่อนดัดแปลงจาก lodyhon (MIT, Kontawat Wisetpaitoon) ดู ../LICENSE-lodyhon
import type { ExpenseRule, TaxRules } from "../types";

const B = (baht: number) => baht * 100;
const RD_ALLOWANCE = "https://www.rd.go.th/fileadmin/tax_pdf/pit/2569/Ins94_160669.pdf";
const RD_EXPENSE = "https://rd.go.th/556.html";
const RD_HALF = "https://rd.go.th/31847.html";
const SSO = "https://www.thansettakij.com/general-news/676288";

const lump = (options: ExpenseRule["options"], more: Partial<ExpenseRule> = {}): ExpenseRule => ({ options, max: null, actualAllowed: true, source: RD_EXPENSE, ...more });
const half = [{ id: "std", label: "เหมา 50%", pct: 50 }];

export const rules2569: TaxRules = {
  year: 2569,
  filingDeadline: "2027-03-31",
  brackets: [
    { upTo: B(150_000), pct: 0 },
    { upTo: B(300_000), pct: 5 },
    { upTo: B(500_000), pct: 10 },
    { upTo: B(750_000), pct: 15 },
    { upTo: B(1_000_000), pct: 20 },
    { upTo: B(2_000_000), pct: 25 },
    { upTo: B(5_000_000), pct: 30 },
    { upTo: null, pct: 35 },
  ],
  personal: B(60_000),
  expense: {
    1: lump(half, { max: B(100_000), actualAllowed: false }),
    2: lump(half, { max: B(100_000), actualAllowed: false, sharedWith: 1 }),
    3: lump(half, { max: B(100_000) }),
    4: lump([{ id: "none", label: "หักค่าใช้จ่ายไม่ได้", pct: 0 }], { actualAllowed: false }),
    5: lump([
      { id: "house", label: "บ้าน โรงเรือน เหมา 30%", pct: 30 },
      { id: "farm", label: "ที่ดินเกษตร เหมา 20%", pct: 20 },
      { id: "land", label: "ที่ดินอื่น เหมา 15%", pct: 15 },
      { id: "vehicle", label: "ยานพาหนะ เหมา 30%", pct: 30 },
      { id: "other", label: "ทรัพย์สินอื่น เหมา 10%", pct: 10 },
    ]),
    6: lump([
      { id: "medical", label: "โรคศิลปะ เหมา 60%", pct: 60 },
      { id: "other", label: "กฎหมาย วิศวกรรม สถาปัตย์ บัญชี ประณีตศิลป์ เหมา 30%", pct: 30 },
    ]),
    7: lump([{ id: "std", label: "เหมา 60%", pct: 60 }]),
    // กิจการไหนได้ 60% หรือ 40% ดู พ.ร.ฎ. ฉบับที่ 629 ผู้ใช้เลือกเอง
    8: lump([
      { id: "p60", label: "เหมา 60%", pct: 60 },
      { id: "p40", label: "เหมา 40%", pct: 40 },
    ]),
  },
  groups: [
    { id: "life_health", label: "ประกันชีวิตและสุขภาพ", max: B(100_000) },
    { id: "retirement", label: "กลุ่มเกษียณ", max: B(500_000) },
  ],
  donationPct: 10,
  halfPercent: { minGross: B(120_000), exemptUpTo: B(5_000), source: RD_HALF },
  deductions: [
    { id: "spouse", label: "คู่สมรสที่ไม่มีเงินได้", max: B(60_000), source: RD_ALLOWANCE },
    { id: "children", label: "บุตร", note: "คนละ 30,000 คนที่ 2 ขึ้นไปที่เกิดตั้งแต่ปี 2561 คนละ 60,000", max: null, source: RD_ALLOWANCE },
    { id: "parents", label: "เลี้ยงดูบิดามารดา", note: "คนละ 30,000 อายุ 60 ปีขึ้นไป", max: B(120_000), source: RD_ALLOWANCE },
    { id: "disabled", label: "อุปการะผู้พิการ", note: "คนละ 60,000", max: null, source: RD_ALLOWANCE },
    { id: "pregnancy", label: "ฝากครรภ์และคลอดบุตร", max: B(60_000), source: RD_ALLOWANCE },
    { id: "social_security", label: "ประกันสังคม", max: B(10_500), source: SSO },
    { id: "life_insurance", label: "ประกันชีวิต", max: B(100_000), group: "life_health", buyable: true, source: RD_ALLOWANCE },
    { id: "health_insurance", label: "ประกันสุขภาพตัวเอง", max: B(25_000), group: "life_health", buyable: true, source: RD_ALLOWANCE },
    { id: "parents_health", label: "ประกันสุขภาพบิดามารดา", max: B(15_000), buyable: true, source: RD_ALLOWANCE },
    { id: "provident", label: "กองทุนสำรองเลี้ยงชีพ", max: B(500_000), pctOfIncome: 15, group: "retirement", source: RD_ALLOWANCE },
    { id: "rmf", label: "RMF", max: B(500_000), pctOfIncome: 30, group: "retirement", buyable: true, source: RD_ALLOWANCE },
    { id: "pension_insurance", label: "ประกันบำนาญ", max: B(200_000), pctOfIncome: 15, group: "retirement", buyable: true, source: RD_ALLOWANCE },
    { id: "thai_esg", label: "Thai ESG", max: B(300_000), pctOfIncome: 30, buyable: true, source: RD_ALLOWANCE },
    { id: "home_loan", label: "ดอกเบี้ยบ้าน", max: B(100_000), source: RD_ALLOWANCE },
    { id: "solar", label: "โซลาร์รูฟท็อป", max: B(200_000), source: RD_ALLOWANCE },
    { id: "donation_double", label: "บริจาคการศึกษา โรงพยาบาลรัฐ (นับ 2 เท่า)", max: null, donation: 2, source: RD_ALLOWANCE },
    { id: "donation", label: "บริจาคทั่วไป", max: null, donation: 1, source: RD_ALLOWANCE },
  ],
};
