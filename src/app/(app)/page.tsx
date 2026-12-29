import Link from "next/link";
import { DueBills } from "@/components/bills";
import { BrokeFlag } from "@/components/background";
import { CategoryRing, FlowCard } from "@/components/charts";
import { Card } from "@/components/glass";
import { Hero } from "@/components/hero";
import { CardHead, Row, RowText, Rows } from "@/components/layout";
import { PageTop } from "@/components/page-top";
import { QuickAdd } from "@/components/quick-add";
import { SyncButton } from "@/components/accounts";
import { buttonVariants } from "@/components/ui/button";
import { TransactionList } from "@/components/transactions";
import { LEVELS, moneyLevel } from "@/domain/level";
import { formatBaht } from "@/domain/money";
import { listSalaries } from "@/server/cycles";
import { getDashboard } from "@/server/dashboard";
import { requireProfile } from "@/server/session";

export default async function HomePage() {
  const { userId } = await requireProfile();
  const [d, salaries] = await Promise.all([getDashboard(userId), listSalaries(userId)]);
  const s = d.spendable;
  const spent = Math.max(0, d.spendByDay.reduce((a, b) => a + b, 0));
  const level = moneyLevel(s.available, spent, d.forecast.enough && d.forecast.runsOutInDays !== null);
  const salary = salaries.findLast((x) => x.effectiveMonth <= d.today);
  const net = salary ? salary.gross - salary.sso - salary.withholding - salary.provident : 0;
  const cash = d.accounts.filter((a) => a.type !== "CARD" && a.isSpendable).length;
  const cards = d.accounts.filter((a) => a.type === "CARD").length;
  const rows: [string, number][] = [[`เงินใน ${cash} บัญชีที่ใช้จ่าย`, s.cash], [`ค้างบัตร ${cards} ใบ`, -s.cardDebt], ["บิลที่ยังไม่จ่าย", -s.billsDue], ["ตั้งใจเก็บรอบนี้", -s.planned], ["อยู่ในกระเป๋าแล้ว", -s.held]];
  return (
    <>
      <BrokeFlag on={s.status === "broke"} />
      <PageTop title="หน้าแรก" />
      <div className="grid grid-cols-12 gap-[18px]">
        <Hero s={s} spent={spent} level={level} today={d.today} payDate={d.cycle.nextPayDate} accounts={d.accounts} expectedNet={net} />
        <FlowCard start={d.cycle.startDate} today={d.today} daysLeft={s.daysLeft} perDay={s.perDay} available={s.available} history={d.history} spendByDay={d.spendByDay} forecast={d.forecast} color={LEVELS[level].color} />
        <QuickAdd accounts={d.accounts} frequent={d.frequent} />
        <CategoryRing data={d.byCategory} />
        <Card className="col-span-full xl:col-span-4">
          <CardHead title="บิลก่อนเงินออก"><Link className={buttonVariants({ variant: "secondary" })} href="/bills">จัดการ</Link></CardHead>
          <Rows><DueBills bills={d.bills} today={d.today} accounts={d.accounts} empty="ไม่มีบิลก่อนเงินออก" /></Rows>
        </Card>
        <Card className="col-span-full xl:col-span-7">
          <CardHead title="รายการล่าสุด"><Link className={buttonVariants({ variant: "secondary" })} href="/transactions">ดูทั้งหมด</Link></CardHead>
          <Rows><TransactionList items={d.latest} accounts={d.accounts} today={d.today} empty="ยังไม่มีรายการ ลองจดอันแรกดู" /></Rows>
        </Card>
        <Card className="col-span-full xl:col-span-5">
          <CardHead title="ตัวเลขนี้มาจากไหน"><SyncButton accounts={d.accounts} /></CardHead>
          <Rows>
            {rows.map(([label, v]) => <Row key={label}><RowText title={label} /><b>{formatBaht(v)}</b></Row>)}
            <Row className="text-[19px] text-lime broke:text-danger"><RowText title="ใช้ได้อีก" /><b>{formatBaht(s.available)}</b></Row>
          </Rows>
        </Card>
      </div>
    </>
  );
}
