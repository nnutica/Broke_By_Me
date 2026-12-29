import { describe, expect, it } from "vitest";
import { closeAccount, listAccounts, setPrimaryAccount, syncBalance, updateAccount } from "@/server/accounts";
import { billsUntil, createBill, editBill, endBill, listBills, payBill, unpayBill } from "@/server/bills";
import { confirmSalary, currentCycle, listSalaries, movePayDate, onboard, setSalary } from "@/server/cycles";
import { getDashboard } from "@/server/dashboard";
import { db } from "@/server/db";
import { NotFoundError, RuleError } from "@/server/errors";
import { deleteUser, exportCsv } from "@/server/export";
import { closePocket, createPocket, listPockets, putIn, takeOut } from "@/server/pockets";
import { getTaxYear, removeIncome, saveDeduction, saveIncome } from "@/server/tax";
import { editTransaction, frequentItems, listTransactions, record, removeTransaction, restoreTransaction, suggestCategory } from "@/server/transactions";
import { B, balances, key, setup, TODAY, withTestUser } from "./helpers";

const run = (name: string, fn: (u: string) => Promise<void>) => it(name, () => withTestUser(fn));
const available = async (u: string, today = TODAY) => (await getDashboard(u, today)).spendable.available / 100;

/** ข้อมูลชุดเดียวกับ prototype ที่ใช้ได้อีก 7,000 */
async function prototype(u: string) {
  const a = await setup(u);
  await updateAccount(u, a["บัญชีออม"], { isSpendable: false });
  const card = a["บัตรหลัก"], bank = a["บัญชีเงินเดือน"];
  const bills = {
    claude: await createBill(u, { name: "Claude Code", amount: B(750), frequency: "MONTHLY", dueDay: 16, accountId: card }, TODAY),
    phone: await createBill(u, { name: "มือถือ", amount: B(250), frequency: "MONTHLY", dueDay: 18, accountId: card }, TODAY),
    net: await createBill(u, { name: "เน็ตบ้าน", amount: B(500), frequency: "MONTHLY", dueDay: 20, accountId: bank }, TODAY),
    rent: await createBill(u, { name: "ค่าห้อง", amount: B(3500), frequency: "MONTHLY", dueDay: 22, accountId: bank }, TODAY),
  };
  const trip = await createPocket(u, { name: "เที่ยว", kind: "GOAL", accountId: bank, target: B(20000), planPerCycle: 0 });
  const safe = await createPocket(u, { name: "ฉุกเฉิน", kind: "LOCKED", accountId: bank, target: B(30000), planPerCycle: 0 });
  await putIn(u, trip, B(6000), undefined, "2026-12-20");
  await putIn(u, safe, B(3500), undefined, "2026-12-20");
  await db.pocket.update({ where: { id: trip }, data: { planPerCycleSatang: BigInt(B(2000)) } });
  return { a, bills, trip, safe, card, bank };
}

