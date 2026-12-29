import { addDays, todayBangkok, type LocalDate } from "@/domain/cycle";
import type { Satang } from "@/domain/money";
import { merchantKey } from "@/domain/names";
import type { Prisma } from "@/generated/prisma/client";
import { cleanName, getAccount } from "./accounts";
import { big, fromDate, num, toDate } from "./convert";
import { db, type Tx } from "./db";
import { isUniqueViolation, NotFoundError, RuleError } from "./errors";

export interface RecordInput {
  type: "EXPENSE" | "INCOME" | "REFUND" | "TRANSFER";
  amount: Satang;
  /** ต้นทางของ EXPENSE และ TRANSFER ปลายทางของ INCOME และ REFUND */
  accountId: string;
  toAccountId?: string;
  name?: string;
  categoryKey?: string;
  occurredOn?: LocalDate;
  original?: { amount: string; currency: string };
  idempotencyKey: string;
}

export interface TransactionView {
  id: string;
  type: "EXPENSE" | "INCOME" | "REFUND" | "TRANSFER" | "ADJUSTMENT";
  amount: Satang;
  occurredOn: LocalDate;
  name: string;
  category: { key: string; name: string; color: string } | null;
  fromAccountId: string | null;
  toAccountId: string | null;
  accountLabel: string;
  original: string | null;
  /** มาจากบิลหรือกระเป๋า แก้ยอดตรงๆ ไม่ได้ */
  linked: boolean;
}

const LINKED = "รายการนี้มาจากบิลหรือกระเป๋า ให้ยกเลิกแล้วทำใหม่";
const DEFAULT_NAME = { INCOME: "รายรับ", REFUND: "คืนเงิน", TRANSFER: "โอน", EXPENSE: "" } as const;

/** เขียนรายการใน transaction ที่มีอยู่ ไม่ดักรายการซ้ำ ใช้ record() ถ้ามาจากผู้ใช้โดยตรง */
export async function insertTransaction(userId: string, i: RecordInput, tx: Tx): Promise<string> {
  if (!Number.isSafeInteger(i.amount) || i.amount <= 0) throw new RuleError("ใส่ยอดเงินก่อน");
  const account = await getAccount(userId, i.accountId, tx);
  let to = null;
  if (i.type === "TRANSFER") {
    if (!i.toAccountId || i.toAccountId === i.accountId) throw new RuleError("เลือกคนละบัญชีกัน");
    to = await getAccount(userId, i.toAccountId, tx);
    if (account.type === "CARD") throw new RuleError("โอนออกจากบัตรเครดิตไม่ได้");
    if (to.type === "CARD" && i.amount > -to.balance) throw new RuleError("จ่ายเกินยอดที่ค้างอยู่");
  }
  const category = i.type === "TRANSFER" || i.type === "INCOME" ? null : await tx.category.findUnique({ where: { userId_key: { userId, key: i.categoryKey ?? "etc" } } });
  const typed = i.name?.trim() ? cleanName(i.name) : "";
  const name = typed || (to ? (to.type === "CARD" ? "จ่ายบัตร " : "โอนไป ") + to.name : DEFAULT_NAME[i.type as "INCOME"] || category?.name || "ไม่ระบุ");

  let merchantId: string | undefined;
  if (typed && category) {
    const nameKey = merchantKey(typed);
    const m = await tx.merchant.upsert({ where: { userId_nameKey: { userId, nameKey } }, create: { userId, nameKey, name: typed, defaultCategoryId: category.id }, update: { defaultCategoryId: category.id } });
    merchantId = m.id;
  }
  const out = i.type === "EXPENSE" || i.type === "TRANSFER";
  const row = await tx.transaction.create({
    data: {
      userId,
      type: i.type,
      amountSatang: big(i.amount),
      occurredOn: toDate(i.occurredOn ?? todayBangkok()),
      fromAccountId: out ? account.id : null,
      toAccountId: out ? (to?.id ?? null) : account.id,
      name,
      categoryId: category?.id,
      merchantId,
      originalAmount: i.original?.amount,
      originalCurrency: i.original?.currency,
      idempotencyKey: i.idempotencyKey,
    },
  });
  return row.id;
}

