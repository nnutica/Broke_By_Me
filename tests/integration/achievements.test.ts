import { expect, it } from "vitest";
import { addDays } from "@/domain/cycle";
import { checkBadges, getShelf, listEarned, markSeen, setShelf, unseenBadges } from "@/server/achievements";
import { createBill, payBill } from "@/server/bills";
import { currentCycle } from "@/server/cycles";
import { db } from "@/server/db";
import { createPocket, putIn, takeOut } from "@/server/pockets";
import { record, removeTransaction } from "@/server/transactions";
import { B, key, setup, TODAY, withTestUser } from "./helpers";

const run = (name: string, fn: (u: string) => Promise<void>) => it(name, () => withTestUser(fn));
const has = async (u: string) => [...(await listEarned(u)).keys()].sort();
const one = [{ type: "BANK" as const, name: "หลัก", opening: B(10000) }, { type: "CARD" as const, name: "บัตร", opening: B(6000), statementDay: 5, dueDay: 25 }];

run("เพิ่งสมัครยังไม่ได้อะไร จดครั้งแรกได้หนึ่งอัน เช็กซ้ำพร้อมกันไม่ซ้ำ และไม่ถูกยึดคืน", async (u) => {
  const a = await setup(u, one);
  await checkBadges(u, TODAY);
  expect(await has(u)).toEqual([]);
  const id = await record(u, { type: "EXPENSE", amount: B(50), accountId: a["หลัก"], name: "ข้าว", categoryKey: "food", occurredOn: TODAY, idempotencyKey: key() });
  await Promise.all([checkBadges(u, TODAY), checkBadges(u, TODAY), checkBadges(u, TODAY)]);
  expect(await has(u)).toContain("first-step");
  expect(await unseenBadges(u)).toContain("first-step");
  await markSeen(u, ["first-step"]);
  expect(await unseenBadges(u)).not.toContain("first-step");
  await removeTransaction(u, id);
  await checkBadges(u, TODAY);
  expect(await has(u)).toContain("first-step");
});

run("เงินหมดถูกจำไว้กับรอบ ถ้าแก้ในวันเดียวกันถือว่าไม่เคยหมด", async (u) => {
  const a = await setup(u, one.slice(0, 1));
  const broke = async () => (await db.payCycle.findFirstOrThrow({ where: { userId: u } })).brokeOn?.toISOString().slice(0, 10) ?? null;
  const id = await record(u, { type: "EXPENSE", amount: B(10000), accountId: a["หลัก"], name: "ทีวี", occurredOn: TODAY, idempotencyKey: key() });
  await checkBadges(u, TODAY);
  expect(await broke()).toBe(TODAY);
  expect(await has(u)).toContain("exact-zero");
  await removeTransaction(u, id);
  await checkBadges(u, TODAY);
  expect(await broke()).toBeNull();
  await record(u, { type: "EXPENSE", amount: B(10001), accountId: a["หลัก"], name: "ทีวี", occurredOn: TODAY, idempotencyKey: key() });
  await checkBadges(u, TODAY);
  await record(u, { type: "INCOME", amount: B(9000), accountId: a["หลัก"], occurredOn: TODAY, idempotencyKey: key() });
  await checkBadges(u, addDays(TODAY, 1));
  expect(await broke()).toBe(TODAY);
});

run("ปลดหนี้บัตร จ่ายบิลก่อนกำหนด และกระเป๋า อ่านจากข้อมูลจริง", async (u) => {
  const a = await setup(u, one);
  const { startDate, nextPayDate } = await currentCycle(u);
  expect([startDate, nextPayDate]).toEqual(["2026-12-25", "2027-01-25"]);
  await record(u, { type: "TRANSFER", amount: B(6000), accountId: a["หลัก"], toAccountId: a["บัตร"], occurredOn: TODAY, idempotencyKey: key() });
  for (const dueDay of [18, 20, 22]) await payBill(u, await createBill(u, { name: "บิล", amount: B(100), frequency: "MONTHLY", dueDay }, TODAY), `2027-01-${dueDay}`, {}, TODAY);
  const p = await createPocket(u, { name: "INK WARUNTORN", kind: "GOAL", accountId: a["หลัก"], target: B(5000), planPerCycle: 0 });
  await putIn(u, p, B(500), undefined, TODAY);
  await takeOut(u, p, B(100), undefined, TODAY);
  await checkBadges(u, TODAY);
  const got = await has(u);
  for (const b of ["freedom", "good-payer", "self-loan", "ink-waruntorn"]) expect(got).toContain(b);
  for (const b of ["rich-1", "subscriber", "swipe-first", "survivor"]) expect(got).not.toContain(b);
});

it("ของใครของมัน", () => withTestUser(async (a) => withTestUser(async (b) => {
  const x = await setup(a, one);
  await setup(b, one);
  await record(a, { type: "EXPENSE", amount: B(50), accountId: x["หลัก"], name: "ข้าว", occurredOn: TODAY, idempotencyKey: key() });
  await Promise.all([checkBadges(a, TODAY), checkBadges(b, TODAY)]);
  await markSeen(b, ["first-step"]);
  expect(await unseenBadges(a)).toContain("first-step");
  expect(await has(b)).toEqual([]);
})));

it("โชว์ได้เฉพาะของตัวเองที่ได้แล้ว ไม่เกิน 4 อัน ผิดแล้วของเดิมยังอยู่", () => withTestUser(async (a) => withTestUser(async (b) => {
  const have = ["first-step", "3am", "caffeine", "freedom", "survivor"];
  await db.earnedBadge.createMany({ data: have.map((badge) => ({ userId: a, badge })) });
  await setShelf(a, ["caffeine", "3am", "caffeine"]);
  expect((await getShelf(a)).shelf).toEqual(["caffeine", "3am"]);
  await expect(setShelf(a, have)).rejects.toThrow("ไม่เกิน 4");
  await expect(setShelf(a, ["first-step", "rich-1"])).rejects.toThrow("ที่ได้แล้ว");
  await expect(setShelf(b, ["first-step"])).rejects.toThrow("ที่ได้แล้ว");
  expect((await getShelf(a)).shelf).toEqual(["caffeine", "3am"]);
  await setShelf(a, []);
  expect(await getShelf(a)).toMatchObject({ shelf: [], earned: expect.arrayContaining(have) });
})));
