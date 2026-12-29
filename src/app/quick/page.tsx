import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { after } from "next/server";
import { Background, BrokeFlag } from "@/components/background";
import { Glass } from "@/components/glass";
import { QuickAdd } from "@/components/quick-add";
import { buttonVariants } from "@/components/ui/button";
import { LEVELS } from "@/domain/level";
import { formatBaht } from "@/domain/money";
import { checkBadges } from "@/server/achievements";
import { getDashboard } from "@/server/dashboard";
import { requireProfile } from "@/server/session";

// iPhone เปิดไอคอนตาม start_url ใน manifest หน้านี้จึงมีไฟล์ของตัวเอง
export const metadata: Metadata = { title: "จดด่วน", manifest: "/quick.webmanifest", appleWebApp: { title: "จดด่วน", statusBarStyle: "black" } };

export default async function QuickPage({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const p = await requireProfile();
  const [d, { type }] = await Promise.all([getDashboard(p.userId), searchParams]);
  after(() => checkBadges(p.userId)); // หน้านี้ไม่มี popup ไปโชว์ตอนเปิดหน้าอื่น
  const { available, status } = d.spendable;
  return (
    <>
      <Background kind={p.background} tint={p.glassTint} lite={p.reduceEffects} />
      <BrokeFlag on={status === "broke"} />
      <main className="mx-auto grid max-w-[520px] content-start gap-3.5 p-3.5">
        <h1 className="sr-only">จดด่วน</h1>
        <Glass className="flex items-center gap-3.5 px-[22px] py-3.5">
          <Image src="/icon.png" alt="" width={44} height={44} className="flex-none rounded-[12px]" />
          <div className="flex-1">
            <small className="text-sm text-soft">ใช้ได้อีก</small>
            <p className="text-[28px] leading-tight font-semibold tabular-nums" style={{ color: d.level === "ok" ? undefined : LEVELS[d.level].color }} data-testid="available" aria-live="polite">{formatBaht(available)}</p>
          </div>
          <Link href="/" className={buttonVariants({ variant: "secondary" })}>หน้าแรก</Link>
        </Glass>
        <QuickAdd solo accounts={d.accounts} frequent={d.frequent} initialKind={type === "INCOME" ? "INCOME" : "EXPENSE"} />
      </main>
    </>
  );
}
