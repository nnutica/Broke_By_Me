import { describe, expect, it } from "vitest";
import { BADGES, type BadgeId } from "@/lib/badges";
import { earnedBadges, type Entry, type Facts } from "./achievements";
import { addDays } from "./cycle";

const T = "2027-03-10";
const e = (day: string, baht = 100, o: Partial<Entry> = {}): Entry => ({ type: "EXPENSE", amount: baht * 100, day, loggedDay: day, loggedHour: 12, name: "ข้าว", category: "food", isBill: false, ...o });
const cycle = (start: string, end: string, o: Partial<Facts["cycles"][0]> = {}): Facts["cycles"][0] => ({ start, end, closed: false, brokeOn: null, salary: 30_000_00, bills: [], ...o });
const base = (o: Partial<Facts> = {}): Facts => ({ today: T, joinedOn: "2027-02-25", available: 5000_00, daysLeft: 15, cardDebt: 0, peakCardDebt: 0, cash: 10_000_00, monthlyBills: 0, cycles: [cycle("2027-02-25", "2027-03-25")], pockets: [], entries: [], ...o });
const days = (from: string, n: number, f: (d: string) => Entry = (d) => e(d)) => Array.from({ length: n }, (_, i) => f(addDays(from, i)));
const pocket = (target: number, moves: [number, boolean?][] = [], name = "เที่ยว") => ({ name, target: target * 100, moves: moves.map(([amount, paysBill = false]) => ({ amount: amount * 100, paysBill })) });
const three = (broke: (string | null)[], closed = false) => [["2026-12-25", "2027-01-25"], ["2027-01-25", "2027-02-25"], ["2027-02-25", "2027-03-25"]].map(([a, b], i) => cycle(a, b, { brokeOn: broke[i], closed }));

