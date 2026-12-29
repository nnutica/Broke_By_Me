import type { BadgeId } from "@/lib/badges";
import { addDays, daysUntil, type LocalDate } from "./cycle";
import type { Satang } from "./money";
import { merchantKey } from "./names";

export interface Entry {
  type: "EXPENSE" | "INCOME" | "REFUND" | "TRANSFER";
  amount: Satang;
  /** วันที่ของรายการ */
  day: LocalDate;
  /** วันและชั่วโมงที่กดจดจริง ตามเวลาไทย */
  loggedDay: LocalDate;
  loggedHour: number;
  name: string;
  category: string | null;
  isBill: boolean;
}

export interface Facts {
  today: LocalDate;
  joinedOn: LocalDate;
  available: Satang;
  daysLeft: number;
  cardDebt: Satang;
  peakCardDebt: Satang;
  /** เงินทุกบัญชีที่ไม่ใช่บัตร รวมบัญชีที่ไม่นับว่าใช้จ่ายได้ */
  cash: Satang;
  monthlyBills: number;
  /** เรียงเก่าไปใหม่ รอบสุดท้ายคือรอบปัจจุบัน */
  cycles: { start: LocalDate; end: LocalDate; closed: boolean; brokeOn: LocalDate | null; salary: Satang; bills: { due: LocalDate; paidOn: LocalDate | null }[] }[];
  /** moves เรียงตามเวลาที่ทำ paysBill คือถูกหักไปจ่ายบิล ไม่ใช่การถอน */
  pockets: { name: string; target: Satang; moves: { amount: Satang; paysBill: boolean }[] }[];
  entries: Entry[];
}

const B = 100;
const COFFEE = /กาแฟ|คอฟฟี่|ลาเต้|อเมริกาโน|เอสเปรส|คาปูชิโน|ม[อ็]*คค่?า|มัทฉะ|คาเฟ่|ชา(เขียว|เย็น|นม|ไทย|ดำ|มะนาว|ไข่มุก|พีช|ร้อน)|^ชา$|coffee|caf[eé]|latte|americano|espresso|cappuccino|mocha|matcha|\btea\b|starbucks|สตาร์บัค/i;
const DELIVERY = /เดลิเวอ|ดิลิเวอ|delivery|grab|แกร็?บ|line ?man|ไลน์ ?แมน|shopee ?food|ช้อปปี้ฟู้ด|food ?panda|ฟู้ดแพนด้า|robinhood|โรบินฮู้ด/i;
const TREAT = /ของขวัญ|เปย์|(?<!สัตว์|เบี้ย)เลี้ยง|\bgifts?\b/i;

const sum = (xs: Entry[]) => xs.reduce((s, x) => s + x.amount, 0);
const groupBy = <T>(xs: T[], key: (x: T) => string) => {
  const m = new Map<string, T[]>();
  for (const x of xs) m.set(key(x), [...(m.get(key(x)) ?? []), x]);
  return m;
};
/** มีวันติดกันอย่างน้อย n วันไหม */
function streak(days: Iterable<LocalDate>, n: number) {
  const has = new Set(days);
  return [...has].some((d) => Array.from({ length: n }, (_, i) => addDays(d, i)).every((x) => has.has(x)));
}
const lastN = <T>(xs: T[], n: number, ok: (x: T) => boolean) => xs.length >= n && xs.slice(-n).every(ok);

