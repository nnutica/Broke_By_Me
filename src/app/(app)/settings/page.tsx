import type { Metadata } from "next";
import Link from "next/link";
import { AboutLink } from "@/components/about-link";
import { Card } from "@/components/glass";
import { CardHead, Row, RowText, Rows } from "@/components/layout";
import { PageTop } from "@/components/page-top";
import { DangerCard, LookCard, PayDayCard, PrimaryAccountSelect, ProfileCard, SalaryCard, SignInCard } from "@/components/settings-view";
import { buttonVariants } from "@/components/ui/button";
import { formatBaht } from "@/domain/money";
import { todayBangkok } from "@/domain/cycle";
import { ACCOUNT_TYPES } from "@/lib/labels";
import { listAccounts } from "@/server/accounts";
import { googleReady } from "@/server/auth";
import { listSalaries } from "@/server/cycles";
import { signInMethods } from "@/server/join";
import { getUser, requireProfile } from "@/server/session";
import { storageReady } from "@/server/storage";

export const metadata: Metadata = { title: "ตั้งค่า" };

export default async function SettingsPage() {
  const p = await requireProfile();
  const [user, salaries, accounts, methods] = await Promise.all([getUser(), listSalaries(p.userId), listAccounts(p.userId), signInMethods(p.userId)]);
  return (
    <>
      <PageTop title="ตั้งค่า" />
      <div className="gap-[18px] min-[801px]:columns-2 [&>*]:mb-[18px] [&>*]:break-inside-avoid">
        <ProfileCard name={p.displayName} email={user!.email} avatarId={p.avatarId} canUpload={storageReady()} />
        <SignInCard email={user!.email} {...methods} googleReady={googleReady()} />
        <PayDayCard payDay={p.payDay} />
        <SalaryCard salaries={salaries} today={todayBangkok()} />
        <Card>
          <CardHead title="บัญชีและบัตร"><Link className={buttonVariants({ variant: "secondary" })} href="/accounts">จัดการ</Link></CardHead>
          <PrimaryAccountSelect accounts={accounts.filter((a) => a.type !== "CARD")} />
          <Rows>{accounts.map((a) => <Row key={a.id}><RowText title={a.name}>{ACCOUNT_TYPES[a.type]}{a.type !== "CARD" && !a.isSpendable && ", ไม่นับว่าใช้ได้"}</RowText><b>{formatBaht(a.type === "CARD" ? -a.balance : a.balance)}</b></Row>)}</Rows>
        </Card>
        <LookCard background={p.background} tint={p.glassTint} reduceEffects={p.reduceEffects} />
        <Card className="grid gap-3">
          <CardHead title="จดด่วนบนมือถือ"><Link className={buttonVariants({ variant: "secondary" })} href="/quick">เปิดหน้าจดด่วน</Link></CardHead>
          <p className="text-soft"><b className="text-white">Android</b> เปิดเว็บใน Chrome กดเมนู ⋮ แล้วเลือกติดตั้งหรือเพิ่มลงหน้าจอหลัก เสร็จแล้วกดไอคอนค้าง จะมีเมนูจดรายจ่ายกับจดรายรับ</p>
          <p className="text-soft"><b className="text-white">iPhone</b> เปิดหน้าจดด่วนใน Safari กดแชร์ แล้วเลือกเพิ่มไปยังหน้าจอโฮม</p>
        </Card>
        <DangerCard />
      </div>
      <AboutLink />
    </>
  );
}
