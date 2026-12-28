import { db } from "./db";

export const normEmail = (email: string) => email.trim().toLowerCase();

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