/** Badge ทั้งหมดที่ข้อมูลตอนนี้เข้าเงื่อนไข ได้แล้วไม่ถูกยึดคืน คนเรียกเป็นคนจำว่าเคยได้อะไรไปแล้ว */
export function earnedBadges(f: Facts): BadgeId[] {
  const spent = f.entries.filter((e) => e.type === "EXPENSE");
  if (!f.cycles.length) return [];
  const now = f.cycles[f.cycles.length - 1];
  const inCycle = (c: { start: LocalDate; end: LocalDate }) => spent.filter((e) => e.day >= c.start && e.day < c.end);
  const active = inCycle(now).length > 0;
  const food = spent.filter((e) => e.category === "food");
  const foodByDay = [...groupBy(food, (e) => e.day)];
  const perCycle = f.cycles.map((c) => ({ ...c, spent: inCycle(c) }));
  const countInCycle = (test: (e: Entry) => boolean, n: number) => perCycle.some((c) => c.spent.filter(test).length >= n);

  // จำนวนวันที่ไม่ใช้เงินระหว่างสองวันที่ใช้เงิน เว้นเกิน 6 วันถือว่าหายไป ไม่ได้ประหยัด
  // ยังไม่ตัดสินจากรายการของวันนี้ เพราะอาจกำลังไล่จดย้อนหลังอยู่
  const spendDays = [...new Set(spent.map((e) => e.day).filter((d) => d >= f.joinedOn && d < f.today))].sort();
  const quietDays = spendDays.slice(1).map((d, i) => daysUntil(spendDays[i], d) - 1).filter((n) => n <= 6);

  const logged = groupBy(f.entries, (e) => e.loggedDay);
  const loggedDays = [...logged.keys()].sort();

  const doubleDay = () => [...groupBy(spent.filter((e) => !e.isBill && e.day.slice(0, 7) < f.today.slice(0, 7)), (e) => e.day.slice(0, 7))].some(([, month]) => {
    const days = [...groupBy(month, (e) => e.day)].map(([day, es]) => ({ day, total: sum(es) })).sort((a, b) => b.total - a.total);
    return days.length > 1 && days[0].total > days[1].total && days[0].day.slice(5, 7) === days[0].day.slice(8);
  });
  const pocketFull = (min: Satang) => f.pockets.some((p) => p.target >= min && p.moves.reduce((s, m) => s + m.amount, 0) >= p.target);
  const pocketNamed = (name: RegExp, min: Satang) => f.pockets.some((p) => name.test(p.name) && p.target >= min);
  const tookOutEarly = () => f.pockets.some((p) => {
    let held = 0;
    return p.moves.some((m) => {
      const early = m.amount < 0 && !m.paysBill && held < p.target;
      held += m.amount;
      return early;
    });
  });

  const rules: Record<BadgeId, () => boolean> = {
    "last-breath": () => active && f.daysLeft === 1 && f.available >= 0 && f.available < 10 * B,
    "rich-1": () => pocketFull(5_000 * B),
    "rich-2": () => pocketFull(10_000 * B),
    "rich-3": () => pocketFull(50_000 * B),
    "same-food": () => [...groupBy(food, (e) => merchantKey(e.name)).values()].some((es) => streak(es.map((e) => e.day), 7)),
    "first-step": () => spent.length > 0,
    "one-day-rich": () => perCycle.some((c) => c.salary > 0 && sum(c.spent.filter((e) => e.day === c.start)) * 2 > c.salary),
    "half-way": () => perCycle.some((c) => c.brokeOn !== null && daysUntil(c.start, c.brokeOn) * 2 < daysUntil(c.start, c.end)),
    "broke-again": () => lastN(f.cycles, 3, (c) => c.brokeOn !== null),
    "swipe-first": () => active && f.cardDebt > 0 && f.cardDebt > f.cash,
    "self-loan": tookOutEarly,
    "mama-michelin": () => streak(foodByDay.filter(([, es]) => es.every((e) => e.amount < 50 * B)).map(([d]) => d), 5),
    "gone-in-7-days": () => perCycle.some((c) => c.salary > 0 && sum(c.spent.filter((e) => e.day < addDays(c.start, 7))) > c.salary * 0.8),
    "exact-zero": () => active && f.available === 0,
    "no-income": () => f.joinedOn <= addDays(f.today, -30) && spent.some((e) => e.day > addDays(f.today, -30)) && !f.entries.some((e) => e.type === "INCOME" && e.day > addDays(f.today, -30)),
    "3am": () => spent.some((e) => e.loggedHour >= 2 && e.loggedHour < 5),
    "trigger-happy": () => [...logged.values()].some((es) => es.length >= 10),
    caffeine: () => countInCycle((e) => COFFEE.test(e.name), 20),
    subscriber: () => f.monthlyBills >= 5,
    "double-day": doubleDay,
    "delivery-king": () => countInCycle((e) => e.category === "food" && DELIVERY.test(e.name), 15),
    procrastinator: () => loggedDays.some((d, i) => daysUntil(i ? loggedDays[i - 1] : d, d) > 7 && logged.get(d)!.length >= 5),
    "sugar-broke": () => perCycle.some((c) => sum(c.spent.filter((e) => TREAT.test(e.name))) > 2_000 * B),
    accountant: () => streak(loggedDays, 30),
    "good-payer": () => f.cycles.some((c) => c.bills.length >= 3 && c.bills.every((b) => b.paidOn !== null && b.paidOn < b.due)),
    freedom: () => f.peakCardDebt >= 5_000 * B && f.cardDebt === 0,
    survivor: () => lastN(perCycle.filter((c) => c.closed), 3, (c) => c.brokeOn === null && c.spent.length > 0),
    "no-spend-day": () => quietDays.some((n) => n >= 1),
    "monk-mode": () => quietDays.some((n) => n >= 3),
    "ink-waruntorn": () => pocketNamed(/ink waruntorn/i, 5_000 * B),
    "mabelz-pixxie": () => pocketNamed(/pixxie|mabel|มาเบล/i, 4_000 * B),
  };
  return (Object.keys(rules) as BadgeId[]).filter((id) => rules[id]());
}
