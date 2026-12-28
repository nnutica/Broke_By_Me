import { createHash } from "node:crypto";
import { db } from "./db";

const LIMIT = 8;
const WINDOW = 15 * 60_000;
const idOf = (email: string) => "attempt:" + createHash("sha256").update(email.trim().toLowerCase()).digest("hex");

/**
 * นับการลองรหัสผ่านต่ออีเมล เก็บใน DB เพราะบน Vercel แต่ละเครื่องไม่เห็นหน่วยความจำของกัน
 * นับก่อนตรวจรหัส ยิงพร้อมกันหลายคำขอก็เกินโควตาไม่ได้
 */
export async function countAttempt(email: string, now = new Date()): Promise<boolean> {
  const id = idOf(email);
  await db.verification.deleteMany({ where: { id: { startsWith: "attempt:" }, expiresAt: { lte: now } } });
  const until = new Date(now.getTime() + WINDOW);
  const [row] = await db.$queryRaw<{ n: number }[]>`
    insert into "Verification" (id, identifier, value, "expiresAt", "updatedAt") values (${id}, ${id}, '1', ${until}, ${now})
    on conflict (id) do update set value = ("Verification".value::int + 1)::text
    returning value::int as n`;
  return row.n <= LIMIT;
}
export const clearAttempts = (email: string) => db.verification.deleteMany({ where: { id: idOf(email) } });
