import { daysUntil, type LocalDate } from "./cycle";
import type { Satang } from "./money";

export type AccountType = "BANK" | "CASH" | "CARD";

export interface SpendableInput {
  today: LocalDate;
  nextPayDate: LocalDate;
  /** บัตรที่ค้างจ่ายมียอดติดลบ */
  accounts: { type: AccountType; isSpendable: boolean; balance: Satang }[];
  /** reserved คือเงินในกระเป๋าที่กันไว้ให้บิลนี้แล้ว และถูกหักใน pockets อยู่แล้ว */
  unpaidBills: { amount: Satang; dueDate: LocalDate; reserved: Satang }[];
  pockets: { held: Satang; planRemaining: Satang; accountIsSpendable: boolean }[];
}

export interface Spendable {
  cash: Satang;
  cardDebt: Satang;
  billsDue: Satang;
  planned: Satang;
  held: Satang;
  available: Satang;
  daysLeft: number;
  perDay: Satang;
  status: "ok" | "broke" | "awaiting-salary";
}

const sum = <T>(xs: T[], f: (x: T) => number) => xs.reduce((s, x) => s + f(x), 0);

export function computeSpendable(i: SpendableInput): Spendable {
  const cash = sum(i.accounts, (a) => (a.type !== "CARD" && a.isSpendable ? a.balance : 0));
  const cardDebt = sum(i.accounts, (a) => (a.type === "CARD" ? -a.balance : 0)) || 0;
  const billsDue = sum(i.unpaidBills, (b) => (b.dueDate < i.nextPayDate ? Math.max(0, b.amount - b.reserved) : 0));
  const planned = sum(i.pockets, (p) => p.planRemaining);
  const held = sum(i.pockets, (p) => (p.accountIsSpendable ? p.held : 0));
  const available = cash - cardDebt - billsDue - planned - held;
  const daysLeft = Math.max(0, daysUntil(i.today, i.nextPayDate));
  const perDay = daysLeft > 0 && available > 0 ? Math.floor(available / daysLeft / 100) * 100 : 0;
  const status = daysLeft === 0 ? "awaiting-salary" : available <= 0 ? "broke" : "ok";
  return { cash, cardDebt, billsDue, planned, held, available, daysLeft, perDay, status };
}
