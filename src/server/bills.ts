import { addDays, dayInMonth, todayBangkok, type LocalDate } from "@/domain/cycle";
import { dueDates } from "@/domain/due";
import type { Satang } from "@/domain/money";
import { cleanName, getAccount, primaryAccount } from "./accounts";
import { big, fromDate, num, toDate } from "./convert";
import { db, type Tx } from "./db";
import { isUniqueViolation, NotFoundError, RuleError } from "./errors";
import { estimateThb } from "./rates";
import { insertTransaction, pocketHeld } from "./transactions";

export interface NewBill {
  name: string;
  /** ว่าง = คิดจาก original ด้วยเรทล่าสุด และปรับตามเรททุกวัน */
  amount?: Satang;
  frequency: "MONTHLY" | "YEARLY";
  dueDay: number;
  dueMonth?: number;
  /** ว่าง = จ่ายจากบัญชีหลัก เปลี่ยนบัญชีหลักแล้วบิลตามไปด้วย */
  accountId?: string;
  original?: { amount: string; currency: string };
  /** รายปีเท่านั้น สร้างกระเป๋าล็อกให้ทยอยเก็บเดือนละ 1/12 */
  reserveInAccountId?: string;
}

export interface DueBill {
  billId: string;
  name: string;
  amount: Satang;
  dueDate: LocalDate;
  accountId: string;
  accountLabel: string;
  original: string | null;
  reserved: Satang;
  paid: boolean;
}

const monthlyShare = (yearly: Satang) => Math.ceil(yearly / 1200) * 100;

export async function createBill(userId: string, b: NewBill, today: LocalDate = todayBangkok()): Promise<string> {
  if (b.frequency === "YEARLY" && !b.dueMonth) throw new RuleError("เลือกเดือนที่ครบกำหนด");
  return db.$transaction(async (tx) => {
    if (b.accountId) await getAccount(userId, b.accountId, tx);
    const name = cleanName(b.name);
    const amount = b.amount ?? (await estimateThb(b.original, tx));
    let reservePocketId: string | undefined;
    if (b.frequency === "YEARLY" && b.reserveInAccountId) {
      const a = await getAccount(userId, b.reserveInAccountId, tx);
      if (a.type === "CARD") throw new RuleError("เก็บเงินไว้ในบัตรเครดิตไม่ได้");
      const p = await tx.pocket.create({ data: { userId, accountId: a.id, kind: "LOCKED", name, targetSatang: big(amount), planPerCycleSatang: big(monthlyShare(amount)) } });
      reservePocketId = p.id;
    }
    const row = await tx.bill.create({
      data: { userId, name, amountSatang: big(amount), autoRate: b.amount === undefined, frequency: b.frequency, dueDay: b.dueDay, dueMonth: b.frequency === "YEARLY" ? b.dueMonth : null, accountId: b.accountId, originalAmount: b.original?.amount, originalCurrency: b.original?.currency, startsOn: toDate(today), reservePocketId },
    });
    return row.id;
  });
}

export interface BillEdit { name: string; amount?: Satang; dueDay: number; dueMonth?: number; accountId?: string; original?: { amount: string; currency: string } }

/** แก้บิลที่มีอยู่ รายการที่จ่ายไปแล้วไม่เปลี่ยน เปลี่ยนรายเดือนเป็นรายปีไม่ได้ ให้เพิ่มบิลใหม่ */
export async function editBill(userId: string, id: string, e: BillEdit, today: LocalDate = todayBangkok()) {
  await db.$transaction(async (tx) => {
    const b = await own(userId, id, tx);
    if (b.endedAt) throw new NotFoundError();
    if (e.accountId) await getAccount(userId, e.accountId, tx);
    const yearly = b.frequency === "YEARLY";
    if (yearly && !e.dueMonth) throw new RuleError("เลือกเดือนที่ครบกำหนด");
    const dueMonth = yearly ? e.dueMonth! : null;
    const name = cleanName(e.name);
    const amount = e.amount ?? (await estimateThb(e.original, tx));
    let startsOn = fromDate(b.startsOn);
    if (b.dueDay !== e.dueDay || b.dueMonth !== dueMonth) {
      const moved = (d: LocalDate) => {
        const [y, m] = d.split("-").map(Number);
        return dayInMonth(y, (dueMonth ?? m) - 1, e.dueDay);
      };
      // งวดที่จ่ายแล้วย้ายไปวันใหม่ในงวดเดิม ไม่งั้นงวดนั้นจะกลับมาขึ้นว่ายังไม่จ่าย
      const payments = await tx.billPayment.findMany({ where: { billId: id }, include: { transaction: { select: { deletedAt: true } } } });
      for (const p of payments) await tx.billPayment.update({ where: { id: p.id }, data: { dueDate: toDate(moved(fromDate(p.dueDate))) } });
      // งวดแรกต้องเป็นงวดเดิม ไม่งั้นวันใหม่ที่ผ่านไปแล้วจะโผล่มาเป็นบิลค้างที่ไม่เคยมี
      const [first] = dueDates({ frequency: b.frequency, dueDay: b.dueDay, dueMonth: b.dueMonth, startsOn }, startsOn, addDays(startsOn, 400));
      startsOn = first <= today || payments.some((p) => !p.transaction.deletedAt) ? moved(first) : today;
    }
    await tx.bill.update({ where: { id }, data: { name, amountSatang: big(amount), autoRate: e.amount === undefined, startsOn: toDate(startsOn), dueDay: e.dueDay, dueMonth, accountId: e.accountId ?? null, originalAmount: e.original?.amount ?? null, originalCurrency: e.original?.currency ?? null } });
    if (b.reservePocketId) await tx.pocket.update({ where: { id: b.reservePocketId }, data: { name, targetSatang: big(amount), planPerCycleSatang: big(monthlyShare(amount)) } });
  });
}