describe("รายการ", () => {
  run("จ่าย รูดบัตร จ่ายบัตร คืนเงิน", async (u) => {
    const a = await setup(u);
    await record(u, { type: "EXPENSE", amount: B(65), accountId: a["บัญชีใช้จ่าย"], idempotencyKey: key() });
    await record(u, { type: "EXPENSE", amount: B(100), accountId: a["บัตรหลัก"], idempotencyKey: key() });
    await record(u, { type: "REFUND", amount: B(30), accountId: a["บัตรหลัก"], idempotencyKey: key() });
    const pay = await record(u, { type: "TRANSFER", amount: B(2270), accountId: a["บัญชีเงินเดือน"], toAccountId: a["บัตรหลัก"], idempotencyKey: key() });
    expect(await balances(u)).toMatchObject({ บัญชีใช้จ่าย: 3935, บัตรหลัก: 0, บัญชีเงินเดือน: 19730 });
    expect((await db.transaction.findUniqueOrThrow({ where: { id: pay } })).name).toBe("จ่ายบัตร บัตรหลัก");
    await expect(record(u, { type: "TRANSFER", amount: B(1), accountId: a["บัญชีเงินเดือน"], toAccountId: a["บัตรหลัก"], idempotencyKey: key() })).rejects.toThrow("จ่ายเกินยอดที่ค้างอยู่");
  });

  run("กดซ้ำ 5 ครั้งพร้อมกันได้รายการเดียว", async (u) => {
    const a = await setup(u);
    const k = key();
    const got = await Promise.all(Array.from({ length: 5 }, () => record(u, { type: "EXPENSE", amount: B(65), accountId: a["เงินสด"], name: "กาแฟ", idempotencyKey: k })));
    expect(new Set(got).size).toBe(1);
    expect((await balances(u))["เงินสด"]).toBe(435);
  });

  run("ลบ กู้คืน แก้ไข", async (u) => {
    const a = await setup(u);
    const id = await record(u, { type: "EXPENSE", amount: B(100), accountId: a["เงินสด"], idempotencyKey: key() });
    await removeTransaction(u, id);
    expect((await balances(u))["เงินสด"]).toBe(500);
    await restoreTransaction(u, id);
    await editTransaction(u, id, { amount: B(40), accountId: a["บัญชีใช้จ่าย"], categoryKey: "fun", name: "หนัง" });
    expect(await balances(u)).toMatchObject({ เงินสด: 500, บัญชีใช้จ่าย: 3960 });
    expect((await listTransactions(u, { q: "หนัง" })).items).toMatchObject([{ amount: B(40), category: { key: "fun" } }]);
    await db.transaction.update({ where: { id }, data: { deletedAt: new Date(Date.now() - 31 * 86400000) } });
    await expect(restoreTransaction(u, id)).rejects.toThrow("30 วัน");
  });

  run("ปรับยอดให้ตรง", async (u) => {
    const a = await setup(u);
    expect(await syncBalance(u, a["เงินสด"], B(400))).not.toBeNull();
    expect(await syncBalance(u, a["เงินสด"], B(400))).toBeNull();
    await syncBalance(u, a["บัตรหลัก"], B(3000));
    expect(await balances(u)).toMatchObject({ เงินสด: 400, บัตรหลัก: -3000 });
  });

  run("จำหมวดจากชื่อร้าน และรายการที่ใช้บ่อย", async (u) => {
    const a = await setup(u);
    for (let i = 0; i < 2; i++) await record(u, { type: "EXPENSE", amount: B(750), accountId: a["บัตรหลัก"], name: "Claude Code", categoryKey: "shop", idempotencyKey: key() });
    expect(await suggestCategory(u, " claude  code ")).toBe("shop");
    expect(await frequentItems(u)).toEqual([{ name: "Claude Code", amount: B(750), categoryKey: "shop", accountId: a["บัตรหลัก"] }]);
    // ราคาต่างกันนับรวม ใช้ยอดกับบัญชีของครั้งล่าสุด จดครั้งเดียวไม่ขึ้น
    for (const [amount, account] of [[50, "เงินสด"], [60, "เงินสด"], [55, "บัญชีใช้จ่าย"]] as const) await record(u, { type: "EXPENSE", amount: B(amount), accountId: a[account], name: "ข้าวมันไก่", categoryKey: "food", idempotencyKey: key() });
    await record(u, { type: "EXPENSE", amount: B(20), accountId: a["เงินสด"], name: "น้ำ", categoryKey: "food", idempotencyKey: key() });
    expect((await frequentItems(u)).map((f) => [f.name, f.amount, f.accountId])).toEqual([["ข้าวมันไก่", B(55), a["บัญชีใช้จ่าย"]], ["Claude Code", B(750), a["บัตรหลัก"]]]);
  });

  run("แบ่งหน้าไม่ซ้ำไม่หาย", async (u) => {
    const a = await setup(u);
    for (let i = 0; i < 5; i++) await record(u, { type: "EXPENSE", amount: B(i + 1), accountId: a["เงินสด"], idempotencyKey: key() });
    const p1 = await listTransactions(u, { take: 3 });
    const p2 = await listTransactions(u, { take: 3, cursor: p1.nextCursor! });
    expect(new Set([...p1.items, ...p2.items].map((t) => t.id)).size).toBe(5);
    expect(p2.nextCursor).toBeNull();
  });
});

