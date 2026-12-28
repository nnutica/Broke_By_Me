import "dotenv/config";
import { db } from "@/server/db";
import { listAccounts, type NewAccount } from "@/server/accounts";
import { onboard } from "@/server/cycles";

if (process.env.ALLOW_DB_TESTS !== "1") throw new Error("ตั้ง ALLOW_DB_TESTS=1 ใน .env ของ branch dev ก่อน ห้ามใช้กับ production");

export const B = (baht: number) => Math.round(baht * 100);
export const TODAY = "2027-01-15";

export async function withTestUser(fn: (userId: string) => Promise<void>) {
  const id = "test-" + crypto.randomUUID();
  await db.user.create({ data: { id, name: "test", email: id + "@test.invalid" } });
  try {
    await fn(id);
  } finally {
    await db.user.deleteMany({ where: { id } });
  }
}

export const prototypeAccounts: NewAccount[] = [
  { type: "BANK", name: "บัญชีเงินเดือน", opening: B(22000) },
  { type: "BANK", name: "บัญชีใช้จ่าย", opening: B(4000) },
  { type: "CASH", name: "เงินสด", opening: B(500) },
  { type: "BANK", name: "บัญชีออม", opening: B(15000) },
  { type: "CARD", name: "บัตรหลัก", opening: B(2200), statementDay: 5, dueDay: 25 },
  { type: "CARD", name: "บัตรสำรอง", opening: B(800), statementDay: 20, dueDay: 10 },
];

export async function setup(userId: string, accounts = prototypeAccounts) {
  await onboard(userId, { grossSalary: B(30000), payDay: 25, accounts }, TODAY);
  return ids(userId);
}

export async function ids(userId: string) {
  return Object.fromEntries((await listAccounts(userId)).map((a) => [a.name, a.id])) as Record<string, string>;
}

export async function balances(userId: string) {
  return Object.fromEntries((await listAccounts(userId)).map((a) => [a.name, a.balance / 100]));
}

export const key = () => crypto.randomUUID();
