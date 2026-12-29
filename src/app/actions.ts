"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect, unstable_rethrow } from "next/navigation";
import { isAPIError } from "better-auth/api";
import { z } from "zod";
import { isLocalDate } from "@/domain/cycle";
import { parseBaht, parseBahtOrZero } from "@/domain/money";
import { BACKGROUND_KEYS } from "@/lib/backgrounds";
import { PASSWORD_MAX, PASSWORD_MIN } from "@/lib/labels";
import type { Result } from "@/lib/result";
import { getAuth } from "@/server/auth";
import { removeAvatar as dropAvatar, saveAvatar as storeAvatar } from "@/server/avatar";
import * as accounts from "@/server/accounts";
import { setShelf } from "@/server/achievements";
import * as bills from "@/server/bills";
import * as cycles from "@/server/cycles";
import { NotFoundError, RuleError } from "@/server/errors";
import { deleteUser } from "@/server/export";
import { join, signInMethods } from "@/server/join";
import * as pockets from "@/server/pockets";
import { requireUserId, signOutElsewhere } from "@/server/session";
import * as tax from "@/server/tax";
import * as tx from "@/server/transactions";

const baht = z.string().transform((s, c) => parseBaht(s) ?? (c.addIssue("กรอกยอดเงินเป็นตัวเลข"), z.NEVER));
const bahtOrZero = z.string().default("").transform((s, c) => parseBahtOrZero(s) ?? (c.addIssue("กรอกยอดเงินเป็นตัวเลข"), z.NEVER));
const id = z.string().min(1, "เลือกบัญชีก่อน").max(60);
const optionalId = id.optional().or(z.literal("").transform(() => undefined));
const date = z.string().refine(isLocalDate, "วันที่ไม่ถูกต้อง");
const optionalDate = date.optional().or(z.literal("").transform(() => undefined));
const dayOfMonth = z.coerce.number().int().min(1).max(31);
const name = z.string().max(80);
const type = z.enum(["BANK", "CASH", "CARD"]);
const key = z.string().min(8).max(80);
const year = z.coerce.number().int();
const section = z.coerce.number().int().min(1).max(8).transform((n) => n as 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8);
const plan = { installments: z.coerce.number("ใส่จำนวนงวดเป็นตัวเลข").int("ใส่จำนวนงวดเป็นตัวเลข").min(1, "ใส่จำนวนงวดก่อน").max(120, "ผ่อนได้ไม่เกิน 120 งวด").optional(), installmentsPaid: z.coerce.number("ใส่จำนวนงวดเป็นตัวเลข").int("ใส่จำนวนงวดเป็นตัวเลข").min(0).max(119).optional() };
const foreign = { originalAmount: z.string().trim().default(""), originalCurrency: z.string().trim().toUpperCase().default("") };

function original(v: { originalAmount: string; originalCurrency: string }) {
  if (!v.originalAmount) return undefined;
  if (!/^\d{1,10}(\.\d{1,2})?$/.test(v.originalAmount) || !/^[A-Z]{3}$/.test(v.originalCurrency)) throw new RuleError("ยอดสกุลเงินต่างประเทศไม่ถูกต้อง เช่น 20 USD");
  return { amount: v.originalAmount, currency: v.originalCurrency };
}

/** ทุก action: ตรวจ session ตรวจ input แปลง error เป็นข้อความที่ผู้ใช้อ่านได้ */
async function act<S extends z.ZodType>(schema: S, raw: unknown, fn: (userId: string, v: z.output<S>) => Promise<string | null | void>): Promise<Result> {
  const userId = await requireUserId();
  const parsed = schema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "ข้อมูลไม่ถูกต้อง" };
  try {
    const out = await fn(userId, parsed.data);
    revalidatePath("/", "layout");
    return { ok: true, id: out || undefined };
  } catch (e) {
    unstable_rethrow(e);
    if (e instanceof RuleError || e instanceof NotFoundError) return { ok: false, error: e.message };
    console.error(e);
    return { ok: false, error: "บันทึกไม่สำเร็จ ลองอีกครั้ง" };
  }
}

// ---------- เข้าระบบ
const newPassword = z.string().min(PASSWORD_MIN, `รหัสผ่านต้องยาวอย่างน้อย ${PASSWORD_MIN} ตัว`).max(PASSWORD_MAX, `รหัสผ่านยาวได้ไม่เกิน ${PASSWORD_MAX} ตัว`);

