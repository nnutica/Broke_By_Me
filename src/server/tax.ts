import type { Satang } from "@/domain/money";
import { rulesFor } from "@/domain/tax/rules";
import { salaryForYear } from "@/domain/tax/salary";
import type { Section, TaxInput } from "@/domain/tax/types";
import { big, num } from "./convert";
import { listSalaries } from "./cycles";
import { db } from "./db";
import { isUniqueViolation, NotFoundError, RuleError } from "./errors";

export type IncomeRow = TaxInput["incomes"][number] & { id: string };

/** เปิดครั้งแรกดึงจากประวัติเงินเดือน หลังจากนั้นใช้ค่าที่ผู้ใช้แก้ */
export async function getTaxYear(userId: string, year: number): Promise<{ incomes: IncomeRow[]; deductions: Record<string, Satang> }> {
  rulesFor(year);
  let row = await find(userId, year);
  if (!row) {
    await importSalary(userId, year);
    row = await find(userId, year);
  }
  if (!row) throw new NotFoundError();
  return {
    incomes: row.incomes.map((i) => ({ id: i.id, section: i.section as Section, subtype: i.subtype, payer: i.payer, gross: num(i.grossSatang), withheld: num(i.withheldSatang), actualExpense: i.actualExpenseSatang === null ? null : num(i.actualExpenseSatang) })),
    deductions: Object.fromEntries(row.deductions.map((d) => [d.ruleId, num(d.amountSatang)])),
  };
}

const find = (userId: string, year: number) => db.taxYear.findUnique({ where: { userId_year: { userId, year } }, include: { incomes: { orderBy: { id: "asc" } }, deductions: true } });

/** ดึงเงินเดือนมาใหม่ แทนที่รายได้ 40(1) ทั้งหมด รายได้อื่นและลดหย่อนอื่นคงเดิม */
export async function importSalary(userId: string, year: number) {
  rulesFor(year);
  const s = salaryForYear(await listSalaries(userId), year);
  try {
    await db.$transaction(async (tx) => {
      const y = await tx.taxYear.upsert({ where: { userId_year: { userId, year } }, create: { userId, year, salaryImportedAt: new Date() }, update: { salaryImportedAt: new Date() } });
      await tx.incomeSource.deleteMany({ where: { taxYearId: y.id, section: 1 } });
      await tx.incomeSource.createMany({ data: s.incomes.map((i) => ({ taxYearId: y.id, section: 1, payer: i.payer, grossSatang: big(i.gross), withheldSatang: big(i.withheld) })) });
      for (const [ruleId, amount] of [["social_security", s.sso], ["provident", s.provident]] as const)
        if (amount) await tx.deductionEntry.upsert({ where: { taxYearId_ruleId: { taxYearId: y.id, ruleId } }, create: { taxYearId: y.id, ruleId, amountSatang: big(amount) }, update: { amountSatang: big(amount) } });
    });
  } catch (e) {
    if (!isUniqueViolation(e)) throw e; // เปิดสองแท็บพร้อมกัน อีกแท็บสร้างไปแล้ว
  }
}

async function ownYear(userId: string, year: number) {
  const y = await db.taxYear.findUnique({ where: { userId_year: { userId, year } } });
  if (!y) throw new NotFoundError();
  return y;
}

export async function saveIncome(userId: string, year: number, i: { id?: string; section: Section; subtype?: string | null; payer: string; gross: Satang; withheld: Satang; actualExpense?: Satang | null }) {
  const y = await ownYear(userId, year);
  if (i.withheld > i.gross) throw new RuleError("ภาษีที่ถูกหักมากกว่ารายได้ไม่ได้");
  const data = { section: i.section, subtype: i.subtype ?? null, payer: i.payer.trim() || "ไม่ระบุ", grossSatang: big(i.gross), withheldSatang: big(i.withheld), actualExpenseSatang: i.actualExpense == null ? null : big(i.actualExpense) };
  if (!i.id) return void (await db.incomeSource.create({ data: { taxYearId: y.id, ...data } }));
  const { count } = await db.incomeSource.updateMany({ where: { id: i.id, taxYearId: y.id }, data });
  if (!count) throw new NotFoundError();
}

export async function removeIncome(userId: string, year: number, id: string) {
  const y = await ownYear(userId, year);
  const { count } = await db.incomeSource.deleteMany({ where: { id, taxYearId: y.id } });
  if (!count) throw new NotFoundError();
}

export async function saveDeduction(userId: string, year: number, ruleId: string, amount: Satang) {
  if (!rulesFor(year).deductions.some((d) => d.id === ruleId)) throw new NotFoundError();
  const y = await ownYear(userId, year);
  await db.deductionEntry.upsert({ where: { taxYearId_ruleId: { taxYearId: y.id, ruleId } }, create: { taxYearId: y.id, ruleId, amountSatang: big(amount) }, update: { amountSatang: big(amount) } });
}
