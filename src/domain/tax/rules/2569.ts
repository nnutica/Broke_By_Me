// กติกาลดหย่อนดัดแปลงจาก lodyhon (MIT, Kontawat Wisetpaitoon) ดู ../LICENSE-lodyhon
import type { ExpenseRule, TaxRules } from "../types";

const B = (baht: number) => baht * 100;
const RD_ALLOWANCE = "https://www.rd.go.th/fileadmin/tax_pdf/pit/2569/Ins94_160669.pdf";
/** วิธีกรอก ภ.ง.ด.91 ปี 2568 ฉบับเต็มปีล่าสุดที่มี ฉบับปี 2569 ยังไม่ออก (ตรวจ 29 ธ.ค. 2569) */
const RD_91 = "https://www.rd.go.th/fileadmin/tax_pdf/pit/2568/Ins91_241268.pdf";
const RD_PENSION = "https://www.rd.go.th/31338.html";
const LIST_2569 = "https://money.kapook.com/view/500866";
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
      { id: "art", label: "ประณีตศิลป์ เหมา 60%", pct: 60 }, // เดิม 30% ขึ้นเป็น 60% ถาวรตั้งแต่ปีภาษี 2568
      { id: "other", label: "กฎหมาย วิศวกรรม สถาปัตย์ บัญชี เหมา 30%", pct: 30 },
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
    { id: "spouse_life", label: "ประกันชีวิตคู่สมรสที่ไม่มีเงินได้", max: B(10_000), source: LIST_2569 },
    { id: "parents_health", label: "ประกันสุขภาพบิดามารดา", max: B(15_000), buyable: true, source: RD_ALLOWANCE },
    { id: "provident", label: "กองทุนสำรองเลี้ยงชีพ", note: "ไม่เกิน 15% ของเงินเดือน", max: B(500_000), pctOfIncome: 15, ofSalary: true, group: "retirement", source: RD_91 },
    { id: "gpf", label: "กบข.", max: B(500_000), pctOfIncome: 30, group: "retirement", source: LIST_2569 },
    { id: "nsf", label: "กอช.", max: B(30_000), group: "retirement", source: LIST_2569 },
    { id: "rmf", label: "RMF", max: B(500_000), pctOfIncome: 30, group: "retirement", buyable: true, source: RD_ALLOWANCE },
    { id: "pension_insurance", label: "ประกันบำนาญ", max: B(200_000), pctOfIncome: 15, group: "retirement", fillsFirst: "life_health", buyable: true, source: RD_PENSION },
    { id: "thai_esg", label: "Thai ESG และ Thai ESGX ที่ซื้อปีนี้", max: B(300_000), pctOfIncome: 30, buyable: true, source: RD_ALLOWANCE },
    { id: "thai_esgx_ltf", label: "Thai ESGX ที่ย้ายมาจาก LTF", note: "ปีละไม่เกิน 50,000 เฉพาะส่วนที่เกิน 300,000 ของปี 2568", max: B(50_000), source: LIST_2569 },
    { id: "social_enterprise", label: "ลงทุนวิสาหกิจเพื่อสังคม", max: B(100_000), source: RD_ALLOWANCE },
    { id: "home_loan", label: "ดอกเบี้ยบ้าน", max: B(100_000), source: RD_ALLOWANCE },
    { id: "solar", label: "โซลาร์รูฟท็อป", note: "ไม่เกิน 200,000 ติดตั้งตั้งแต่ 3 มี.ค. 2569", max: B(200_000), source: RD_ALLOWANCE },
    { id: "new_home", label: "ค่าสร้างบ้านใหม่", note: "ล้านละ 10,000 ไม่เกิน 100,000 ใส่ยอดสิทธิ์ที่ได้", max: B(100_000), source: RD_ALLOWANCE },
    { id: "art", label: "ซื้องานศิลปะ", note: "ไม่เกิน 100,000 จากศิลปินที่ขึ้นทะเบียน", max: B(100_000), source: RD_ALLOWANCE },
    { id: "political", label: "บริจาคพรรคการเมือง", max: B(10_000), source: RD_ALLOWANCE },
    { id: "donation_double", label: "บริจาคการศึกษา โรงพยาบาลรัฐ (นับ 2 เท่า)", max: null, donation: 2, source: RD_ALLOWANCE },
    { id: "donation", label: "บริจาคทั่วไป", max: null, donation: 1, source: RD_ALLOWANCE },
  ],
};
