import { addDays, daysUntil, todayBangkok, type LocalDate } from "@/domain/cycle";
import { balanceHistory, forecast } from "@/domain/forecast";
import { moneyLevel } from "@/domain/level";
import { computeSpendable } from "@/domain/spendable";
import { listAccounts } from "./accounts";
import { billsUntil } from "./bills";
import { fromDate, num, toDate } from "./convert";
import { currentCycle } from "./cycles";
import { db } from "./db";
import { listPockets } from "./pockets";
import { frequentItems, listTransactions } from "./transactions";

export async function getDashboard(userId: string, today: LocalDate = todayBangkok()) {
  const cycle = await currentCycle(userId);
  const since = [cycle.startDate, addDays(today, -7)].sort()[0];
  const [accounts, bills, pockets, latest, frequent, rows] = await Promise.all([
    listAccounts(userId),
    billsUntil(userId, cycle.nextPayDate, cycle.startDate),
    listPockets(userId, cycle.startDate),
    listTransactions(userId, { take: 6 }),
    frequentItems(userId),
    db.transaction.findMany({
      where: { userId, deletedAt: null, type: { in: ["EXPENSE", "REFUND"] }, occurredOn: { gte: toDate(since), lte: toDate(today) } },
      select: { type: true, amountSatang: true, occurredOn: true, category: { select: { key: true, name: true, color: true } }, billPayment: { select: { id: true } } },
    }),
  ]);
  const spendable = computeSpendable({ today, nextPayDate: cycle.nextPayDate, accounts, unpaidBills: bills.filter((b) => !b.paid), pockets });

  const byDay = new Map<LocalDate, number>();
  const byCategory = new Map<string, { key: string; name: string; color: string; amount: number }>();
  for (const r of rows) {
    const day = fromDate(r.occurredOn);
    const amount = num(r.amountSatang) * (r.type === "REFUND" ? -1 : 1);
    if (!r.billPayment) byDay.set(day, (byDay.get(day) ?? 0) + amount);
    if (r.category && day >= cycle.startDate) {
      const c = byCategory.get(r.category.key) ?? { ...r.category, amount: 0 };
      c.amount += amount;
      byCategory.set(c.key, c);
    }
  }
  const spend = (d: LocalDate) => byDay.get(d) ?? 0;
  const elapsed = Math.max(0, daysUntil(cycle.startDate, today));
  const spendByDay = Array.from({ length: elapsed + 1 }, (_, i) => spend(addDays(cycle.startDate, i)));
  const last7Days = Array.from({ length: 7 }, (_, i) => Math.max(0, spend(addDays(today, i - 7))));
  const spent = Math.max(0, spendByDay.reduce((a, b) => a + b, 0));
  const ahead = forecast({ available: spendable.available, last7Days, daysLeft: spendable.daysLeft });

  return {
    today,
    cycle,
    accounts,
    bills,
    spendable,
    spent,
    level: moneyLevel(spendable.available, spent, ahead.enough && ahead.runsOutInDays !== null),
    frequent,
    latest: latest.items,
    spendByDay,
    history: balanceHistory(spendable.available, spendByDay),
    forecast: ahead,
    byCategory: [...byCategory.values()].filter((c) => c.amount > 0).sort((a, b) => b.amount - a.amount),
  };
}

export type Dashboard = Awaited<ReturnType<typeof getDashboard>>;
