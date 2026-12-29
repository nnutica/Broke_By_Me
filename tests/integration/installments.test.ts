import { expect, it } from "vitest";
import { closeAccount } from "@/server/accounts";
import { billsUntil, createBill, editBill, listBills, payBill, unpayBill } from "@/server/bills";
import { getDashboard } from "@/server/dashboard";
import { db } from "@/server/db";
import { NotFoundError } from "@/server/errors";
import { B, setup, TODAY, withTestUser } from "./helpers";

const run = (name: string, fn: (u: string) => Promise<void>) => it(name, () => withTestUser(fn));
const due = async (u: string, to = "2027-12-31") => (await billsUntil(u, to, "2027-01-01")).map((b) => [b.dueDate, b.paid, b.installment && `${b.installment.no}/${b.installment.of}`]);
const phone = { name: "มือถือ", amount: B(1000), frequency: "MONTHLY" as const, dueDay: 20, installments: 10, installmentsPaid: 7 };

run("ผ่อนต่อจากงวดที่จ่ายไปแล้ว ครบแล้วจบเอง และหักทีละงวด", async (u) => {
  const a = await setup(u);
  const before = (await getDashboard(u, TODAY)).spendable.available;
  const id = await createBill(u, { ...phone, accountId: a["บัตรหลัก"] }, TODAY);
  expect(await due(u)).toEqual([["2027-01-20", false, "8/10"], ["2027-02-20", false, "9/10"], ["2027-03-20", false, "10/10"]]);
  expect((await listBills(u))[0].plan).toEqual({ of: 10, before: 7, left: 3, last: "2027-03-20" });
  // รอบนี้กระทบแค่งวดเดียว ไม่ใช่หนี้ทั้งก้อน จ่ายแล้วยอดไม่ถูกหักซ้ำ
  expect((await getDashboard(u, TODAY)).spendable.available).toBe(before - B(1000));
  await payBill(u, id, "2027-01-20", {}, TODAY);
  expect((await getDashboard(u, TODAY)).spendable.available).toBe(before - B(1000));
  await payBill(u, id, "2027-02-20", {}, "2027-02-20");
  await payBill(u, id, "2027-03-20", {}, "2027-03-20");
  expect(await listBills(u)).toEqual([]);
  expect((await due(u)).map((d) => d[1])).toEqual([true, true, true]);
  await expect(payBill(u, id, "2027-04-20", {}, "2027-04-20")).rejects.toThrow(NotFoundError);
  await unpayBill(u, id, "2027-03-20");
  expect((await listBills(u))[0].plan?.left).toBe(1);
});

run("แก้จำนวนงวดและวันครบกำหนดได้ แต่น้อยกว่าที่จ่ายไปแล้วไม่ได้", async (u) => {
  await setup(u);
  const id = await createBill(u, phone, TODAY);
  await payBill(u, id, "2027-01-20", {}, TODAY);
  const e = { name: "มือถือ", amount: B(1000), dueDay: 25 };
  await editBill(u, id, { ...e, installments: 9, installmentsPaid: 7 }, TODAY);
  expect(await due(u)).toEqual([["2027-01-25", true, "8/9"], ["2027-02-25", false, "9/9"]]);
  await expect(editBill(u, id, { ...e, installments: 7, installmentsPaid: 7 }, TODAY)).rejects.toThrow("น้อยกว่างวดทั้งหมด");
  await expect(editBill(u, id, { ...e, installments: 8, installmentsPaid: 7 }, TODAY)).resolves.toBeUndefined();
  await expect(editBill(u, id, { ...e, installments: 5, installmentsPaid: 5 }, TODAY)).rejects.toThrow();
});

run("ตรวจข้อมูลที่ใส่ และบิลธรรมดาไม่กลายเป็นผ่อน", async (u) => {
  await setup(u);
  for (const bad of [{ installments: 0 }, { installments: 121 }, { installments: 3, installmentsPaid: 3 }, { frequency: "YEARLY" as const, dueMonth: 3 }])
    await expect(createBill(u, { ...phone, ...bad }, TODAY)).rejects.toThrow();
  const id = await createBill(u, { name: "เน็ต", amount: B(500), frequency: "MONTHLY", dueDay: 20 }, TODAY);
  await editBill(u, id, { name: "เน็ต", amount: B(500), dueDay: 20, installments: 3 }, TODAY);
  expect((await listBills(u))[0].plan).toBeNull();
});

run("ผ่อนครบแล้วปิดบัญชีที่ใช้จ่ายได้", async (u) => {
  const a = await setup(u);
  const id = await createBill(u, { ...phone, installmentsPaid: 9, accountId: a["เงินสด"] }, TODAY);
  await db.moneyAccount.update({ where: { id: a["เงินสด"] }, data: { openingSatang: BigInt(B(1000)) } });
  const blocked = closeAccount(u, a["เงินสด"]);
  await expect(blocked).rejects.toThrow();
  await payBill(u, id, "2027-01-20", {}, TODAY);
  await expect(closeAccount(u, a["เงินสด"])).resolves.toBeUndefined();
});