/** กดซ้ำด้วย key เดิมได้รายการเดิม */
export async function record(userId: string, i: RecordInput): Promise<string> {
  const existing = () => db.transaction.findUnique({ where: { userId_idempotencyKey: { userId, idempotencyKey: i.idempotencyKey } }, select: { id: true } });
  const before = await existing();
  if (before) return before.id;
  try {
    return await db.$transaction((tx) => insertTransaction(userId, i, tx));
  } catch (e) {
    if (isUniqueViolation(e)) {
      const row = await existing();
      if (row) return row.id;
    }
    throw e;
  }
}

const links = { billPayment: { select: { id: true } }, pocketMovements: { select: { id: true, pocketId: true, amountSatang: true } } } satisfies Prisma.TransactionInclude;

async function own(userId: string, id: string, tx: Tx) {
  const t = await tx.transaction.findFirst({ where: { id, userId }, include: links });
  if (!t) throw new NotFoundError();
  return t;
}

export async function editTransaction(userId: string, id: string, patch: { amount?: Satang; name?: string; categoryKey?: string; occurredOn?: LocalDate; accountId?: string }) {
  await db.$transaction(async (tx) => {
    const t = await own(userId, id, tx);
    if (t.deletedAt) throw new NotFoundError();
    const linked = t.billPayment || t.pocketMovements.length > 0;
    if (linked && (patch.amount !== undefined || patch.accountId !== undefined || patch.occurredOn !== undefined)) throw new RuleError(LINKED);
    if (patch.amount !== undefined && !(Number.isSafeInteger(patch.amount) && patch.amount > 0)) throw new RuleError("ใส่ยอดเงินก่อน");
    const data: Prisma.TransactionUncheckedUpdateInput = {};
    if (patch.amount !== undefined) data.amountSatang = big(patch.amount);
    if (patch.name !== undefined) data.name = cleanName(patch.name);
    if (patch.occurredOn !== undefined) data.occurredOn = toDate(patch.occurredOn);
    if (patch.accountId !== undefined) {
      if (t.type === "TRANSFER") throw new RuleError("รายการโอนเปลี่ยนบัญชีไม่ได้ ให้ลบแล้วทำใหม่");
      const a = await getAccount(userId, patch.accountId, tx);
      if (t.fromAccountId) data.fromAccountId = a.id;
      else data.toAccountId = a.id;
    }
    if (patch.categoryKey !== undefined && (t.type === "EXPENSE" || t.type === "REFUND")) {
      const c = await tx.category.findUnique({ where: { userId_key: { userId, key: patch.categoryKey } } });
      if (!c) throw new NotFoundError();
      data.categoryId = c.id;
      if (t.merchantId) await tx.merchant.update({ where: { id: t.merchantId }, data: { defaultCategoryId: c.id } });
    }
    await tx.transaction.update({ where: { id }, data });
  });
}

/** เงินในกระเป๋า ไม่นับการเคลื่อนไหวที่ผูกกับรายการที่ถูกลบ */
export async function pocketHeld(pocketId: string, tx: Tx): Promise<Satang> {
  const r = await tx.pocketMovement.aggregate({ where: { pocketId, OR: [{ transactionId: null }, { transaction: { deletedAt: null } }] }, _sum: { amountSatang: true } });
  return num(r._sum.amountSatang);
}

async function setDeleted(userId: string, id: string, deletedAt: Date | null, tx: Tx) {
  const t = await own(userId, id, tx);
  await tx.transaction.update({ where: { id }, data: { deletedAt } });
  for (const m of t.pocketMovements) if ((await pocketHeld(m.pocketId, tx)) < 0) throw new RuleError("เงินในกระเป๋าถูกใช้ไปแล้ว ทำรายการนี้ไม่ได้");
}

export async function removeTransaction(userId: string, id: string) {
  await db.$transaction((tx) => setDeleted(userId, id, new Date(), tx));
}

