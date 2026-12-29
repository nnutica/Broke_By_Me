import { describe, expect, it } from "vitest";
import { addDays, cycleEnd, daysUntil, lastPayDate, nextPayDate, todayBangkok } from "./cycle";
import { dueDates } from "./due";
import { balanceHistory, forecast } from "./forecast";
import { moneyLevel, percentLeft } from "./level";
import { formatBaht, parseBaht, parseBahtOrZero } from "./money";
import { looksLikeAccountNumber, merchantKey } from "./names";
import { suggestedPlan } from "./pocket";
import { computeSpendable, type SpendableInput } from "./spendable";
import { tintFor } from "./tint";

describe("money", () => {
  it("อ่านยอดเงินที่คนพิมพ์จริง", () => {
    expect(parseBaht("65")).toBe(6500);
    expect(parseBaht("1,234.50")).toBe(123450);
    expect(parseBaht("๖๕")).toBe(6500);
    expect(parseBaht(" 0.1 ")).toBe(10);
    expect(parseBaht(".5")).toBe(50);
  });
  it.each(["", ".", "0", "-5", "abc", "1.234", "1e5", "99999999999999"])("ไม่รับ %j", (bad) => expect(parseBaht(bad)).toBeNull());
  it("ช่องว่างเป็น 0 ได้เมื่ออนุญาต", () => {
    expect(parseBahtOrZero("")).toBe(0);
    expect(parseBahtOrZero("0")).toBe(0);
    expect(parseBahtOrZero("x")).toBeNull();
  });
  it("แสดงผล", () => {
    expect(formatBaht(700000)).toBe("7,000");
    expect(formatBaht(-34050)).toBe("−340.50");
    expect(formatBaht(-0)).toBe("0");
  });
});

describe("cycle", () => {
  it("ตี 1 เวลาไทยเป็นวันใหม่แล้ว", () => expect(todayBangkok(new Date("2027-01-14T18:00:00Z"))).toBe("2027-01-15"));
  it("หาวันเงินออก", () => {
    expect(nextPayDate("2027-01-15", 25)).toBe("2027-01-25");
    expect(nextPayDate("2027-01-25", 25)).toBe("2027-02-25");
    expect(nextPayDate("2027-02-01", 31)).toBe("2027-02-28");
    expect(nextPayDate("2027-02-28", 31)).toBe("2027-03-31");
    expect(nextPayDate("2026-12-31", 25)).toBe("2027-01-25");
    expect(lastPayDate("2027-01-15", 25)).toBe("2026-12-25");
    expect(lastPayDate("2027-01-25", 25)).toBe("2027-01-25");
    expect(lastPayDate("2027-03-01", 31)).toBe("2027-02-28");
    expect(daysUntil("2027-01-15", "2027-01-25")).toBe(10);
    expect(cycleEnd("2027-01-23", 25)).toBe("2027-02-25");
    expect(cycleEnd("2027-01-28", 25)).toBe("2027-02-25");
    expect(addDays("2027-02-28", 1)).toBe("2027-03-01");
  });
});

const base: SpendableInput = {
  today: "2027-01-15",
  nextPayDate: "2027-01-25",
  accounts: [
    { type: "BANK", isSpendable: true, balance: 2200000 },
    { type: "BANK", isSpendable: true, balance: 400000 },
    { type: "CASH", isSpendable: true, balance: 50000 },
    { type: "BANK", isSpendable: false, balance: 1500000 },
    { type: "CARD", isSpendable: true, balance: -220000 },
    { type: "CARD", isSpendable: true, balance: -80000 },
  ],
  unpaidBills: [75000, 25000, 50000, 350000].map((amount, k) => ({ amount, dueDate: `2027-01-${16 + k * 2}`, reserved: 0 })),
  pockets: [
    { held: 600000, planRemaining: 200000, accountIsSpendable: true },
    { held: 250000, planRemaining: 0, accountIsSpendable: true },
    { held: 100000, planRemaining: 0, accountIsSpendable: true },
  ],
};

