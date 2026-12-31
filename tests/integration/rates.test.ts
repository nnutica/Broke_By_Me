import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, expect, test } from "vitest";
import { billsUntil, createBill, editBill, listBills, payBill } from "@/server/bills";
import { db } from "@/server/db";
import { todayBangkok } from "@/domain/cycle";
import { listPockets } from "@/server/pockets";
import { listRates, refreshRates } from "@/server/rates";
import { fakeRates } from "../fake-rates";
import { B, setup, TODAY, withTestUser } from "./helpers";

const { state, server } = fakeRates();
const HOUR = 3600_000;
const start = Date.now();
beforeAll(async () => {
  await new Promise<void>((r) => server.listen(0, r));
  process.env.RATES_URL = `http://localhost:${(server.address() as AddressInfo).port}`;
  await db.exchangeRate.deleteMany();
});
afterAll(async () => { await db.exchangeRate.deleteMany(); server.close(); });

test("บิลต่างประเทศคิดบาทให้ ปรับตามเรท และไม่แตะยอดที่กำหนดเองหรือจ่ายแล้ว", () => withTestUser(async (u) => {
  const { bank } = await setup(u, [{ type: "BANK", name: "bank", opening: B(20000) }]);
  const bill = (name: string, amount?: number, currency = "USD") => createBill(u, { name, amount, frequency: "MONTHLY", dueDay: 20, original: { amount: "20", currency } }, TODAY);
  await expect(bill("ก่อนมีเรท")).rejects.toThrow("ยังไม่มีเรท USD");
  state.down = true;
  await refreshRates(start);
  expect(await listRates()).toEqual([]);
  state.down = false;
  await refreshRates(start + 60_000); // เพิ่งลองไป ยังไม่ยิงซ้ำ
  expect(state.calls).toBe(1);
  await refreshRates(start + HOUR);
  expect((await listRates()).map((r) => r.currency).sort()).toEqual(["EUR", "JPY", "USD"]);

  const auto = await bill("Claude");
  await bill("กำหนดเอง", B(700));
  const euro = await bill("ยูโร", undefined, "EUR");
  await expect(bill("ไม่รู้จัก", undefined, "XYZ")).rejects.toThrow("ยังไม่มีเรท XYZ");
  await expect(createBill(u, { name: "x", frequency: "MONTHLY", dueDay: 1 }, TODAY)).rejects.toThrow("ใส่ยอดเงินก่อน");
  const amounts = async () => Object.fromEntries((await listBills(u)).map((b) => [b.name, [b.amount, b.autoRate]]));
  expect(await amounts()).toEqual({ Claude: [B(690), true], กำหนดเอง: [B(700), false], ยูโร: [B(750), true] });

  await payBill(u, auto, "2027-01-20", { amount: B(712) }, TODAY);
  state.thb = 36;
  await refreshRates(start + 1.5 * HOUR); // ถามไปไม่ถึงชั่วโมง
  expect((await amounts()).Claude[0]).toBe(B(690));
  const tomorrow = start + 24 * HOUR;
  state.date = todayBangkok(new Date(tomorrow));
  await refreshRates(tomorrow); // เรทในเครื่องเป็นของวันก่อน ดึงใหม่ได้เลย
  expect((await amounts()).Claude[0]).toBe(B(720));
  const calls = state.calls;
  await refreshRates(Date.parse(`${state.date}T23:59:00+07:00`)); // มีเรทของวันนี้แล้ว ไม่ดึงซ้ำทั้งวัน
  expect(state.calls).toBe(calls);
  expect((await amounts())["กำหนดเอง"][0]).toBe(B(700));
  expect((await billsUntil(u, "2027-02-25", "2026-12-25")).filter((b) => b.name === "Claude").map((b) => [b.paid, b.amount])).toEqual([[true, B(712)], [false, B(720)]]);

  await editBill(u, euro, { name: "ยูโร", amount: B(500), dueDay: 20, accountId: bank }, TODAY);
  expect((await amounts())["ยูโร"]).toEqual([B(500), false]);
  state.down = true;
  await refreshRates(start + 60 * HOUR); // เว็บล่ม เรทเดิมยังอยู่
  expect((await listRates()).find((r) => r.currency === "USD")!.thb).toBe(36);
  state.down = false;

  await createBill(u, { name: "โดเมน", frequency: "YEARLY", dueDay: 1, dueMonth: 6, original: { amount: "100", currency: "USD" }, reserveInAccountId: bank }, TODAY);
  expect((await listPockets(u, "2026-12-25"))[0]).toMatchObject({ target: B(3600), planPerCycle: B(300) });
}));
