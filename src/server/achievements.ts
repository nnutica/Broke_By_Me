import { earnedBadges, type Facts } from "@/domain/achievements";
import { todayBangkok, type LocalDate } from "@/domain/cycle";
import { dueDates, installmentCount } from "@/domain/due";
import { SHELF_MAX } from "@/lib/badges";
import { computeSpendable } from "@/domain/spendable";
import { listAccounts } from "./accounts";
import { billsUntil } from "./bills";
import { fromDate, num, toDate } from "./convert";
import { listSalaries } from "./cycles";
import { db } from "./db";
import { RuleError } from "./errors";
import { listPockets } from "./pockets";

const hour = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Bangkok", hour: "2-digit", hourCycle: "h23" });

async function gather(userId: string, today: LocalDate): Promise<Facts | null> {
  const [profile, cycles] = await Promise.all([
    db.profile.findUnique({ where: { userId }, select: { onboardedAt: true } }),
    db.payCycle.findMany({ where: { userId }, orderBy: { startDate: "desc" }, take: 4 }),
  ]);
  const open = cycles.find((c) => !c.closedAt);
  if (!profile || !open) return null;
  const start = fromDate(open.startDate), next = fromDate(open.nextPayDate);
  const oldest = fromDate(cycles[cycles.length - 1].startDate);

  const [accounts, due, pockets, rows, bills, pocketRows, salaries, cards] = await Promise.all([
    listAccounts(userId),
    billsUntil(userId, next, start),
    listPockets(userId, start),
    db.transaction.findMany({
      where: { userId, deletedAt: null, type: { not: "ADJUSTMENT" }, OR: [{ occurredOn: { gte: toDate(oldest) } }, { createdAt: { gte: toDate(oldest) } }] },
      select: { type: true, amountSatang: true, occurredOn: true, createdAt: true, name: true, category: { select: { key: true } }, billPayment: { select: { id: true } } },
    }),
    db.bill.findMany({ where: { userId, endedAt: null }, include: { payments: { where: { transaction: { deletedAt: null } }, select: { dueDate: true, transaction: { select: { occurredOn: true } } } } } }),
    db.pocket.findMany({ where: { userId, closedAt: null }, include: { movements: { where: { OR: [{ transactionId: null }, { transaction: { deletedAt: null } }] }, orderBy: { createdAt: "asc" }, include: { transaction: { select: { type: true } } } } } }),
    listSalaries(userId),
    db.moneyAccount.findMany({
      where: { userId, type: "CARD" },
      include: { outgoing: { where: { deletedAt: null }, select: { amountSatang: true, createdAt: true } }, incoming: { where: { deletedAt: null }, select: { amountSatang: true, createdAt: true } } },
    }),
  ]);

  const spendable = computeSpendable({ today, nextPayDate: next, accounts, unpaidBills: due.filter((b) => !b.paid), pockets });
  // เงินหมดตอนไหนรู้ได้เฉพาะตอนนั้น จึงต้องจำไว้ ถ้ากลับมามีเงินในวันเดียวกัน ถือว่าแค่พิมพ์ผิด
  const broke = spendable.status === "broke" && rows.some((t) => t.type === "EXPENSE" && fromDate(t.occurredOn) >= start);
  const before = open.brokeOn && fromDate(open.brokeOn);
  const brokeOn = broke ? (before ?? today) : before === today ? null : before;
  if (brokeOn !== before) await db.payCycle.update({ where: { id: open.id }, data: { brokeOn: brokeOn && toDate(brokeOn) } });

  let debt = -cards.reduce((s, c) => s + num(c.openingSatang), 0);
  let peakCardDebt = debt;
  const moves = cards.flatMap((c) => [...c.outgoing.map((t) => ({ at: t.createdAt, by: num(t.amountSatang) })), ...c.incoming.map((t) => ({ at: t.createdAt, by: -num(t.amountSatang) }))]);
  for (const m of moves.sort((a, b) => a.at.getTime() - b.at.getTime())) peakCardDebt = Math.max(peakCardDebt, (debt += m.by));

  return {
    today,
    joinedOn: profile.onboardedAt ? todayBangkok(profile.onboardedAt) : today,
    available: spendable.available,
    daysLeft: spendable.daysLeft,
    cardDebt: spendable.cardDebt,
    peakCardDebt,
    cash: accounts.reduce((s, a) => (a.type === "CARD" ? s : s + a.balance), 0),
    monthlyBills: bills.filter((b) => b.frequency === "MONTHLY" && (b.installments === null || b.installmentsPaid + b.payments.length < b.installments)).length,
    cycles: cycles.toReversed().map((c) => {
      const from = fromDate(c.startDate), end = fromDate(c.nextPayDate);
      const pay = salaries.findLast((s) => s.effectiveMonth <= from) ?? salaries[0];
      return {
        start: from,
        end,
        closed: !!c.closedAt,
        brokeOn: c.id === open.id ? brokeOn : c.brokeOn && fromDate(c.brokeOn),
        salary: pay ? pay.gross - pay.sso - pay.withholding - pay.provident : 0,
        bills: bills.flatMap((b) => {
          const paid = new Map(b.payments.map((p) => [fromDate(p.dueDate), fromDate(p.transaction.occurredOn)]));
          return dueDates({ frequency: b.frequency, dueDay: b.dueDay, dueMonth: b.dueMonth, startsOn: fromDate(b.startsOn), count: installmentCount(b) }, from, end).map((d) => ({ due: d, paidOn: paid.get(d) ?? null }));
        }),
      };
    }),
    pockets: pocketRows.map((p) => ({ name: p.name, target: num(p.targetSatang), moves: p.movements.map((m) => ({ amount: num(m.amountSatang), paysBill: m.transaction?.type === "EXPENSE" })) })),
    entries: rows.map((t) => ({
      type: t.type as Facts["entries"][0]["type"],
      amount: num(t.amountSatang),
      day: fromDate(t.occurredOn),
      loggedDay: todayBangkok(t.createdAt),
      loggedHour: Number(hour.format(t.createdAt)),
      name: t.name,
      category: t.category?.key ?? null,
      isBill: !!t.billPayment,
    })),
  };
}