describe("บัญชี", () => {
  run("ปิดบัญชี", async (u) => {
    const { a, trip } = await prototype(u);
    await expect(closeAccount(u, a["เงินสด"])).rejects.toThrow("ต้องให้ยอดเป็น 0");
    await syncBalance(u, a["เงินสด"], 0);
    await closeAccount(u, a["เงินสด"]);
    expect(await balances(u)).not.toHaveProperty("เงินสด");
    await syncBalance(u, a["บัญชีเงินเดือน"], 0);
    await expect(closeAccount(u, a["บัญชีเงินเดือน"])).rejects.toThrow("ยังมีกระเป๋า");
    expect(trip).toBeTruthy();
  });
  run("ไม่รับเลขบัญชีในชื่อ", async (u) => {
    const a = await setup(u);
    await expect(updateAccount(u, a["เงินสด"], { name: "123-4-56789-0" })).rejects.toThrow("ไม่ต้องใส่เลขบัญชี");
  });
});

describe("รอบเงิน", () => {
  run("เข้าครั้งแรก", async (u) => {
    await expect(onboard(u, { grossSalary: 0, payDay: 25, accounts: [{ type: "CARD", name: "บัตร", opening: 0 }] }, TODAY)).rejects.toThrow("อย่างน้อย 1 บัญชี");
    await setup(u);
    expect(await currentCycle(u)).toEqual({ startDate: "2026-12-25", nextPayDate: "2027-01-25" });
    expect(await db.category.count({ where: { userId: u } })).toBe(6);
    await expect(setup(u)).rejects.toThrow("ไปแล้ว");
  });
  run("เลื่อนวันเงินออกเฉพาะรอบ แล้วยืนยันเงินเข้า", async (u) => {
    const a = await setup(u);
    await expect(movePayDate(u, "2027-01-15", TODAY)).rejects.toThrow(RuleError);
    await movePayDate(u, "2027-01-28", TODAY);
    const k = key();
    const i = { accountId: a["บัญชีเงินเดือน"], net: B(29125), idempotencyKey: k };
    await expect(confirmSalary(u, i, "2027-01-27")).rejects.toThrow("ยังไม่ถึงวันเงินออก");
    expect((await getDashboard(u, "2027-01-28")).spendable.status).toBe("awaiting-salary");
    await Promise.all([confirmSalary(u, i, "2027-01-31"), confirmSalary(u, i, "2027-01-31")]);
    await confirmSalary(u, i, "2027-01-31");
    expect(await currentCycle(u)).toEqual({ startDate: "2027-01-28", nextPayDate: "2027-02-25" });
    expect(await db.payCycle.count({ where: { userId: u } })).toBe(2);
    expect((await balances(u))["บัญชีเงินเดือน"]).toBe(51125);
  });
  run("หายไปสองเดือนแล้วกลับมา", async (u) => {
    const a = await setup(u);
    await confirmSalary(u, { accountId: a["บัญชีเงินเดือน"], net: B(29125), idempotencyKey: key() }, "2027-04-02");
    expect(await currentCycle(u)).toEqual({ startDate: "2027-03-25", nextPayDate: "2027-04-25" });
  });
});

