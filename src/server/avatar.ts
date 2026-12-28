import { randomUUID } from "node:crypto";
import { db } from "./db";
import { RuleError } from "./errors";
import { deleteObject, getObject, putObject } from "./storage";

const MAX = 200 * 1024;
const keyOf = (id: string) => "avatars/" + id;

/** ดูจากเนื้อไฟล์จริง ไม่เชื่อชื่อไฟล์หรือชนิดที่เบราว์เซอร์บอก SVG จึงเข้ามาไม่ได้ */
export function imageType(b: Uint8Array): string | null {
  const text = (from: number, to: number) => String.fromCharCode(...b.slice(from, to));
  if (text(0, 4) === "RIFF" && text(8, 12) === "WEBP") return "image/webp";
  if (b[0] === 0x89 && text(1, 4) === "PNG") return "image/png";
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  return null;
}

/** ลบไฟล์ไม่ได้ไม่ถือว่าพลาด ไม่มีใครเปิดรูปนั้นผ่านแอพได้แล้ว */
export const removeAvatarFile = (id: string) => deleteObject(keyOf(id)).catch((e) => console.error("ลบรูปโปรไฟล์ไม่ได้", e));

async function replace(userId: string, avatarId: string | null) {
  const old = await db.$transaction(async (tx) => {
    const p = await tx.profile.findUniqueOrThrow({ where: { userId }, select: { avatarId: true } });
    await tx.profile.update({ where: { userId }, data: { avatarId } });
    return p.avatarId;
  });
  if (old) await removeAvatarFile(old);
}

export async function saveAvatar(userId: string, bytes: Uint8Array<ArrayBuffer>) {
  const type = imageType(bytes);
  if (!type) throw new RuleError("ใช้ได้เฉพาะรูป JPG, PNG หรือ WebP");
  if (bytes.length > MAX) throw new RuleError("รูปใหญ่เกินไป");
  const id = randomUUID();
  await putObject(keyOf(id), bytes, type);
  try {
    await replace(userId, id);
  } catch (e) {
    await removeAvatarFile(id);
    throw e;
  }
}
export const removeAvatar = (userId: string) => replace(userId, null);

/** รูปของตัวเองเท่านั้น */
export async function readAvatar(userId: string): Promise<Response | null> {
  const p = await db.profile.findUnique({ where: { userId }, select: { avatarId: true } });
  return p?.avatarId ? getObject(keyOf(p.avatarId)) : null;
}
