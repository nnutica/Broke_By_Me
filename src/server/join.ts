import { createHash, randomBytes, randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { PASSWORD_MAX, PASSWORD_MIN } from "@/lib/labels";
import { db } from "./db";
import { RuleError } from "./errors";
import { invite, isInvited, normEmail } from "./invites";
import { clearAttempts } from "./throttle";

const DAYS = 7;
const idOf = (token: string) => "join:" + createHash("sha256").update(token).digest("hex");
const GONE = "ลิงก์นี้ใช้ไปแล้วหรือหมดอายุ ขอลิงก์ใหม่จากเจ้าของแอพ";

/** ลิงก์ใช้ครั้งเดียวสำหรับตั้งรหัสผ่าน ใช้ได้ทั้งคนใหม่และคนลืมรหัส ใน DB เก็บแค่ hash ของ token */
export async function createJoinToken(rawEmail: string): Promise<string> {
  const email = normEmail(rawEmail);
  await invite(email);
  const token = randomBytes(32).toString("base64url");
  const identifier = "join:" + email;
  await db.$transaction([
    db.verification.deleteMany({ where: { identifier } }), // ลิงก์เก่าของคนนี้ใช้ไม่ได้แล้ว
    db.verification.create({ data: { id: idOf(token), identifier, value: email, expiresAt: new Date(Date.now() + DAYS * 86_400_000) } }),
  ]);
  return token;
}

export async function joinEmail(token: string): Promise<string | null> {
  const row = await db.verification.findUnique({ where: { id: idOf(token) } });
  return row && row.expiresAt > new Date() ? row.value : null;
}

/** ตั้งรหัสผ่านจากลิงก์ แล้วคืนอีเมลไปเข้าระบบต่อ session เดิมทุกเครื่องถูกตัด */
export async function join(token: string, password: string): Promise<string> {
  if (password.length < PASSWORD_MIN || password.length > PASSWORD_MAX) throw new RuleError(`รหัสผ่านต้องยาว ${PASSWORD_MIN}-${PASSWORD_MAX} ตัว`);
  if (!(await joinEmail(token))) throw new RuleError(GONE);
  const hash = await hashPassword(password);
  const email = await db.$transaction(async (tx) => {
    const row = await tx.verification.findUnique({ where: { id: idOf(token) } });
    const { count } = await tx.verification.deleteMany({ where: { id: idOf(token), expiresAt: { gt: new Date() } } });
    if (!row || !count || !(await isInvited(row.value))) throw new RuleError(GONE);
    const user = await tx.user.upsert({ where: { email: row.value }, create: { id: randomUUID(), email: row.value, name: "", emailVerified: true }, update: { emailVerified: true } });
    const own = await tx.account.updateMany({ where: { userId: user.id, providerId: "credential" }, data: { password: hash } });
    if (!own.count) await tx.account.create({ data: { id: randomUUID(), userId: user.id, accountId: user.id, providerId: "credential", password: hash } });
    await tx.session.deleteMany({ where: { userId: user.id } });
    await tx.invite.updateMany({ where: { email: row.value, usedAt: null }, data: { usedAt: new Date() } });
    return row.value;
  });
  await clearAttempts(email);
  return email;
}

export async function signInMethods(userId: string) {
  const rows = await db.account.findMany({ where: { userId }, select: { providerId: true } });
  const has = (p: string) => rows.some((r) => r.providerId === p);
  return { password: has("credential"), google: has("google") };
}
