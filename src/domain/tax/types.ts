import type { Satang } from "../money";

export type Section = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

export interface Income {
  section: Section;
  /** ตัวเลือกการหักเหมา ดู rules.expense[section].options */
  subtype?: string | null;
  payer: string;
  gross: Satang;
  withheld: Satang;
  /** ใส่เมื่อหักค่าใช้จ่ายตามจริง */
  actualExpense?: Satang | null;
}

export interface TaxInput {
  incomes: Income[];
  deductions: Record<string, Satang>;
}

export interface ExpenseOption {
  id: string;
  label: string;
  pct: number;
}

export interface ExpenseRule {
  options: ExpenseOption[];
  max: Satang | null;
  actualAllowed: boolean;
  /** มาตราที่ใช้เพดานเดียวกัน */
  sharedWith?: Section;
  source: string;
}

export interface DeductionRule {
  id: string;
  label: string;
  note?: string;
  max: Satang | null;
  pctOfIncome?: number;
  /** pctOfIncome คิดจากเงินเดือน 40(1) อย่างเดียว */
  ofSalary?: boolean;
  group?: string;
  /** ใช้วงเงินที่เหลือของกลุ่มนี้ให้เต็มก่อน ส่วนนั้นไม่นับใน max, pctOfIncome และ group */
  fillsFirst?: string;
  /** ตัวคูณเงินบริจาค หักหลังลดหย่อนอื่น 2 เท่าก่อน แล้วจึงบริจาคทั่วไป แต่ละอย่างไม่เกิน 10% ของเงินที่เหลือตอนนั้น */
  donation?: 1 | 2;
  /** ซื้อเพิ่มเพื่อลดภาษีได้ ใช้ในตัวจำลอง */
  buyable?: boolean;
  source: string;
}

export interface TaxRules {
  year: number;
  filingDeadline: string;
  brackets: { upTo: Satang | null; pct: number }[];
  personal: Satang;
  expense: Record<Section, ExpenseRule>;
  groups: { id: string; label: string; max: Satang }[];
  donationPct: number;
  halfPercent: { minGross: Satang; exemptUpTo: Satang; source: string };
  deductions: DeductionRule[];
}

export interface TaxResult {
  gross: Satang;
  expense: Satang;
  deductions: { id: string; label: string; asked: Satang; used: Satang; /** สิทธิ์สูงสุดของรายการนี้ ว่าง = ไม่มีเพดาน */ limit: Satang | null }[];
  totalDeductions: Satang;
  net: Satang;
  progressive: Satang;
  halfPercent: Satang;
  method: "progressive" | "half-percent";
  tax: Satang;
  withheld: Satang;
  /** บวก = ต้องจ่ายเพิ่ม ลบ = ได้คืน */
  balance: Satang;
  brackets: { pct: number; filled: Satang; size: Satang | null }[];
}
