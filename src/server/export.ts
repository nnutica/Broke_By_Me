import { db } from "./db";
import { removeAvatarFile } from "./avatar";
import { fromDate, num } from "./convert";

const TYPE = { EXPENSE: "รายจ่าย", INCOME: "รายรับ", REFUND: "คืนเงิน", TRANSFER: "โอน", ADJUSTMENT: "ปรับยอด" } as const;

/** กันโปรแกรมตารางตีความข้อความเป็นสูตร */
const cell = (v: string) => `"${v.replace(/^[=+\-@\t\r]/, "'$&").replace(/"/g, '""')}"`;

/** ขึ้นต้นด้วย BOM เพื่อให้ Excel อ่านภาษาไทยได้ */
export async function exportCsv(userId: string): Promise<string> {
  const rows = await db.transaction.findMany({ where: { userId, deletedAt: null }, include: { category: true, fromAccount: true, toAccount: true }, orderBy: [{ occurredOn: "asc" }, { createdAt: "asc" }] });
  const lines = rows.map((t) => [fromDate(t.occurredOn), TYPE[t.type], t.name, t.category?.name ?? "", t.fromAccount?.name ?? "", t.toAccount?.name ?? "", (num(t.amountSatang) / 100).toFixed(2), t.originalAmount ? `${t.originalAmount} ${t.originalCurrency}` : ""].map(cell).join(","));
  return "\uFEFF" + [["วันที่", "ประเภท", "ชื่อ", "หมวด", "จากบัญชี", "เข้าบัญชี", "จำนวนเงิน", "สกุลเงินเดิม"].map(cell).join(","), ...lines].join("\r\n");
}

/** ลบทุกอย่างของผู้ใช้ ตารางอื่นลบตามด้วย cascade รวมรูปโปรไฟล์ */
export async function deleteUser(userId: string) {
  const profile = await db.profile.findUnique({ where: { userId }, select: { avatarId: true } });
  await db.user.delete({ where: { id: userId } });
  if (profile?.avatarId) await removeAvatarFile(profile.avatarId);
}
