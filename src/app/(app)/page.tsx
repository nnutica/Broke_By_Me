import Link from "next/link";
import { DueBills } from "@/components/bills";
import { BrokeFlag } from "@/components/background";
import { CategoryRing, FlowCard } from "@/components/charts";
import { Glass } from "@/components/glass";
import { Hero } from "@/components/hero";
import { PageTop } from "@/components/page-top";
import { QuickAdd } from "@/components/quick-add";
import { SyncButton } from "@/components/accounts";
import { TransactionList } from "@/components/transactions";
import { formatBaht } from "@/domain/money";
import { listSalaries } from "@/server/cycles";
import { getDashboard } from "@/server/dashboard";
import { requireProfile } from "@/server/session";

export default async function HomePage() {
  const { userId } = await requireProfile();
  const [d, salaries] = await Promise.all([getDashboard(userId), listSalaries(userId)]);
  const s = d.spendable;
  const salary = salaries.findLast((x) => x.effectiveMonth <= d.today);
  const net = salary ? salary.gross - salary.sso - salary.withholding - salary.provident : 0;
  const cash = d.accounts.filter((a) => a.type !== "CARD" && a.isSpendable).length;
  const cards = d.accounts.filter((a) => a.type === "CARD").length;
  const rows: [string, number][] = [[`เงินใน ${cash} บัญชีที่ใช้จ่าย`, s.cash], [`ค้างบัตร ${cards} ใบ`, -s.cardDebt], ["บิลที่ยังไม่จ่าย", -s.billsDue], ["ตั้งใจเก็บรอบนี้", -s.planned], ["อยู่ในกระเป๋าแล้ว", -s.held]];
  return (
    <>
      <BrokeFlag on={s.status === "broke"} />
      <PageTop title="หน้าแรก" />
      <div className="home">
        <Hero s={s} spent={Math.max(0, d.spendByDay.reduce((a, b) => a + b, 0))} today={d.today} payDate={d.cycle.nextPayDate} accounts={d.accounts} expectedNet={net} />
        <FlowCard start={d.cycle.startDate} today={d.today} daysLeft={s.daysLeft} perDay={s.perDay} available={s.available} history={d.history} spendByDay={d.spendByDay} forecast={d.forecast} />
        <QuickAdd accounts={d.accounts} frequent={d.frequent} />
        <CategoryRing data={d.byCategory} />
        <Glass className="card due"><div className="head"><h2>บิลก่อนเงินออก</h2><Link className="pill" href="/bills">จัดการ</Link></div><div><DueBills bills={d.bills} today={d.today} accounts={d.accounts} empty="ไม่มีบิลก่อนเงินออก" /></div></Glass>
        <Glass className="card latest"><div className="head"><h2>รายการล่าสุด</h2><Link className="pill" href="/transactions">ดูทั้งหมด</Link></div><div><TransactionList items={d.latest} accounts={d.accounts} today={d.today} empty="ยังไม่มีรายการ ลองจดอันแรกดู" /></div></Glass>
        <Glass className="card math">
          <div className="head"><h2>ตัวเลขนี้มาจากไหน</h2><SyncButton accounts={d.accounts} /></div>
          <div>
            {rows.map(([label, v]) => <div className="row" key={label}><span className="n">{label}</span><b>{formatBaht(v)}</b></div>)}
            <div className="row sum"><span className="n">ใช้ได้อีก</span><b>{formatBaht(s.available)}</b></div>
          </div>
        </Glass>
      </div>
    </>
  );
}
