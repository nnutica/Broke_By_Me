import "dotenv/config";
import { mkdir, writeFile } from "node:fs/promises";
import { db } from "@/server/db";
import { table, TABLES } from "./backup-tables";

const SECRET = ["accessToken", "refreshToken", "idToken", "password"];

async function main() {
  const data: Record<string, unknown[]> = {};
  await db.$transaction(async (tx) => { for (const t of TABLES) data[t] = await table(tx, t).findMany(); }, { isolationLevel: "RepeatableRead", timeout: 60_000 });
  data.account = data.account.map((a) => ({ ...(a as object), ...Object.fromEntries(SECRET.map((k) => [k, null])) }));
  await mkdir("backups", { recursive: true });
  const file = `backups/${new Date().toISOString().slice(0, 19).replaceAll(":", "")}.json`;
  await writeFile(file, JSON.stringify(data, (_, v) => (typeof v === "bigint" ? { $satang: String(v) } : v)), { mode: 0o600 });
  console.log(`สำรองไว้ที่ ${file} (${data.transaction.length} รายการ) ไฟล์นี้มีข้อมูลการเงินของทุกคน เก็บให้ดี`);
}
main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exitCode = 1; }).finally(() => db.$disconnect());