async function own(userId: string, id: string, tx: Tx) {
  const b = await tx.bill.findFirst({ where: { id, userId } });
  if (!b) throw new NotFoundError();
  return b;
}

export async function endBill(userId: string, id: string) {
  await own(userId, id, db);
  await db.bill.update({ where: { id }, data: { endedAt: new Date() } });
}

export async function listBills(userId: string) {
  const [rows, primary] = await Promise.all([db.bill.findMany({ where: { userId, endedAt: null }, include: { account: { select: { name: true } } }, orderBy: [{ frequency: "asc" }, { dueDay: "asc" }] }), primaryAccount(userId)]);
  return rows.map((b) => ({ id: b.id, name: b.name, amount: num(b.amountSatang), frequency: b.frequency, dueDay: b.dueDay, dueMonth: b.dueMonth, accountId: b.accountId, accountLabel: b.account?.name ?? primary.name, originalAmount: b.originalAmount?.toString() ?? "", originalCurrency: b.originalCurrency ?? "", autoRate: b.autoRate }));
}

/** ทุกงวดตั้งแต่เริ่มบิลจนถึงก่อน to งวดที่จ่ายแล้วคืนเฉพาะที่ครบกำหนดตั้งแต่ paidSince */
export async function billsUntil(userId: string, to: LocalDate, paidSince: LocalDate): Promise<DueBill[]> {
  const [bills, primary] = await Promise.all([
    db.bill.findMany({ where: { userId, endedAt: null }, include: { account: { select: { id: true, name: true } }, payments: { where: { transaction: { deletedAt: null } }, select: { dueDate: true, transaction: { select: { amountSatang: true } } } } } }),
    primaryAccount(userId),
  ]);
  const out: DueBill[] = [];
  for (const b of bills) {
    const account = b.account ?? primary;
    const startsOn = fromDate(b.startsOn);
    const paid = new Map(b.payments.map((p) => [fromDate(p.dueDate), num(p.transaction.amountSatang)]));
    let reserved = b.reservePocketId ? await pocketHeld(b.reservePocketId, db) : 0;
    for (const dueDate of dueDates({ frequency: b.frequency, dueDay: b.dueDay, dueMonth: b.dueMonth, startsOn }, startsOn, to)) {
      const paidAmount = paid.get(dueDate);
      if (paidAmount !== undefined && dueDate < paidSince) continue;
      const amount = paidAmount ?? num(b.amountSatang);
      const use = paidAmount === undefined ? Math.min(reserved, amount) : 0;
      reserved -= use;
      out.push({ billId: b.id, name: b.name, amount, dueDate, accountId: account.id, accountLabel: account.name, original: b.originalAmount && b.originalCurrency ? `${b.originalAmount} ${b.originalCurrency}` : null, reserved: use, paid: paidAmount !== undefined });
    }
  }
  return out.sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.name.localeCompare(b.name));
}

export async function payBill(userId: string, billId: string, dueDate: LocalDate, o: { amount?: Satang; accountId?: string } = {}, today: LocalDate = todayBangkok()) {
  const paid = () => db.billPayment.findFirst({ where: { billId, dueDate: toDate(dueDate), transaction: { deletedAt: null } } });
  try {
    await db.$transaction(async (tx) => {
      const b = await own(userId, billId, tx);
      const schedule = { frequency: b.frequency, dueDay: b.dueDay, dueMonth: b.dueMonth, startsOn: fromDate(b.startsOn) };
      if (!dueDates(schedule, dueDate, addDays(dueDate, 1)).includes(dueDate)) throw new NotFoundError();
      const old = await tx.billPayment.findUnique({ where: { billId_dueDate: { billId, dueDate: toDate(dueDate) } }, include: { transaction: true } });
      if (old && !old.transaction.deletedAt) return;
      if (old) await tx.billPayment.delete({ where: { id: old.id } });
      const amount = o.amount ?? num(b.amountSatang);
      const transactionId = await insertTransaction(
        userId,
        { type: "EXPENSE", amount, accountId: o.accountId ?? b.accountId ?? (await primaryAccount(userId, tx)).id, name: b.name, categoryKey: "bill", occurredOn: today, original: b.originalAmount && b.originalCurrency ? { amount: b.originalAmount.toString(), currency: b.originalCurrency } : undefined, idempotencyKey: "bill:" + crypto.randomUUID() },
        tx,
      );
      await tx.billPayment.create({ data: { billId, dueDate: toDate(dueDate), transactionId } });
      if (b.reservePocketId) {
        const use = Math.min(amount, await pocketHeld(b.reservePocketId, tx));
        if (use > 0) await tx.pocketMovement.create({ data: { pocketId: b.reservePocketId, amountSatang: big(-use), occurredOn: toDate(today), transactionId } });
      }
    });
  } catch (e) {
    // กดซ้ำพร้อมกัน อีกครั้งหนึ่งจ่ายสำเร็จไปแล้ว
    if (isUniqueViolation(e) && (await paid())) return;
    throw e;
  }
}

export async function unpayBill(userId: string, billId: string, dueDate: LocalDate) {
  await db.$transaction(async (tx) => {
    await own(userId, billId, tx);
    const p = await tx.billPayment.findUnique({ where: { billId_dueDate: { billId, dueDate: toDate(dueDate) } } });
    if (p) await tx.transaction.update({ where: { id: p.transactionId }, data: { deletedAt: new Date() } });
  });
}
