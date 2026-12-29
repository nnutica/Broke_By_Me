import type { AccountType } from "@/domain/spendable";
import type { Satang } from "@/domain/money";
import { looksLikeAccountNumber, NAME_NUMBER_MESSAGE } from "@/domain/names";
import { todayBangkok } from "@/domain/cycle";
import { big, num, toDate } from "./convert";
import { db, type Tx } from "./db";
import { NotFoundError, RuleError } from "./errors";

export interface AccountView {
  id: string;
  type: AccountType;
  name: string;
  /** บัตรที่ค้างจ่ายเป็นลบ */
  balance: Satang;
  isSpendable: boolean;
  /** บัญชีที่บิลใช้จ่ายเมื่อไม่ได้เลือกบัญชีอื่น มีหนึ่งบัญชีเสมอ */
  isPrimary: boolean;
  statementDay: number | null;
  dueDay: number | null;
}

export interface NewAccount {
  type: AccountType;
  name: string;
  /** บัตรใส่ยอดค้างเป็นค่าบวก */
  opening: Satang;
  statementDay?: number;
  dueDay?: number;
}

export function cleanName(raw: string): string {
  const name = raw.trim().replace(/\s+/g, " ");
  if (!name) throw new RuleError("ตั้งชื่อก่อน");
  if (name.length > 40) throw new RuleError("ชื่อยาวได้ไม่เกิน 40 ตัวอักษร");
  if (looksLikeAccountNumber(name)) throw new RuleError(NAME_NUMBER_MESSAGE);
  return name;
}

export async function listAccounts(userId: string, tx: Tx = db): Promise<AccountView[]> {
  const [accounts, incoming, outgoing] = await Promise.all([
    tx.moneyAccount.findMany({ where: { userId, closedAt: null }, orderBy: [{ createdAt: "asc" }, { id: "asc" }] }),
    tx.transaction.groupBy({ by: ["toAccountId"], where: { userId, deletedAt: null }, _sum: { amountSatang: true } }),
    tx.transaction.groupBy({ by: ["fromAccountId"], where: { userId, deletedAt: null }, _sum: { amountSatang: true } }),
  ]);
  const plus = new Map(incoming.map((r) => [r.toAccountId, num(r._sum.amountSatang)]));
  const minus = new Map(outgoing.map((r) => [r.fromAccountId, num(r._sum.amountSatang)]));
  const usable = accounts.filter((a) => a.type !== "CARD");
  const primary = usable.find((a) => a.isPrimary) ?? usable[0];
  return accounts.map((a) => ({
    id: a.id,
    type: a.type,
    name: a.name,
    balance: num(a.openingSatang) + (plus.get(a.id) ?? 0) - (minus.get(a.id) ?? 0),
    isSpendable: a.isSpendable,
    isPrimary: a.id === primary?.id,
    statementDay: a.statementDay,
    dueDay: a.dueDay,
  }));
}

/** บัญชีที่ยังเปิดอยู่ของผู้ใช้คนนี้ */
export async function getAccount(userId: string, id: string, tx: Tx = db): Promise<AccountView> {
  const a = (await listAccounts(userId, tx)).find((x) => x.id === id);
  if (!a) throw new NotFoundError();
  return a;
}

/** กติกาเดียวกับ isPrimary ใน listAccounts */
export async function primaryAccount(userId: string, tx: Tx = db) {
  const a = await tx.moneyAccount.findFirst({ where: { userId, closedAt: null, type: { not: "CARD" } }, orderBy: [{ isPrimary: "desc" }, { createdAt: "asc" }, { id: "asc" }], select: { id: true, name: true } });
  if (!a) throw new NotFoundError();
  return a;
}

export async function setPrimaryAccount(userId: string, id: string) {
  const a = await getAccount(userId, id);
  if (a.type === "CARD") throw new RuleError("บัตรเครดิตเป็นบัญชีหลักไม่ได้");
  // คำสั่งเดียว กดพร้อมกันสองครั้งก็ยังเหลือบัญชีหลักบัญชีเดียว
  await db.$executeRaw`UPDATE "MoneyAccount" SET "isPrimary" = ("id" = ${id}) WHERE "userId" = ${userId}`;
}

const cardDays = (type: AccountType, s?: number, d?: number) => (type === "CARD" ? { statementDay: s ?? 5, dueDay: d ?? 25 } : {});

export async function createAccount(userId: string, a: NewAccount, tx: Tx = db): Promise<string> {
  const row = await tx.moneyAccount.create({
    data: { userId, type: a.type, name: cleanName(a.name), openingSatang: big(a.type === "CARD" ? -a.opening : a.opening), ...cardDays(a.type, a.statementDay, a.dueDay) },
  });
  return row.id;
}

export async function updateAccount(userId: string, id: string, patch: { name?: string; isSpendable?: boolean; statementDay?: number; dueDay?: number }) {
  const a = await getAccount(userId, id);
  await db.moneyAccount.update({
    where: { id },
    data: {
      ...(patch.name === undefined ? {} : { name: cleanName(patch.name) }),
      ...(patch.isSpendable === undefined || a.type === "CARD" ? {} : { isSpendable: patch.isSpendable }),
      ...(a.type === "CARD" ? { statementDay: patch.statementDay, dueDay: patch.dueDay } : {}),
    },
  });
}

export async function closeAccount(userId: string, id: string) {
  await db.$transaction(async (tx) => {
    const all = await listAccounts(userId, tx);
    const a = all.find((x) => x.id === id);
    if (!a) throw new NotFoundError();
    if (a.balance !== 0) throw new RuleError("ต้องให้ยอดเป็น 0 ก่อนถึงจะปิดได้");
    if (await tx.pocket.count({ where: { userId, accountId: id, closedAt: null } })) throw new RuleError("ยังมีกระเป๋าอยู่ในบัญชีนี้");
    const bills = await tx.bill.findMany({ where: { userId, accountId: id, endedAt: null }, select: { installments: true, installmentsPaid: true, _count: { select: { payments: { where: { transaction: { deletedAt: null } } } } } } });
    if (bills.some((b) => b.installments === null || b.installmentsPaid + b._count.payments < b.installments)) throw new RuleError("ยังมีบิลที่จ่ายจากบัญชีนี้");
    if (a.type !== "CARD" && all.filter((x) => x.type !== "CARD").length < 2) throw new RuleError("ต้องเหลือบัญชีธนาคารหรือเงินสดอย่างน้อย 1 บัญชี");
    if (a.isPrimary) throw new RuleError("ตั้งบัญชีอื่นเป็นบัญชีหลักก่อน");
    await tx.moneyAccount.update({ where: { id }, data: { closedAt: new Date() } });
  });
}

/** actual ของบัตรคือยอดค้างค่าบวก ส่วนต่างถูกจดเป็นรายการปรับยอด 1 รายการ คืน id หรือ null เมื่อยอดตรงอยู่แล้ว */
export async function syncBalance(userId: string, id: string, actual: Satang): Promise<string | null> {
  return db.$transaction(async (tx) => {
    const a = await getAccount(userId, id, tx);
    const diff = (a.type === "CARD" ? -actual : actual) - a.balance;
    if (diff === 0) return null;
    const row = await tx.transaction.create({
      data: {
        userId,
        type: "ADJUSTMENT",
        amountSatang: big(Math.abs(diff)),
        occurredOn: toDate(todayBangkok()),
        name: "ปรับยอด " + a.name,
        idempotencyKey: crypto.randomUUID(),
        ...(diff > 0 ? { toAccountId: id } : { fromAccountId: id }),
      },
    });
    return row.id;
  });
}