export async function restoreTransaction(userId: string, id: string) {
  await db.$transaction(async (tx) => {
    const t = await own(userId, id, tx);
    if (!t.deletedAt) return;
    if (Date.now() - t.deletedAt.getTime() > 30 * 86_400_000) throw new RuleError("กู้คืนได้ภายใน 30 วันเท่านั้น");
    if (t.idempotencyKey.startsWith("bill:") && !t.billPayment) throw new RuleError("บิลนี้ถูกจ่ายใหม่ไปแล้ว");
    for (const a of [t.fromAccountId, t.toAccountId]) if (a) await getAccount(userId, a, tx).catch(() => { throw new RuleError("บัญชีของรายการนี้ถูกปิดไปแล้ว"); });
    await setDeleted(userId, id, null, tx);
  });
}

export interface ListFilter {
  q?: string;
  categoryKey?: string;
  accountId?: string;
  cursor?: string;
  take?: number;
}

export async function listTransactions(userId: string, f: ListFilter = {}): Promise<{ items: TransactionView[]; nextCursor: string | null }> {
  const take = f.take ?? 50;
  const rows = await db.transaction.findMany({
    where: {
      userId,
      deletedAt: null,
      ...(f.q ? { name: { contains: f.q, mode: "insensitive" } } : {}),
      ...(f.categoryKey === "transfer" ? { type: "TRANSFER" } : f.categoryKey === "income" ? { type: "INCOME" } : f.categoryKey ? { category: { key: f.categoryKey } } : {}),
      ...(f.accountId ? { OR: [{ fromAccountId: f.accountId }, { toAccountId: f.accountId }] } : {}),
    },
    include: { ...links, category: true, fromAccount: { select: { name: true } }, toAccount: { select: { name: true } } },
    orderBy: [{ occurredOn: "desc" }, { createdAt: "desc" }, { id: "desc" }],
    take: take + 1,
    ...(f.cursor ? { cursor: { id: f.cursor }, skip: 1 } : {}),
  });
  const items = rows.slice(0, take).map((t) => ({
    id: t.id,
    type: t.type,
    amount: num(t.amountSatang),
    occurredOn: fromDate(t.occurredOn),
    name: t.name,
    category: t.category && { key: t.category.key, name: t.category.name, color: t.category.color },
    fromAccountId: t.fromAccountId,
    toAccountId: t.toAccountId,
    accountLabel: (t.fromAccount ?? t.toAccount)?.name ?? "",
    original: t.originalAmount && t.originalCurrency ? `${t.originalAmount} ${t.originalCurrency}` : null,
    linked: !!t.billPayment || t.pocketMovements.length > 0,
  }));
  return { items, nextCursor: rows.length > take ? items[items.length - 1].id : null };
}

export async function suggestCategory(userId: string, name: string): Promise<string | null> {
  const m = await db.merchant.findUnique({ where: { userId_nameKey: { userId, nameKey: merchantKey(name) } }, include: { defaultCategory: true } });
  return m?.defaultCategory?.key ?? null;
}

/** รายจ่ายที่จดซ้ำบ่อยสุด 4 อย่างใน 60 วัน นับจากชื่อ ราคาต่างกันก็นับรวม แล้วใช้ยอดกับบัญชีของครั้งล่าสุด */
export async function frequentItems(userId: string) {
  const where = { userId, deletedAt: null, type: "EXPENSE" as const, billPayment: null, fromAccount: { closedAt: null }, occurredOn: { gte: toDate(addDays(todayBangkok(), -60)) } };
  const groups = await db.transaction.groupBy({ by: ["merchantId"], where: { ...where, merchantId: { not: null } }, _count: true, _max: { createdAt: true }, having: { merchantId: { _count: { gt: 1 } } }, orderBy: [{ _count: { merchantId: "desc" } }, { _max: { createdAt: "desc" } }], take: 4 });
  const ids = groups.map((g) => g.merchantId!);
  const latest = await db.transaction.findMany({ where: { ...where, merchantId: { in: ids } }, distinct: ["merchantId"], orderBy: [{ occurredOn: "desc" }, { createdAt: "desc" }], include: { category: { select: { key: true } } } });
  return latest
    .sort((a, b) => ids.indexOf(a.merchantId!) - ids.indexOf(b.merchantId!))
    .map((t) => ({ name: t.name, amount: num(t.amountSatang), categoryKey: t.category?.key ?? "etc", accountId: t.fromAccountId! }));
}