/** เรียกก่อนมี session ได้ สิทธิ์มาจาก token ในลิงก์ */
export async function joinWithLink(raw: unknown): Promise<Result> {
  const v = z.object({ token: z.string().min(20).max(200), password: newPassword }).safeParse(raw);
  if (!v.success) return { ok: false, error: v.error.issues[0]?.message ?? "ข้อมูลไม่ถูกต้อง" };
  try {
    const email = await join(v.data.token, v.data.password);
    await getAuth().api.signInEmail({ body: { email, password: v.data.password }, headers: await headers() });
  } catch (e) {
    unstable_rethrow(e);
    if (e instanceof RuleError) return { ok: false, error: e.message };
    console.error(e);
    return { ok: false, error: "ตั้งรหัสผ่านไม่สำเร็จ ลองอีกครั้ง" };
  }
  redirect("/");
}
export async function savePassword(raw: unknown) {
  return act(z.object({ current: z.string().max(PASSWORD_MAX).default(""), password: newPassword }), raw, async (u, v) => {
    const h = await headers();
    try {
      if ((await signInMethods(u)).password) await getAuth().api.changePassword({ body: { currentPassword: v.current, newPassword: v.password }, headers: h });
      else await getAuth().api.setPassword({ body: { newPassword: v.password }, headers: h });
    } catch (e) {
      if (isAPIError(e) && e.body?.code === "INVALID_PASSWORD") throw new RuleError("รหัสผ่านปัจจุบันไม่ถูกต้อง");
      throw e;
    }
    await signOutElsewhere(u, h);
  });
}

// ---------- รายการ
export async function addTransaction(raw: unknown) {
  return act(z.object({ type: z.enum(["EXPENSE", "INCOME", "REFUND"]).default("EXPENSE"), amount: baht, accountId: id, name: name.default(""), categoryKey: z.string().max(40).optional(), idempotencyKey: key }), raw, (u, v) => tx.record(u, v));
}
export async function transfer(raw: unknown) {
  return act(z.object({ amount: baht, accountId: id, toAccountId: id, idempotencyKey: key }), raw, (u, v) => tx.record(u, { ...v, type: "TRANSFER" }));
}
export async function editTransaction(raw: unknown) {
  return act(z.object({ id, name, amount: baht.optional(), categoryKey: z.string().max(40).optional(), occurredOn: date.optional(), accountId: id.optional() }), raw, (u, { id, ...patch }) => tx.editTransaction(u, id, patch));
}
export async function removeTransaction(raw: unknown) {
  return act(z.object({ id }), raw, (u, v) => tx.removeTransaction(u, v.id));
}
export async function restoreTransaction(raw: unknown) {
  return act(z.object({ id }), raw, (u, v) => tx.restoreTransaction(u, v.id));
}
export async function suggestCategory(rawName: string): Promise<string | null> {
  const userId = await requireUserId();
  const v = name.safeParse(rawName);
  return v.success && v.data.trim() ? tx.suggestCategory(userId, v.data) : null;
}

// ---------- บัญชี
export async function addAccount(raw: unknown) {
  return act(z.object({ type, name, opening: bahtOrZero, statementDay: dayOfMonth.optional(), dueDay: dayOfMonth.optional() }), raw, (u, v) => accounts.createAccount(u, v));
}
export async function editAccount(raw: unknown) {
  return act(z.object({ id, name: name.optional(), isSpendable: z.boolean().optional(), statementDay: dayOfMonth.optional(), dueDay: dayOfMonth.optional() }), raw, (u, { id, ...patch }) => accounts.updateAccount(u, id, patch));
}
export async function setPrimaryAccount(raw: unknown) {
  return act(z.object({ id }), raw, (u, v) => accounts.setPrimaryAccount(u, v.id));
}
export async function closeAccount(raw: unknown) {
  return act(z.object({ id }), raw, (u, v) => accounts.closeAccount(u, v.id));
}
export async function syncBalance(raw: unknown) {
  return act(z.object({ id, actual: bahtOrZero }), raw, (u, v) => accounts.syncBalance(u, v.id, v.actual));
}

// ---------- รอบเงินและเงินเดือน
export async function onboard(raw: unknown) {
  const r = await act(
    z.object({ displayName: name.default(""), grossSalary: bahtOrZero, payDay: dayOfMonth, accounts: z.array(z.object({ type, name, opening: bahtOrZero })).min(1).max(30) }),
    raw,
    (u, v) => cycles.onboard(u, v),
  );
  if (r.ok) redirect("/");
  return r;
}
export async function movePayDate(raw: unknown) {
  return act(z.object({ date }), raw, (u, v) => cycles.movePayDate(u, v.date));
}
export async function setPayDay(raw: unknown) {
  return act(z.object({ payDay: dayOfMonth }), raw, (u, v) => cycles.setPayDay(u, v.payDay));
}
export async function confirmSalary(raw: unknown) {
  return act(z.object({ accountId: id, net: baht, idempotencyKey: key }), raw, (u, v) => cycles.confirmSalary(u, v));
}
export async function setSalary(raw: unknown) {
  return act(
    z.object({ month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "เลือกเดือนที่เริ่มใช้"), employer: name.default(""), gross: baht, sso: bahtOrZero, withholding: bahtOrZero, provident: bahtOrZero }),
    raw,
    (u, { month, ...v }) => {
      if (v.sso + v.withholding + v.provident > v.gross) throw new RuleError("รายการหักรวมกันมากกว่าเงินเดือน");
      return cycles.setSalary(u, { ...v, effectiveMonth: month + "-01" });
    },
  );
}
export async function removeSalary(raw: unknown) {
  return act(z.object({ id }), raw, (u, v) => cycles.removeSalary(u, v.id));
}