describe("หน้าแรก บิล กระเป๋า", () => {
  run("ได้ 7,000 เท่ากับ prototype", async (u) => {
    await prototype(u);
    const d = await getDashboard(u, TODAY);
    expect(d.spendable).toEqual({ cash: B(26500), cardDebt: B(3000), billsDue: B(5000), planned: B(2000), held: B(9500), available: B(7000), daysLeft: 10, perDay: B(700), status: "ok" });
    expect(d.history).toHaveLength(22);
  });
  run("จ่ายบิล กดซ้ำ ยกเลิก จ่ายใหม่ กู้คืน", async (u) => {
    const { bills } = await prototype(u);
    await Promise.all(Array.from({ length: 5 }, () => payBill(u, bills.claude, "2027-01-16", {}, TODAY)));
    expect((await listTransactions(u, { q: "Claude" })).items).toHaveLength(1);
    expect(await available(u)).toBe(7000);
    expect((await getDashboard(u, TODAY)).spendByDay.at(-1)).toBe(0);
    const old = (await listTransactions(u, { q: "Claude" })).items[0].id;
    await removeTransaction(u, old);
    expect((await billsUntil(u, "2027-01-25", "2026-12-25")).find((b) => b.name === "Claude Code")?.paid).toBe(false);
    await restoreTransaction(u, old);
    expect((await billsUntil(u, "2027-01-25", "2026-12-25")).find((b) => b.name === "Claude Code")?.paid).toBe(true);
    await unpayBill(u, bills.claude, "2027-01-16");
    await payBill(u, bills.claude, "2027-01-16", { amount: B(712.4) }, TODAY);
    await expect(restoreTransaction(u, old)).rejects.toThrow("ถูกจ่ายใหม่ไปแล้ว");
    expect((await balances(u))["บัตรหลัก"]).toBe(-2912.4);
    await expect(payBill(u, bills.claude, "2027-01-17", {}, TODAY)).rejects.toThrow(NotFoundError);
    await expect(editTransaction(u, (await listTransactions(u, { q: "Claude" })).items[0].id, { amount: B(1) })).rejects.toThrow("มาจากบิล");
  });
  run("บิลค้างจากรอบก่อนยังอยู่ และเลิกบิลได้", async (u) => {
    const { bills } = await prototype(u);
    const due = await billsUntil(u, "2027-02-25", "2027-01-25");
    expect(due.filter((b) => b.name === "ค่าห้อง").map((b) => b.dueDate)).toEqual(["2027-01-22", "2027-02-22"]);
    await endBill(u, bills.rent);
    expect((await billsUntil(u, "2027-02-25", "2027-01-25")).some((b) => b.name === "ค่าห้อง")).toBe(false);
  });
  run("บิลที่ไม่เลือกบัญชี จ่ายจากบัญชีหลัก และตามไปเมื่อเปลี่ยนบัญชีหลัก", async (u) => {
    const a = await setup(u);
    const primary = async () => (await listAccounts(u)).filter((x) => x.isPrimary).map((x) => x.name);
    expect(await primary()).toEqual(["บัญชีเงินเดือน"]);
    const net = await createBill(u, { name: "เน็ต", amount: B(500), frequency: "MONTHLY", dueDay: 20 }, TODAY);
    const netflix = await createBill(u, { name: "Netflix", amount: B(400), frequency: "MONTHLY", dueDay: 21, accountId: a["บัตรหลัก"] }, TODAY);
    const labels = async () => Object.fromEntries((await billsUntil(u, "2027-01-25", "2026-12-25")).map((b) => [b.name, b.accountLabel]));
    expect(await labels()).toEqual({ เน็ต: "บัญชีเงินเดือน", Netflix: "บัตรหลัก" });
    const before = await available(u);
    await expect(setPrimaryAccount(u, a["บัตรหลัก"])).rejects.toThrow("บัตรเครดิต");
    await Promise.all([setPrimaryAccount(u, a["เงินสด"]), setPrimaryAccount(u, a["บัญชีใช้จ่าย"])]);
    expect(await primary()).toHaveLength(1);
    await setPrimaryAccount(u, a["บัญชีใช้จ่าย"]);
    expect(await primary()).toEqual(["บัญชีใช้จ่าย"]);
    expect(await labels()).toEqual({ เน็ต: "บัญชีใช้จ่าย", Netflix: "บัตรหลัก" });
    expect(await available(u)).toBe(before);
    await payBill(u, net, "2027-01-20", {}, TODAY);
    await payBill(u, netflix, "2027-01-21", {}, TODAY);
    expect(await balances(u)).toMatchObject({ บัญชีเงินเดือน: 22000, บัญชีใช้จ่าย: 3500, บัตรหลัก: -2600 });
    await syncBalance(u, a["บัญชีใช้จ่าย"], 0);
    await expect(closeAccount(u, a["บัญชีใช้จ่าย"])).rejects.toThrow("บัญชีหลัก");
    await editBill(u, netflix, { name: "Netflix", amount: B(400), dueDay: 21 }, TODAY);
    expect((await listBills(u)).map((b) => [b.name, b.accountId, b.accountLabel])).toEqual([["เน็ต", null, "บัญชีใช้จ่าย"], ["Netflix", null, "บัญชีใช้จ่าย"]]);
  });
  run("แก้บิล ยอดเปลี่ยน งวดที่จ่ายแล้วยังจ่ายแล้ว", async (u) => {
    const { bills, bank } = await prototype(u);
    const get = async (name: string) => (await billsUntil(u, "2027-02-25", "2026-12-25")).filter((b) => b.name === name).map((b) => [b.dueDate, b.paid, b.amount]);
    await payBill(u, bills.claude, "2027-01-16", {}, TODAY);
    await editBill(u, bills.claude, { name: "Claude Max", amount: B(900), dueDay: 20, accountId: bank }, TODAY);
    expect(await get("Claude Max")).toEqual([["2027-01-20", true, B(750)], ["2027-02-20", false, B(900)]]);
    expect((await listTransactions(u, { q: "Claude" })).items[0].amount).toBe(B(750));
    expect((await listBills(u)).find((b) => b.id === bills.claude)).toMatchObject({ accountId: bank, dueDay: 20, amount: B(900) });
    const before = await available(u);
    await editBill(u, bills.rent, { name: "ค่าห้อง", amount: B(4000), dueDay: 22, accountId: bank }, TODAY);
    expect(await available(u)).toBe(before - 500);
    await endBill(u, bills.rent);
    await expect(editBill(u, bills.rent, { name: "x", amount: B(1), dueDay: 1, accountId: bank }, TODAY)).rejects.toThrow(NotFoundError);
  });
  run("เลื่อนวันบิล ไม่ทำให้มีบิลค้างที่ไม่เคยมี", async (u) => {
    const { bank } = await setup(u, [{ type: "BANK", name: "bank", opening: B(9000) }]);
    const id = await createBill(u, { name: "เน็ต", amount: B(500), frequency: "MONTHLY", dueDay: 5, accountId: bank }, "2027-01-10");
    const dates = async () => (await billsUntil(u, "2027-03-01", "2027-01-01")).map((b) => b.dueDate);
    const to = (dueDay: number, today: string) => editBill(u, id, { name: "เน็ต", amount: B(500), dueDay, accountId: bank }, today);
    await to(12, "2027-01-15");
    expect(await dates()).toEqual(["2027-02-12"]);
    await to(31, "2027-01-15");
    expect(await dates()).toEqual(["2027-01-31", "2027-02-28"]);
    await to(3, "2027-02-02");
    expect(await dates()).toEqual(["2027-01-03", "2027-02-03"]);
  });
  run("แก้บิลรายปี กระเป๋าที่ทยอยเก็บเปลี่ยนตาม", async (u) => {
    const { bank } = await setup(u, [{ type: "BANK", name: "bank", opening: B(20000) }]);
    const id = await createBill(u, { name: "ประกัน", amount: B(12000), frequency: "YEARLY", dueDay: 20, dueMonth: 1, accountId: bank, reserveInAccountId: bank }, TODAY);
    await expect(editBill(u, id, { name: "ประกัน", amount: B(24000), dueDay: 20, accountId: bank }, TODAY)).rejects.toThrow("เลือกเดือน");
    await editBill(u, id, { name: "ประกันรถ", amount: B(24000), dueDay: 1, dueMonth: 6, accountId: bank }, TODAY);
    expect((await listPockets(u, "2026-12-25"))[0]).toMatchObject({ name: "ประกันรถ", target: B(24000), planPerCycle: B(2000) });
    expect((await billsUntil(u, "2028-01-01", "2026-12-25")).map((b) => b.dueDate)).toEqual(["2027-06-01"]);
  });
  run("บิลรายปีที่ทยอยเก็บ ไม่ถูกหักซ้ำ", async (u) => {
    const a = await setup(u, [{ type: "BANK", name: "ธนาคาร", opening: B(20000) }]);
    const id = await createBill(u, { name: "ประกัน", amount: B(12000), frequency: "YEARLY", dueDay: 20, dueMonth: 1, accountId: a["ธนาคาร"], reserveInAccountId: a["ธนาคาร"], original: { amount: "350", currency: "USD" } }, TODAY);
    const [p] = await listPockets(u, "2026-12-25");
    expect(p).toMatchObject({ planPerCycle: B(1000), kind: "LOCKED" });
    await putIn(u, p.id, B(11000), undefined, TODAY);
    const s = (await getDashboard(u, TODAY)).spendable;
    expect([s.billsDue, s.held, s.planned, s.available]).toEqual([B(1000), B(11000), 0, B(8000)]);
    await payBill(u, id, "2027-01-20", {}, TODAY);
    expect((await listPockets(u, "2026-12-25"))[0]).toMatchObject({ held: 0, planRemaining: 0 });
    expect(await available(u)).toBe(8000);
    expect((await listTransactions(u, {})).items[0].original).toBe("350 USD");
  });
  run("เก็บ ถอน และโอนข้ามบัญชี", async (u) => {
    const { a, trip } = await prototype(u);
    await putIn(u, trip, B(2000), undefined, TODAY);
    expect(await available(u)).toBe(7000);
    await putIn(u, trip, B(500), undefined, TODAY);
    expect(await available(u)).toBe(6500);
    const far = await createPocket(u, { name: "ออมยาว", kind: "GOAL", accountId: a["บัญชีออม"], target: B(5000), planPerCycle: 0 });
    await putIn(u, far, B(500), a["บัญชีใช้จ่าย"], TODAY);
    expect(await available(u)).toBe(6000);
    expect((await balances(u))["บัญชีออม"]).toBe(15500);
    await expect(takeOut(u, far, B(501), undefined, TODAY)).rejects.toThrow("ถอนได้ไม่เกิน 500 บาท");
    await expect(putIn(u, far, B(99999), a["บัญชีใช้จ่าย"], TODAY)).rejects.toThrow("เหลือให้เก็บ 3,500 บาท");
    await expect(closePocket(u, far)).rejects.toThrow("ถอนเงินออกให้หมด");
    const transfer = (await listTransactions(u, { q: "ออมยาว" })).items[0];
    await takeOut(u, far, B(200), undefined, TODAY);
    await expect(removeTransaction(u, transfer.id)).rejects.toThrow("ถูกใช้ไปแล้ว");
    await putIn(u, far, B(200), undefined, TODAY);
    await removeTransaction(u, transfer.id);
    expect((await listPockets(u, "2026-12-25")).find((p) => p.id === far)?.held).toBe(0);
    await closePocket(u, far);
    expect(await available(u)).toBe(6500);
  });
});

