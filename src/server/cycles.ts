import { CATEGORIES } from "@/domain/categories";
import { cycleEnd, daysUntil, lastPayDate, nextPayDate, todayBangkok, type LocalDate } from "@/domain/cycle";
import type { Satang } from "@/domain/money";
import type { SalaryPeriod } from "@/domain/tax/salary";
import { cleanName, createAccount, type NewAccount } from "./accounts";
import { big, fromDate, num, toDate } from "./convert";
import { db, type Tx } from "./db";
import { isUniqueViolation, NotFoundError, RuleError } from "./errors";
import { insertTransaction } from "./transactions";

export async function getProfile(userId: string) {
  return db.profile.findUnique({ where: { userId } });
}

export interface OnboardInput {
  displayName?: string;
  grossSalary: Satang;
  payDay: number;
  accounts: NewAccount[];
}

export async function onboard(userId: string, i: OnboardInput, today: LocalDate = todayBangkok()) {
  if (!i.accounts.some((a) => a.type !== "CARD")) throw new RuleError("ต้องมีบัญชีธนาคารหรือเงินสดอย่างน้อย 1 บัญชี");
  try {
    await db.$transaction(async (tx) => {
      await tx.profile.create({ data: { userId, displayName: i.displayName?.trim() ? cleanName(i.displayName) : "ฉัน", payDay: i.payDay, onboardedAt: new Date() } });
      await tx.category.createMany({ data: CATEGORIES.map((c) => ({ userId, ...c })) });
      for (const a of i.accounts) await createAccount(userId, a, tx);
      await tx.payCycle.create({ data: { userId, startDate: toDate(lastPayDate(today, i.payDay)), nextPayDate: toDate(nextPayDate(today, i.payDay)) } });
      if (i.grossSalary > 0) await tx.salaryHistory.create({ data: { userId, effectiveMonth: toDate(today.slice(0, 7) + "-01"), grossSatang: big(i.grossSalary) } });
    });
  } catch (e) {
    if (isUniqueViolation(e)) throw new RuleError("ตั้งค่าครั้งแรกไปแล้ว");
    throw e;
  }
}

async function openCycle(userId: string, tx: Tx = db) {
  const c = await tx.payCycle.findFirst({ where: { userId, closedAt: null }, orderBy: { startDate: "desc" } });
  if (!c) throw new NotFoundError();
  return c;
}

export async function currentCycle(userId: string) {
  const c = await openCycle(userId);
  return { startDate: fromDate(c.startDate), nextPayDate: fromDate(c.nextPayDate) };
}

/** เลื่อนวันเงินออกเฉพาะรอบนี้ */
export async function movePayDate(userId: string, date: LocalDate, today: LocalDate = todayBangkok()) {
  if (date <= today) throw new RuleError("เลือกวันหลังจากวันนี้");
  if (daysUntil(today, date) > 62) throw new RuleError("เลือกวันภายใน 2 เดือน");
  const c = await openCycle(userId);
  await db.payCycle.update({ where: { id: c.id }, data: { nextPayDate: toDate(date) } });
}

/** เปลี่ยนวันเงินออกประจำ และใช้กับรอบนี้ด้วย */
export async function setPayDay(userId: string, payDay: number, today: LocalDate = todayBangkok()) {
  await db.$transaction(async (tx) => {
    const c = await openCycle(userId, tx);
    await tx.profile.update({ where: { userId }, data: { payDay } });
    await tx.payCycle.update({ where: { id: c.id }, data: { nextPayDate: toDate(nextPayDate(today, payDay)) } });
  });
}

/** ยืนยันว่าเงินเดือนเข้าแล้ว จดรายรับ ปิดรอบเก่า เปิดรอบใหม่ */
export async function confirmSalary(userId: string, i: { accountId: string; net: Satang; idempotencyKey: string }, today: LocalDate = todayBangkok()) {
  const done = () => db.transaction.count({ where: { userId, idempotencyKey: i.idempotencyKey } });
  if (await done()) return;
  try {
    await db.$transaction(async (tx) => {
      const c = await openCycle(userId, tx);
      const payDate = fromDate(c.nextPayDate);
      if (today < payDate) throw new RuleError("ยังไม่ถึงวันเงินออก ถ้าเงินเข้าก่อน ให้เปลี่ยนวันเงินออกของรอบนี้");
      const { payDay } = await tx.profile.findUniqueOrThrow({ where: { userId } });
      // หายไปเกินหนึ่งรอบ ให้เริ่มที่วันเงินออกล่าสุด
      const start = cycleEnd(payDate, payDay) <= today ? lastPayDate(today, payDay) : payDate;
      await insertTransaction(userId, { type: "INCOME", amount: i.net, accountId: i.accountId, name: "เงินเดือน", occurredOn: start, idempotencyKey: i.idempotencyKey }, tx);
      await tx.payCycle.update({ where: { id: c.id }, data: { closedAt: new Date() } });
      await tx.payCycle.create({ data: { userId, startDate: toDate(start), nextPayDate: toDate(cycleEnd(start, payDay)) } });
    });
  } catch (e) {
    if (isUniqueViolation(e) && (await done())) return;
    throw e;
  }
}

export async function setSalary(userId: string, s: SalaryPeriod) {
  const effectiveMonth = toDate(s.effectiveMonth.slice(0, 7) + "-01");
  const data = { employer: s.employer?.trim() || null, grossSatang: big(s.gross), ssoSatang: big(s.sso), withholdingSatang: big(s.withholding), providentSatang: big(s.provident) };
  await db.salaryHistory.upsert({ where: { userId_effectiveMonth: { userId, effectiveMonth } }, create: { userId, effectiveMonth, ...data }, update: data });
}

export async function removeSalary(userId: string, id: string) {
  const { count } = await db.salaryHistory.deleteMany({ where: { id, userId } });
  if (!count) throw new NotFoundError();
}

export async function listSalaries(userId: string): Promise<(SalaryPeriod & { id: string })[]> {
  const rows = await db.salaryHistory.findMany({ where: { userId }, orderBy: { effectiveMonth: "asc" } });
  return rows.map((r) => ({ id: r.id, effectiveMonth: fromDate(r.effectiveMonth), employer: r.employer, gross: num(r.grossSatang), sso: num(r.ssoSatang), withholding: num(r.withholdingSatang), provident: num(r.providentSatang) }));
}

export async function updateProfile(userId: string, p: { displayName?: string; background?: "city" | "own"; glassTint?: number; reduceEffects?: boolean }) {
  await db.profile.update({ where: { userId }, data: { ...p, ...(p.displayName === undefined ? {} : { displayName: cleanName(p.displayName) }) } });
}
