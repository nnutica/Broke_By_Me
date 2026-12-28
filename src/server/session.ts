import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getAuth } from "./auth";
import { getProfile } from "./cycles";
import { db } from "./db";

export const getUser = cache(async () => {
  const h = await headers(); // เรียกก่อน getAuth เพื่อให้ build รู้ว่าหน้านี้ทำตอน request
  return (await getAuth().api.getSession({ headers: h }))?.user ?? null;
});

export async function requireUserId(): Promise<string> {
  const user = await getUser();
  if (!user) redirect("/login");
  return user.id;
}

/** สำหรับหน้าในแอพ ผู้ใช้ที่ยังไม่ตั้งค่าครั้งแรกถูกพาไป /welcome */
export const requireProfile = cache(async () => {
  const userId = await requireUserId();
  const profile = await getProfile(userId);
  if (!profile) redirect("/welcome");
  return profile;
});

/**
 * ออกจากระบบทุกเครื่องยกเว้นเครื่องนี้
 * ไม่ใช้ revokeOtherSessions ของ Better Auth เพราะมันเปลี่ยน session ของเครื่องนี้ด้วย หน้าที่กำลังวาดต่อจาก action จะเด้งไป login
 */
export async function signOutElsewhere(userId: string, h: Headers) {
  const current = await getAuth().api.getSession({ headers: h });
  await db.session.deleteMany({ where: { userId, token: { not: current?.session.token ?? "" } } });
}
