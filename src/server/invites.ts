import { db } from "./db";

export const normEmail = (email: string) => email.trim().toLowerCase();

/** ปกติใครมี Google ก็สมัครได้ ตั้ง INVITE_ONLY=1 เมื่ออยากให้เข้าได้เฉพาะคนที่เชิญ */
export const inviteOnly = () => process.env.INVITE_ONLY === "1";

/** ต้องเป็นเมลที่ผู้ให้บริการยืนยันแล้ว ไม่งั้นใครก็เอาเมลคนอื่นมาสมัครได้ */
export const canSignUp = async (u: { email: string; emailVerified: boolean }) => (!inviteOnly() && u.emailVerified) || isInvited(u.email);

export async function isInvited(email: string): Promise<boolean> {
  const e = normEmail(email);
  if (process.env.OWNER_EMAIL && e === normEmail(process.env.OWNER_EMAIL)) return true;
  return (await db.invite.count({ where: { email: e } })) > 0;
}
export async function markInviteUsed(email: string) {
  await db.invite.updateMany({ where: { email: normEmail(email), usedAt: null }, data: { usedAt: new Date() } });
}
export async function invite(email: string) {
  await db.invite.upsert({ where: { email: normEmail(email) }, create: { email: normEmail(email) }, update: {} });
}
