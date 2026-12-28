import "dotenv/config";
import { db } from "@/server/db";
import { createJoinToken } from "@/server/join";

const emails = process.argv.slice(2);
async function main() {
  if (!emails.length) {
    for (const i of await db.invite.findMany({ orderBy: { createdAt: "asc" } })) console.log(i.email, i.usedAt ? "เข้าใช้แล้ว" : "ยังไม่เข้า");
    return console.log("เชิญเพิ่ม หรือออกลิงก์ให้คนลืมรหัส: npm run invite -- friend@example.com");
  }
  const base = process.env.BETTER_AUTH_URL;
  if (!base) throw new Error("ยังไม่ได้ตั้ง BETTER_AUTH_URL ใน .env");
  const bad = emails.find((e) => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e));
  if (bad) throw new Error(`อีเมลไม่ถูกต้อง: ${bad}`);
  for (const e of emails) console.log(`\n${e}\n${new URL("/join?token=" + (await createJoinToken(e)), base)}`);
  console.log("\nลิงก์ใช้ได้ครั้งเดียวภายใน 7 วัน ใครถือลิงก์ก็ตั้งรหัสได้ ส่งให้เจ้าตัวโดยตรงเท่านั้น");
}
main().catch((e) => { console.error(e instanceof Error ? e.message : e); process.exitCode = 1; }).finally(() => db.$disconnect());