// ---------- บิล
export async function addBill(raw: unknown) {
  return act(
    z.object({ name, amount: baht.optional(), frequency: z.enum(["MONTHLY", "YEARLY"]), dueDay: dayOfMonth, dueMonth: z.coerce.number().int().min(1).max(12).optional(), accountId: optionalId, reserveInAccountId: optionalId, ...plan, ...foreign }),
    raw,
    (u, v) => bills.createBill(u, { ...v, original: original(v) }),
  );
}
export async function editBill(raw: unknown) {
  return act(
    z.object({ id, name, amount: baht.optional(), dueDay: dayOfMonth, dueMonth: z.coerce.number().int().min(1).max(12).optional(), accountId: optionalId, ...plan, ...foreign }),
    raw,
    (u, v) => bills.editBill(u, v.id, { ...v, original: original(v) }),
  );
}
export async function endBill(raw: unknown) {
  return act(z.object({ id }), raw, (u, v) => bills.endBill(u, v.id));
}
export async function payBill(raw: unknown) {
  return act(z.object({ billId: id, dueDate: date, amount: baht.optional(), accountId: optionalId }), raw, (u, v) => bills.payBill(u, v.billId, v.dueDate, v));
}
export async function unpayBill(raw: unknown) {
  return act(z.object({ billId: id, dueDate: date }), raw, (u, v) => bills.unpayBill(u, v.billId, v.dueDate));
}

// ---------- กระเป๋า
export async function addPocket(raw: unknown) {
  return act(z.object({ name, kind: z.enum(["GOAL", "LOCKED"]), accountId: id, target: baht, targetDate: optionalDate, planPerCycle: bahtOrZero }), raw, (u, v) => pockets.createPocket(u, v));
}
export async function putIn(raw: unknown) {
  return act(z.object({ id, amount: baht, accountId: optionalId }), raw, (u, v) => pockets.putIn(u, v.id, v.amount, v.accountId));
}
export async function takeOut(raw: unknown) {
  return act(z.object({ id, amount: baht, accountId: optionalId }), raw, (u, v) => pockets.takeOut(u, v.id, v.amount, v.accountId));
}
export async function closePocket(raw: unknown) {
  return act(z.object({ id }), raw, (u, v) => pockets.closePocket(u, v.id));
}

// ---------- ภาษี
export async function saveIncome(raw: unknown) {
  return act(
    z.object({ year, id: optionalId, section, subtype: z.string().max(20).optional(), payer: name.default(""), gross: baht, withheld: bahtOrZero, actualExpense: z.string().optional() }),
    raw,
    (u, { year, actualExpense, ...v }) => {
      let actual: number | null = null;
      if (v.subtype === "actual") {
        actual = parseBahtOrZero(actualExpense ?? "");
        if (actual === null) throw new RuleError("กรอกค่าใช้จ่ายจริงเป็นตัวเลข");
      }
      return tax.saveIncome(u, year, { ...v, actualExpense: actual });
    },
  );
}
export async function removeIncome(raw: unknown) {
  return act(z.object({ year, id }), raw, (u, v) => tax.removeIncome(u, v.year, v.id));
}
export async function saveDeduction(raw: unknown) {
  return act(z.object({ year, ruleId: z.string().max(40), amount: bahtOrZero }), raw, (u, v) => tax.saveDeduction(u, v.year, v.ruleId, v.amount));
}
export async function importSalary(raw: unknown) {
  return act(z.object({ year }), raw, (u, v) => tax.importSalary(u, v.year));
}

// ---------- Badge
export async function saveShelf(raw: unknown) {
  return act(z.object({ badges: z.array(z.string().max(40)).max(50) }), raw, (u, v) => setShelf(u, v.badges));
}

// ---------- ตั้งค่า
export async function updateProfile(raw: unknown) {
  return act(z.object({ displayName: name.optional(), background: z.enum(BACKGROUND_KEYS).optional(), glassTint: z.number().int().min(15).max(90).optional(), reduceEffects: z.boolean().optional() }), raw, (u, v) => cycles.updateProfile(u, v));
}
export async function saveAvatar(form: FormData) {
  return act(z.object({ file: z.instanceof(File, { message: "เลือกรูปก่อน" }).refine((f) => f.size <= 500_000, "รูปใหญ่เกินไป") }), { file: form.get("file") }, async (u, v) => storeAvatar(u, new Uint8Array(await v.file.arrayBuffer())));
}
export async function removeAvatar() {
  return act(z.object({}), {}, (u) => dropAvatar(u));
}
export async function deleteMyAccount(raw: unknown) {
  const r = await act(z.object({ confirm: z.literal("ลบ", "พิมพ์คำว่า ลบ เพื่อยืนยัน") }), raw, (u) => deleteUser(u));
  if (r.ok) redirect("/login");
  return r;
}