describe("ความปลอดภัยและข้อมูลส่วนตัว", () => {
  it("แตะข้อมูลของคนอื่นไม่ได้", () =>
    withTestUser((alice) =>
      withTestUser(async (bob) => {
        const { a, bills, trip } = await prototype(alice);
        const own = await setup(bob);
        const tx = await record(alice, { type: "EXPENSE", amount: B(10), accountId: a["เงินสด"], idempotencyKey: key() });
        await getTaxYear(alice, 2569);
        await getTaxYear(bob, 2569);
        await saveIncome(alice, 2569, { section: 2, payer: "ลูกค้า", gross: B(1000), withheld: 0 });
        const income = (await getTaxYear(alice, 2569)).incomes.at(-1)!;
        const before = JSON.stringify(await balances(alice));
        const attacks = [
          updateAccount(bob, a["เงินสด"], { name: "x" }),
          closeAccount(bob, a["เงินสด"]),
          setPrimaryAccount(bob, a["เงินสด"]),
          syncBalance(bob, a["เงินสด"], 0),
          record(bob, { type: "EXPENSE", amount: B(1), accountId: a["เงินสด"], idempotencyKey: key() }),
          record(bob, { type: "TRANSFER", amount: B(1), accountId: own["เงินสด"], toAccountId: a["เงินสด"], idempotencyKey: key() }),
          editTransaction(bob, tx, { amount: B(1) }),
          editTransaction(bob, tx, { accountId: own["เงินสด"] }),
          removeTransaction(bob, tx),
          restoreTransaction(bob, tx),
          createBill(bob, { name: "x", amount: B(1), frequency: "MONTHLY", dueDay: 1, accountId: a["เงินสด"] }, TODAY),
          payBill(bob, bills.claude, "2027-01-16", {}, TODAY),
          unpayBill(bob, bills.claude, "2027-01-16"),
          endBill(bob, bills.claude),
          editBill(bob, bills.claude, { name: "x", amount: B(1), dueDay: 1, accountId: a["เงินสด"] }),
          createPocket(bob, { name: "x", kind: "GOAL", accountId: a["เงินสด"], target: B(1), planPerCycle: 0 }),
          putIn(bob, trip, B(1), undefined, TODAY),
          takeOut(bob, trip, B(1), undefined, TODAY),
          closePocket(bob, trip),
          confirmSalary(bob, { accountId: a["เงินสด"], net: B(1), idempotencyKey: key() }, "2027-01-25"),
          removeIncome(bob, 2569, income.id),
          saveIncome(bob, 2569, { ...income, payer: "hack" }),
        ];
        for (const r of await Promise.allSettled(attacks)) expect(r).toMatchObject({ status: "rejected", reason: expect.any(NotFoundError) });
        expect(JSON.stringify(await balances(alice))).toBe(before);
        expect((await listTransactions(bob)).items).toHaveLength(0);
      }),
    ));
  run("CSV กันสูตร และลบบัญชีหมดทุกตาราง", async (u) => {
    const { a } = await prototype(u);
    await record(u, { type: "EXPENSE", amount: B(1234.5), accountId: a["เงินสด"], name: '=HYPERLINK("x")', idempotencyKey: key() });
    const csv = await exportCsv(u);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain(`"'=HYPERLINK(""x"")"`);
    expect(csv).toContain('"1234.50"');
    await getTaxYear(u, 2569);
    await deleteUser(u);
    const where = { userId: u };
    const left = await Promise.all([db.moneyAccount.count({ where }), db.transaction.count({ where }), db.bill.count({ where }), db.pocket.count({ where }), db.category.count({ where }), db.merchant.count({ where }), db.payCycle.count({ where }), db.salaryHistory.count({ where }), db.profile.count({ where }), db.taxYear.count({ where })]);
    expect(left.every((n) => n === 0)).toBe(true);
  });
});

describe("ภาษี", () => {
  run("ดึงจากประวัติเงินเดือน แล้วแก้เองได้", async (u) => {
    await setup(u);
    const p = { employer: null, sso: B(875), withholding: B(100), provident: 0 };
    await setSalary(u, { ...p, effectiveMonth: "2026-01-01", gross: B(30000) });
    await setSalary(u, { ...p, effectiveMonth: "2026-07-01", gross: B(40000) });
    expect((await listSalaries(u)).map((s) => s.gross)).toEqual([B(30000), B(40000), B(30000)]);
    const t = await getTaxYear(u, 2569);
    expect(t).toMatchObject({ incomes: [{ section: 1, gross: B(420000), withheld: B(1200) }], deductions: { social_security: B(10500) } });
    await saveIncome(u, 2569, { ...t.incomes[0], gross: B(400000) });
    await saveDeduction(u, 2569, "rmf", B(5000));
    expect(await getTaxYear(u, 2569)).toMatchObject({ incomes: [{ gross: B(400000) }], deductions: { rmf: B(5000) } });
    await expect(saveDeduction(u, 2569, "nope", 1)).rejects.toThrow(NotFoundError);
  });
});
