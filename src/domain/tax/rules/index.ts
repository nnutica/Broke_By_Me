import type { TaxRules } from "../types";
import { rules2569 } from "./2569";

/** เพิ่มปีใหม่โดยเพิ่มไฟล์และบรรทัดตรงนี้ ห้ามแก้ไฟล์ของปีเก่า */
const RULES: Record<number, TaxRules> = { 2569: rules2569 };

export const TAX_YEARS = Object.keys(RULES).map(Number).sort((a, b) => b - a);
export function rulesFor(year: number): TaxRules {
  const r = RULES[year];
  if (!r) throw new RangeError(`ยังไม่มีกติกาภาษีปี ${year}`);
  return r;
}
