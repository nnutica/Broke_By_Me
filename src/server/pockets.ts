import { todayBangkok, type LocalDate } from "@/domain/cycle";
import type { Satang } from "@/domain/money";
import { cleanName, getAccount } from "./accounts";
import { big, fromDate, num, toDate } from "./convert";
import { db, type Tx } from "./db";
import { NotFoundError, RuleError } from "./errors";
import { insertTransaction, pocketHeld } from "./transactions";
import { formatBaht } from "@/domain/money";

export interface PocketView {
  id: string;
  name: string;
  kind: "GOAL" | "LOCKED";
  accountId: string;
  accountLabel: string;
  accountIsSpendable: boolean;
  held: Satang;
  target: Satang;
  targetDate: LocalDate | null;
  planPerCycle: Satang;
  planRemaining: Satang;
}

export async function listPockets(userId: string, cycleStart: LocalDate): Promise<PocketView[]> {
  const rows = await db.pocket.findMany({
    where: { userId, closedAt: null },
    include: { account: true, movements: { where: { OR: [{ transactionId: null }, { transaction: { deletedAt: null } }] }, include: { transaction: { select: { type: true } } } } },
    orderBy: { id: "asc" },
  });
  return rows.map((p) => {
    // จ่ายบิลจากกระเป๋าไม่ใช่การถอน จึงไม่ทำให้ต้องเก็บเพิ่มในรอบนี้
    const put = p.movements.filter((m) => m.transaction?.type !== "EXPENSE" && fromDate(m.occurredOn) >= cycleStart).reduce((s, m) => s + num(m.amountSatang), 0);
    const held = p.movements.reduce((s, m) => s + num(m.amountSatang), 0);
    const left = Math.max(0, num(p.targetSatang) - held);
    const plan = num(p.planPerCycleSatang);
    return { id: p.id, name: p.name, kind: p.kind, accountId: p.accountId, accountLabel: p.account.name, accountIsSpendable: p.account.isSpendable, held, target: num(p.targetSatang), targetDate: p.targetDate && fromDate(p.targetDate), planPerCycle: plan, planRemaining: Math.min(left, Math.max(0, plan - put)) };
  });
}

export async function createPocket(userId: string, p: { name: string; kind: "GOAL" | "LOCKED"; accountId: string; target: Satang; targetDate?: LocalDate; planPerCycle: Satang }): Promise<string> {
  const a = await getAccount(userId, p.accountId);
  if (a.type === "CARD") throw new RuleError("เก็บเงินไว้ในบัตรเครดิตไม่ได้");
  if (p.target <= 0) throw new RuleError("ใส่เป้าหมายก่อน");
  const row = await db.pocket.create({ data: { userId, accountId: a.id, kind: p.kind, name: cleanName(p.name), targetSatang: big(p.target), targetDate: p.targetDate && toDate(p.targetDate), planPerCycleSatang: big(p.planPerCycle) } });
  return row.id;
}

async function own(userId: string, id: string, tx: Tx) {
  const p = await tx.pocket.findFirst({ where: { id, userId, closedAt: null } });
  if (!p) throw new NotFoundError();
  return p;
}

async function heldInAccount(userId: string, accountId: string, tx: Tx) {
  const pockets = await tx.pocket.findMany({ where: { userId, accountId, closedAt: null }, select: { id: true } });
  let sum = 0;
  for (const p of pockets) sum += await pocketHeld(p.id, tx);
  return sum;
}

/** ย้ายเงินเข้ากระเป๋า ถ้ามาจากบัญชีอื่นจะเกิดรายการโอนที่ผูกกัน */
export async function putIn(userId: string, pocketId: string, amount: Satang, fromAccountId?: string, today: LocalDate = todayBangkok()) {
  if (amount <= 0) throw new RuleError("ใส่ยอดเงินก่อน");
  await db.$transaction(async (tx) => {
    const p = await own(userId, pocketId, tx);
    const source = await getAccount(userId, fromAccountId ?? p.accountId, tx);
    const free = source.balance - (await heldInAccount(userId, source.id, tx));
    if (amount > free) throw new RuleError(`${source.name} เหลือให้เก็บ ${formatBaht(Math.max(0, free))} บาท`);
    const transactionId = source.id === p.accountId ? null : await insertTransaction(userId, { type: "TRANSFER", amount, accountId: source.id, toAccountId: p.accountId, name: "เก็บเข้า " + p.name, occurredOn: today, idempotencyKey: crypto.randomUUID() }, tx);
    await tx.pocketMovement.create({ data: { pocketId, amountSatang: big(amount), occurredOn: toDate(today), transactionId } });
  });
}

export async function takeOut(userId: string, pocketId: string, amount: Satang, toAccountId?: string, today: LocalDate = todayBangkok()) {
  if (amount <= 0) throw new RuleError("ใส่ยอดเงินก่อน");
  await db.$transaction(async (tx) => {
    const p = await own(userId, pocketId, tx);
    const held = await pocketHeld(pocketId, tx);
    if (amount > held) throw new RuleError(`ถอนได้ไม่เกิน ${formatBaht(held)} บาท`);
    const transactionId = !toAccountId || toAccountId === p.accountId ? null : await insertTransaction(userId, { type: "TRANSFER", amount, accountId: p.accountId, toAccountId, name: "ถอนจาก " + p.name, occurredOn: today, idempotencyKey: crypto.randomUUID() }, tx);
    await tx.pocketMovement.create({ data: { pocketId, amountSatang: big(-amount), occurredOn: toDate(today), transactionId } });
  });
}

export async function closePocket(userId: string, id: string) {
  await db.$transaction(async (tx) => {
    await own(userId, id, tx);
    if (await pocketHeld(id, tx)) throw new RuleError("ถอนเงินออกให้หมดก่อนถึงจะปิดได้");
    await tx.pocket.update({ where: { id }, data: { closedAt: new Date() } });
    await tx.bill.updateMany({ where: { userId, reservePocketId: id }, data: { reservePocketId: null } });
  });
}
