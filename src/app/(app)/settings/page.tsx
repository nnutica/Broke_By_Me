import type { Metadata } from "next";
import Link from "next/link";
import { Glass } from "@/components/glass";
import { PageTop } from "@/components/page-top";
import { DangerCard, LookCard, PayDayCard, ProfileCard, SalaryCard, SignInCard } from "@/components/settings-view";
import { formatBaht } from "@/domain/money";
import { todayBangkok } from "@/domain/cycle";
import { ACCOUNT_TYPES } from "@/lib/labels";
import { listAccounts } from "@/server/accounts";
import { googleReady } from "@/server/auth";
import { listSalaries } from "@/server/cycles";
import { signInMethods } from "@/server/join";
import { getUser, requireProfile } from "@/server/session";

export const metadata: Metadata = { title: "ตั้งค่า" };

export default async function SettingsPage() {
  const p = await requireProfile();
  const [user, salaries, accounts, methods] = await Promise.all([getUser(), listSalaries(p.userId), listAccounts(p.userId), signInMethods(p.userId)]);
  return (
    <>
      <PageTop title="ตั้งค่า" />
      <div className="cols">
        <ProfileCard name={p.displayName} email={user!.email} />
        <SignInCard email={user!.email} {...methods} googleReady={googleReady()} />
        <PayDayCard payDay={p.payDay} />
        <SalaryCard salaries={salaries} today={todayBangkok()} />
        <Glass className="card">
          <div className="head"><h2>บัญชีและบัตร</h2><Link className="pill" href="/accounts">จัดการ</Link></div>
          <div>{accounts.map((a) => <div className="row" key={a.id}><div className="n"><span>{a.name}</span><small>{ACCOUNT_TYPES[a.type]}{a.type !== "CARD" && !a.isSpendable && ", ไม่นับว่าใช้ได้"}</small></div><b>{formatBaht(a.type === "CARD" ? -a.balance : a.balance)}</b></div>)}</div>
        </Glass>
        <LookCard background={p.background === "own" ? "own" : "city"} tint={p.glassTint} reduceEffects={p.reduceEffects} />
        <DangerCard />
      </div>
    </>
  );
}
