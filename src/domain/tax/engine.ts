// โครงการคำนวณดัดแปลงจาก lodyhon (MIT, Kontawat Wisetpaitoon) ดู LICENSE-lodyhon
// ที่ต่าง: ใช้สตางค์จำนวนเต็ม รองรับเงินได้ 40(1)-(8) ผู้จ่ายหลายราย วิธี 0.5% และภาษีหัก ณ ที่จ่าย
import type { Satang } from "../money";
import type { Income, Section, TaxInput, TaxResult, TaxRules } from "./types";

const pct = (n: Satang, p: number) => Math.floor((n * p) / 100);
const sum = <T>(xs: T[], f: (x: T) => number) => xs.reduce((s, x) => s + f(x), 0);

function lumpExpense(i: Income, rules: TaxRules): Satang {
  const r = rules.expense[i.section];
  const option = r.options.find((o) => o.id === i.subtype) ?? r.options[0];
  return pct(i.gross, option.pct);
}

function totalExpense(incomes: Income[], rules: TaxRules): Satang {
  // รวมตามกลุ่มเพดานก่อน เพื่อให้ผู้จ่ายหลายรายและ 40(1)+40(2) ใช้เพดานครั้งเดียว
  const byCap = new Map<Section, Satang>();
  let actual = 0;
  for (const i of incomes) {
    const r = rules.expense[i.section];
    if (r.actualAllowed && i.actualExpense != null) actual += Math.min(i.gross, i.actualExpense);
    else {
      const key = r.sharedWith ?? i.section;
      byCap.set(key, (byCap.get(key) ?? 0) + lumpExpense(i, rules));
    }
  }
  return actual + sum([...byCap], ([s, v]) => Math.min(v, rules.expense[s].max ?? Infinity));
}

export function computeTax(input: TaxInput, rules: TaxRules): TaxResult {
  const gross = sum(input.incomes, (i) => i.gross);
  const withheld = sum(input.incomes, (i) => i.withheld);
  const expense = totalExpense(input.incomes, rules);
  const room = new Map(rules.groups.map((g) => [g.id, g.max]));
  const deductions: TaxResult["deductions"] = [];
  let total = rules.personal;

  for (const d of rules.deductions.filter((d) => !d.donation)) {
    const asked = input.deductions[d.id] ?? 0;
    let used = Math.min(asked, d.max ?? Infinity, d.pctOfIncome === undefined ? Infinity : pct(gross, d.pctOfIncome));
    if (d.group) {
      used = Math.min(used, room.get(d.group) ?? 0);
      room.set(d.group, (room.get(d.group) ?? 0) - used);
    }
    total += used;
    deductions.push({ id: d.id, label: d.label, asked, used });
  }

  let donationRoom = pct(Math.max(0, gross - expense - total), rules.donationPct);
  for (const d of rules.deductions.filter((d) => d.donation)) {
    const asked = input.deductions[d.id] ?? 0;
    const used = Math.min(asked * d.donation!, donationRoom);
    donationRoom -= used;
    total += used;
    deductions.push({ id: d.id, label: d.label, asked, used });
  }

  const net = Math.max(0, gross - expense - total);
  let low = 0;
  let raw = 0;
  const brackets = rules.brackets.map((b) => {
    const high = b.upTo ?? Infinity;
    const filled = Math.max(0, Math.min(net, high) - low);
    raw += filled * b.pct;
    const size = b.upTo === null ? null : b.upTo - low;
    low = high;
    return { pct: b.pct, filled, size };
  });
  const progressive = Math.round(raw / 100);

  const otherGross = sum(input.incomes, (i) => (i.section === 1 ? 0 : i.gross));
  const halfPercent = otherGross >= rules.halfPercent.minGross ? Math.round(otherGross / 200) : 0;
  const useHalf = halfPercent > rules.halfPercent.exemptUpTo && halfPercent > progressive;
  const tax = useHalf ? halfPercent : progressive;

  return { gross, expense, deductions, totalDeductions: total, net, progressive, halfPercent, method: useHalf ? "half-percent" : "progressive", tax, withheld, balance: tax - withheld, brackets };
}

/** ถ้าซื้อลดหย่อนตัวนี้เพิ่ม extra จะลดภาษีได้เท่าไหร่ */
export function whatIf(input: TaxInput, rules: TaxRules, ruleId: string, extra: Satang) {
  const before = computeTax(input, rules);
  const after = computeTax({ ...input, deductions: { ...input.deductions, [ruleId]: (input.deductions[ruleId] ?? 0) + extra } }, rules);
  const used = (r: TaxResult) => r.deductions.find((d) => d.id === ruleId)?.used ?? 0;
  return { paid: extra, usable: used(after) - used(before), taxSaved: before.tax - after.tax };
}