/** ตรวจเงื่อนไขแล้วเก็บ Badge ใหม่ เรียกซ้ำหรือพร้อมกันได้ */
export async function checkBadges(userId: string, today: LocalDate = todayBangkok()): Promise<void> {
  const facts = await gather(userId, today);
  if (!facts) return;
  const badges = earnedBadges(facts);
  if (badges.length) await db.earnedBadge.createMany({ data: badges.map((badge) => ({ userId, badge })), skipDuplicates: true });
}

/** ที่ได้แล้วแต่ยังไม่ได้โชว์ */
export async function unseenBadges(userId: string): Promise<string[]> {
  return (await db.earnedBadge.findMany({ where: { userId, seenAt: null }, orderBy: [{ earnedAt: "asc" }, { badge: "asc" }], select: { badge: true } })).map((b) => b.badge);
}

export async function markSeen(userId: string, badges: string[]) {
  await db.earnedBadge.updateMany({ where: { userId, badge: { in: badges }, seenAt: null }, data: { seenAt: new Date() } });
}

export async function listEarned(userId: string): Promise<Map<string, LocalDate>> {
  const rows = await db.earnedBadge.findMany({ where: { userId } });
  return new Map(rows.map((r) => [r.badge, todayBangkok(r.earnedAt)]));
}

/** earned เรียงตามวันที่ได้ ล่าสุดก่อน shelf เรียงตามที่ผู้ใช้เลือก */
export async function getShelf(userId: string): Promise<{ earned: string[]; shelf: string[] }> {
  const rows = await db.earnedBadge.findMany({ where: { userId }, orderBy: [{ earnedAt: "desc" }, { badge: "asc" }], select: { badge: true, shelf: true } });
  return { earned: rows.map((r) => r.badge), shelf: rows.filter((r) => r.shelf !== null).sort((a, b) => a.shelf! - b.shelf!).map((r) => r.badge) };
}

export async function setShelf(userId: string, badges: string[]) {
  const picked = [...new Set(badges)];
  if (picked.length > SHELF_MAX) throw new RuleError(`โชว์ได้ไม่เกิน ${SHELF_MAX} อัน`);
  await db.$transaction(async (tx) => {
    await tx.earnedBadge.updateMany({ where: { userId, shelf: { not: null } }, data: { shelf: null } });
    for (const [shelf, badge] of picked.entries()) {
      const { count } = await tx.earnedBadge.updateMany({ where: { userId, badge }, data: { shelf } });
      if (!count) throw new RuleError("โชว์ได้เฉพาะ Badge ที่ได้แล้ว");
    }
  });
}
