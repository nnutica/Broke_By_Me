import { createHash, createHmac, randomBytes, randomUUID } from "node:crypto";
import type { BrowserContext } from "@playwright/test";
import { Client } from "pg";

if (process.env.ALLOW_DB_TESTS !== "1") throw new Error("ตั้ง ALLOW_DB_TESTS=1 ใน .env ของ branch dev ก่อน ห้ามใช้กับ production");

export async function sql(text: string, values: unknown[] = []) {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    return (await client.query(text, values)).rows;
  } finally {
    await client.end();
  }
}

/** สร้างผู้ใช้ทดสอบกับ session ตรงใน DB แทนการกด Google */
export async function signIn(context: BrowserContext) {
  const userId = "e2e-" + randomUUID();
  const token = randomBytes(24).toString("base64url");
  await sql(`insert into "User" (id, name, email, "emailVerified", "updatedAt") values ($1, 'e2e', $2, true, now())`, [userId, userId + "@test.invalid"]);
  await sql(`insert into "Session" (id, token, "userId", "expiresAt", "updatedAt") values ($1, $2, $3, now() + interval '1 day', now())`, [randomUUID(), token, userId]);
  const signature = createHmac("sha256", process.env.BETTER_AUTH_SECRET!).update(token).digest("base64");
  await context.addCookies([{ name: "better-auth.session_token", value: encodeURIComponent(`${token}.${signature}`), domain: "localhost", path: "/", httpOnly: true, sameSite: "Lax" }]);
  return userId;
}
export const deleteUser = (id: string) => sql(`delete from "User" where id = $1`, [id]);

/** ลิงก์ตั้งรหัสแบบเดียวกับที่ npm run invite ออกให้ */
export async function joinToken() {
  const email = `join-${randomUUID()}@test.invalid`;
  const token = randomBytes(32).toString("base64url");
  await sql(`insert into "Invite" (email) values ($1)`, [email]);
  await sql(`insert into "Verification" (id, identifier, value, "expiresAt", "updatedAt") values ($1, $2, $3, now() + interval '1 day', now())`, ["join:" + createHash("sha256").update(token).digest("hex"), "join:" + email, email]);
  return { email, token };
}
