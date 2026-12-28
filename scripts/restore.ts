import "dotenv/config";
import { readFile } from "node:fs/promises";
import { db } from "@/server/db";
import { table, TABLES } from "./backup-tables";

async function main() {
  const file = process.argv[2];
  if (!file) throw new Error("ใส่ชื่อไฟล์ เช่น npm run restore -- backups/2027-01-01T000000.json");
  const data = JSON.parse(await readFile(file, "utf8"), (_, v) => (v && typeof v === "object" && "$satang" in v ? BigInt(v.$satang) : v));
  if (await db.user.count()) throw new Error("ฐานข้อมูลนี้มีผู้ใช้อยู่แล้ว กู้คืนได้เฉพาะลงฐานเปล่าที่ migrate แล้ว");
  await db.$transaction(async (tx) => {
    for (const t of TABLES) for (let i = 0; i < data[t].length; i += 500) await table(tx, t).createMany({ data: data[t].slice(i, i + 500) });
  }, { timeout: 120_000 });
  for (const t of TABLES) {
    const n = await table(db, t).count();
    if (n !== data[t].length) throw new Error(`${t} ได้ ${n} จาก ${data[t].length} แถว`);
  }
  console.log(`กู้คืนครบ ${data.transaction.length} รายการ`);
}
main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exitCode = 1; }).finally(() => db.$disconnect());
