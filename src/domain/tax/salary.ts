import type { LocalDate } from "../cycle";
import type { Satang } from "../money";

export interface SalaryPeriod {
  effectiveMonth: LocalDate;
  employer: string | null;
  gross: Satang;
  sso: Satang;
  withholding: Satang;
  provident: Satang;
}

/** รวมเงินเดือนทั้งปีภาษี (พ.ศ.) แยกตามนายจ้าง จากประวัติที่เรียงแบบไหนก็ได้ */
export function salaryForYear(history: SalaryPeriod[], year: number) {
  const sorted = [...history].sort((a, b) => a.effectiveMonth.localeCompare(b.effectiveMonth));
  const byEmployer = new Map<string, { payer: string; gross: Satang; withheld: Satang }>();
  let sso = 0;
  let provident = 0;
  for (let m = 1; m <= 12; m++) {
    const month = `${year - 543}-${String(m).padStart(2, "0")}-01`;
    const p = sorted.findLast((x) => x.effectiveMonth <= month);
    if (!p) continue;
    const payer = p.employer || "เงินเดือน";
    const e = byEmployer.get(payer) ?? { payer, gross: 0, withheld: 0 };
    e.gross += p.gross;
    e.withheld += p.withholding;
    byEmployer.set(payer, e);
    sso += p.sso;
    provident += p.provident;
  }
  return { incomes: [...byEmployer.values()], sso, provident };
}