/** [Badge, ข้อมูลที่ต้องได้, ข้อมูลที่เฉียดแต่ต้องไม่ได้] */
const CASES: [BadgeId, Partial<Facts>, Partial<Facts>][] = [
  ["last-breath", { daysLeft: 1, available: 9_99, entries: [e(T)] }, { daysLeft: 1, available: 10_00, entries: [e(T)] }],
  ["last-breath", { daysLeft: 1, available: 0, entries: [e(T)] }, { daysLeft: 1, available: -1, entries: [e(T)] }],
  ["rich-1", { pockets: [pocket(5000, [[5000]])] }, { pockets: [pocket(5000, [[4999]]), pocket(4000, [[9000]])] }],
  ["rich-2", { pockets: [pocket(10000, [[4000], [6000]])] }, { pockets: [pocket(5000, [[10000]])] }],
  ["rich-3", { pockets: [pocket(50000, [[50000]])] }, { pockets: [pocket(49000, [[50000]])] }],
  ["same-food", { entries: days("2027-03-01", 7, (d) => e(d, 60, { name: "ข้าวมันไก่ " })) }, { entries: days("2027-03-01", 7, (d) => e(d, 60, { name: d === "2027-03-04" ? "ก๋วยเตี๋ยว" : "ข้าวมันไก่" })) }],
  ["first-step", { entries: [e(T)] }, { entries: [e(T, 100, { type: "INCOME" })] }],
  ["one-day-rich", { entries: [e("2027-02-25", 8000), e("2027-02-25", 7001)] }, { entries: [e("2027-02-25", 15000), e("2027-02-26", 5000)] }],
  ["half-way", { cycles: [cycle("2027-02-25", "2027-03-25", { brokeOn: "2027-03-10" })] }, { cycles: [cycle("2027-02-25", "2027-03-25", { brokeOn: "2027-03-11" })] }],
  ["broke-again", { cycles: three(["2027-01-20", "2027-02-20", "2027-03-05"]) }, { cycles: three(["2027-01-20", null, "2027-03-05"]) }],
  ["swipe-first", { cardDebt: 101_00, cash: 100_00, entries: [e(T)] }, { cardDebt: 100_00, cash: 100_00, entries: [e(T)] }],
  ["self-loan", { pockets: [pocket(5000, [[1000], [-200]])] }, { pockets: [pocket(5000, [[5000], [-200]]), pocket(5000, [[1000], [-200, true]])] }],
  ["mama-michelin", { entries: days("2027-03-01", 5, (d) => e(d, 49)) }, { entries: [...days("2027-03-01", 5, (d) => e(d, 49)), e("2027-03-03", 200)] }],
  ["gone-in-7-days", { entries: [e("2027-03-03", 24001)] }, { entries: [e("2027-03-03", 20000), e("2027-03-04", 9000)] }],
  ["exact-zero", { available: 0, entries: [e(T)] }, { available: 0 }],
  ["no-income", { joinedOn: "2027-02-08", entries: [e(T)] }, { joinedOn: "2027-02-08", entries: [e(T), e("2027-02-25", 1, { type: "INCOME" })] }],
  ["3am", { entries: [e(T, 100, { loggedHour: 4 })] }, { entries: [e(T, 100, { loggedHour: 5 }), e(T, 100, { loggedHour: 1 })] }],
  ["trigger-happy", { entries: Array.from({ length: 10 }, () => e("2027-03-01", 10, { loggedDay: T })) }, { entries: Array.from({ length: 9 }, () => e(T)) }],
  ["caffeine", { entries: Array.from({ length: 20 }, (_, i) => e(T, 50, { name: ["ชาเย็น", "Cafe Amazon", "กาแฟดำ", "มอคค่า"][i % 4] })) }, { entries: Array.from({ length: 20 }, (_, i) => e(T, 50, { name: ["ชาบู", "ราชาบะหมี่", "ข้าวหน้าชาชู"][i % 3] })) }],
  ["subscriber", { monthlyBills: 5 }, { monthlyBills: 4 }],
  ["double-day", { entries: [e("2027-02-02", 900), e("2027-02-10", 500), e("2027-02-05", 5000, { isBill: true })] }, { entries: [e("2027-03-03", 900), e("2027-03-05", 500), e("2027-02-02", 900)] }],
  ["delivery-king", { entries: Array.from({ length: 15 }, (_, i) => e(T, 120, { name: ["GrabFood", "LINE MAN", "ไลน์แมน"][i % 3] })) }, { entries: Array.from({ length: 15 }, () => e(T, 120, { name: "Grab", category: "move" })) }],
  ["procrastinator", { entries: [e("2027-03-01"), ...days("2027-03-02", 5, (d) => e(d, 10, { loggedDay: "2027-03-09" }))] }, { entries: [e("2027-03-02"), ...days("2027-03-02", 5, (d) => e(d, 10, { loggedDay: "2027-03-09" }))] }],
  ["sugar-broke", { entries: [e(T, 1500, { name: "เลี้ยงข้าวเพื่อน" }), e(T, 501, { name: "ของขวัญแม่" })] }, { entries: [e(T, 3000, { name: "อาหารสัตว์เลี้ยง" })] }],
  ["accountant", { entries: days("2027-02-01", 30) }, { entries: days("2027-02-01", 29) }],
  ["good-payer", { cycles: [cycle("2027-02-25", "2027-03-25", { bills: ["01", "05", "09"].map((d) => ({ due: `2027-03-${d}`, paidOn: "2027-02-28" })) })] }, { cycles: [cycle("2027-02-25", "2027-03-25", { bills: ["01", "05", "09"].map((d) => ({ due: `2027-03-${d}`, paidOn: "2027-03-01" })) })] }],
  ["freedom", { peakCardDebt: 5000_00 }, { peakCardDebt: 5000_00, cardDebt: 1 }],
  ["survivor", { cycles: [...three([null, null, null], true), cycle("2027-03-25", "2027-04-25")], entries: ["2027-01-01", "2027-02-01", "2027-03-01"].map((d) => e(d)) }, { cycles: three([null, null, null], true), entries: [e("2027-01-01"), e("2027-03-01")] }],
  ["no-spend-day", { entries: [e("2027-03-01"), e("2027-03-03")] }, { joinedOn: "2027-03-01", entries: [e("2027-02-20"), e("2027-03-01"), e("2027-03-02"), e(T)] }],
  ["monk-mode", { entries: [e("2027-03-01"), e("2027-03-05")] }, { joinedOn: "2027-03-01", entries: [e("2027-03-01"), e("2027-03-04"), e(T)] }],
  ["ink-waruntorn", { pockets: [pocket(5000, [], "บัตรคอน ink waruntorn")] }, { pockets: [pocket(4999, [], "Ink Waruntorn")] }],
  ["mabelz-pixxie", { pockets: [pocket(4000, [], "Pixxie concert")] }, { pockets: [pocket(4000, [], "เที่ยว")] }],
  ["mabelz-pixxie", { pockets: [pocket(4000, [], "ไปหามาเบล")] }, { pockets: [pocket(3999, [], "มาเบล")] }],
  ["mabelz-pixxie", { pockets: [pocket(4000, [], "Mabel")] }, { pockets: [pocket(3999, [], "mabel")] }],
];

describe("achievements", () => {
  it.each(CASES)("%s", (id, yes, no) => {
    expect(earnedBadges(base(yes))).toContain(id);
    expect(earnedBadges(base(no))).not.toContain(id);
  });
  it("ทุก Badge มี test และคนที่ยังไม่ได้ทำอะไรไม่ได้อะไรเลย", () => {
    expect(new Set(CASES.map((c) => c[0]))).toEqual(new Set(BADGES.map((b) => b.id)));
    expect(earnedBadges(base())).toEqual([]);
    expect(earnedBadges(base({ available: 0, cardDebt: 1, cash: 0, daysLeft: 1 }))).toEqual([]);
  });
});
