import Link from "next/link";
import { after } from "next/server";
import { BadgeShelf } from "@/components/badges";
import { DueBills } from "@/components/bills";
import { BrokeFlag } from "@/components/background";
import { CategoryRing, FlowCard } from "@/components/charts";
import { Card } from "@/components/glass";
import { Hero } from "@/components/hero";
import { CardHead, Rows } from "@/components/layout";
import { PageTop } from "@/components/page-top";
import { QuickAdd } from "@/components/quick-add";
import { buttonVariants } from "@/components/ui/button";
import { LEVELS } from "@/domain/level";
import { getShelf } from "@/server/achievements";
import { listSalaries } from "@/server/cycles";
import { getDashboard } from "@/server/dashboard";
import { refreshRates } from "@/server/rates";
import { requireProfile } from "@/server/session";

export default async function HomePage() {
  const { userId } = await requireProfile();
  const [d, salaries, shelf] = await Promise.all([getDashboard(userId), listSalaries(userId), getShelf(userId)]);
  after(() => refreshRates());
  const s = d.spendable;
  const salary = salaries.findLast((x) => x.effectiveMonth <= d.today);
  const net = salary ? salary.gross - salary.sso - salary.withholding - salary.provident : 0;
  return (
    <>
      <BrokeFlag on={s.status === "broke"} />
      <PageTop title="หน้าแรก" />
      <div className="grid grid-cols-12 gap-[18px]">
        <Hero s={s} spent={d.spent} level={d.level} today={d.today} payDate={d.cycle.nextPayDate} accounts={d.accounts} expectedNet={net} />
        <FlowCard start={d.cycle.startDate} today={d.today} daysLeft={s.daysLeft} perDay={s.perDay} available={s.available} history={d.history} spendByDay={d.spendByDay} forecast={d.forecast} color={LEVELS[d.level].color} />
        <QuickAdd accounts={d.accounts} frequent={d.frequent} />
        <CategoryRing data={d.byCategory} />
        <Card className="col-span-full xl:col-span-4">
          <CardHead title="บิลก่อนเงินออก"><Link className={buttonVariants({ variant: "secondary" })} href="/bills">จัดการ</Link></CardHead>
          <Rows><DueBills bills={d.bills} today={d.today} accounts={d.accounts} empty="ไม่มีบิลก่อนเงินออก" /></Rows>
        </Card>
        <BadgeShelf {...shelf} />
      </div>
    </>
  );
}