describe("spendable", () => {
  it("ตรงกับ prototype", () =>
    expect(computeSpendable(base)).toEqual({ cash: 2650000, cardDebt: 300000, billsDue: 500000, planned: 200000, held: 950000, available: 700000, daysLeft: 10, perDay: 70000, status: "ok" }));
  it("จ่ายบิลด้วยบัตรแล้วยอดไม่ลดซ้ำ", () => {
    const accounts = base.accounts.map((a, i) => (i === 4 ? { ...a, balance: a.balance - 75000 } : a));
    expect(computeSpendable({ ...base, accounts, unpaidBills: base.unpaidBills.slice(1) }).available).toBe(700000);
  });
  it("เปิดนับบัญชีออม", () => expect(computeSpendable({ ...base, accounts: base.accounts.map((a) => ({ ...a, isSpendable: true })) }).available).toBe(2200000));
  it("กระเป๋าในบัญชีที่ไม่นับ ไม่ถูกหักซ้ำ", () =>
    expect(computeSpendable({ ...base, pockets: base.pockets.map((p, i) => (i ? p : { ...p, accountIsSpendable: false })) }).available).toBe(1300000));
  it("บิลที่กันเงินไว้แล้ว หักเฉพาะส่วนที่ขาด", () =>
    expect(computeSpendable({ ...base, unpaidBills: [{ amount: 1200000, dueDate: "2027-01-20", reserved: 1100000 }] }).billsDue).toBe(100000));
  it("นับบิลที่เลยกำหนด แต่ไม่นับที่ครบกำหนดวันเงินออก", () =>
    expect(computeSpendable({ ...base, unpaidBills: [{ amount: 100, dueDate: "2027-01-25", reserved: 0 }, { amount: 700, dueDate: "2027-01-02", reserved: 0 }] }).billsDue).toBe(700));
  it("ติดลบแสดงตามจริง", () => {
    const r = computeSpendable({ ...base, accounts: [...base.accounts, { type: "CARD", isSpendable: true, balance: -734000 }] });
    expect(r).toMatchObject({ available: -34000, perDay: 0, status: "broke" });
  });
  it("ถึงวันเงินออกแล้วไม่หารด้วยศูนย์", () => {
    for (const today of ["2027-01-25", "2027-01-28"]) {
      const r = computeSpendable({ ...base, today });
      expect(r).toMatchObject({ status: "awaiting-salary", perDay: 0, daysLeft: 0 });
      expect(Object.values(r).filter((v) => typeof v === "number").every(Number.isFinite)).toBe(true);
    }
  });
});

describe("forecast", () => {
  it("ทายยอดตอนเงินออก", () => {
    expect(forecast({ available: 700000, last7Days: Array(7).fill(45000), daysLeft: 10 })).toEqual({ enough: true, avgPerDay: 45000, endBalance: 250000, runsOutInDays: null });
    expect(forecast({ available: 100000, last7Days: Array(7).fill(45000), daysLeft: 10 })).toMatchObject({ runsOutInDays: 2 });
    expect(forecast({ available: 700000, last7Days: [0, 0, 0, 0, 0, 5000, 5000], daysLeft: 10 })).toEqual({ enough: false });
  });
  it("ยอดย้อนหลัง", () => expect(balanceHistory(700000, [10000, 20000, 5000])).toEqual([725000, 705000, 700000]));
});

describe("due", () => {
  it("รายเดือนวันที่ 31 ในเดือนสั้น", () => expect(dueDates({ frequency: "MONTHLY", dueDay: 31, startsOn: "2027-01-01" }, "2027-01-25", "2027-03-25")).toEqual(["2027-01-31", "2027-02-28"]));
  it("ไม่คืนวันก่อนเริ่มบิล และไม่รวมวันสุดท้าย", () => expect(dueDates({ frequency: "MONTHLY", dueDay: 25, startsOn: "2027-01-26" }, "2027-01-01", "2027-03-25")).toEqual(["2027-02-25"]));
  it("ผ่อนเป็นงวด นับจากงวดแรกแม้ถามแค่ช่วงท้าย", () => {
    const plan = { frequency: "MONTHLY" as const, dueDay: 31, startsOn: "2027-01-10", count: 3 };
    expect(dueDates(plan, "2027-01-10", "2028-01-01")).toEqual(["2027-01-31", "2027-02-28", "2027-03-31"]);
    expect(dueDates(plan, "2027-03-01", "2028-01-01")).toEqual(["2027-03-31"]);
    expect(dueDates(plan, "2027-04-01", "2028-01-01")).toEqual([]);
  });
  it("รายปี", () => expect(dueDates({ frequency: "YEARLY", dueDay: 5, dueMonth: 3, startsOn: "2026-01-01" }, "2026-01-01", "2028-01-01")).toEqual(["2026-03-05", "2027-03-05"]));
});

describe("ระดับเงิน", () => {
  it("ตามส่วนที่เหลือของรอบ", () => {
    expect([[100, 0], [51, 49], [50, 50], [21, 79], [20, 80], [1, 9999], [0, 100], [-5, 100]].map(([a, s]) => moneyLevel(a, s, false))).toEqual(["ok", "ok", "low", "low", "critical", "critical", "broke", "broke"]);
    expect([percentLeft(1, 9999), percentLeft(-5, 0), percentLeft(500, -20)]).toEqual([1, 0, 100]);
  });
  it("ใช้เร็วจนจะหมดก่อนเงินออก เตือนก่อน", () => expect(moneyLevel(90, 10, true)).toBe("low"));
});

describe("อื่นๆ", () => {
  it("จับเลขบัญชีในชื่อ", () => {
    expect(looksLikeAccountNumber("123-4-56789-0")).toBe(true);
    expect(looksLikeAccountNumber("กสิกร 1234567")).toBe(true);
    expect(looksLikeAccountNumber("บัตร 2")).toBe(false);
    expect(looksLikeAccountNumber("ออม 2570")).toBe(false);
  });
  it("ชื่อร้านแบบเดียวกัน", () => expect(merchantKey("  Claude   Code ")).toBe("claude code"));
  it("แผนเก็บเงิน", () => expect(suggestedPlan(1000000, 100000, 7)).toBe(128600));
  it("ความเข้มกระจก", () => expect([0, 0.5, 1].map(tintFor)).toEqual([30, 65, 86]));
});
