import Image from "next/image";
import { Announcement } from "@/components/announcement";
import { BadgePopup } from "@/components/badges";
import { Background } from "@/components/background";
import { Glass } from "@/components/glass";
import { Nav } from "@/components/nav";
import { requireProfile } from "@/server/session";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const p = await requireProfile();
  return (
    <>
      <Background kind={p.background} tint={p.glassTint} lite={p.reduceEffects} />
      <Announcement />
      <BadgePopup />
      <div className="mx-auto grid max-w-[1520px] gap-[18px] p-3.5 pb-[104px] lg:grid-cols-[232px_minmax(0,1fr)] lg:p-[18px]">
        <Glass className="flex p-[7px] max-lg:fixed max-lg:bottom-3.5 max-lg:left-1/2 max-lg:z-5 max-lg:-translate-x-1/2 max-lg:rounded-full lg:sticky lg:top-[18px] lg:h-[calc(100dvh-36px)] lg:min-h-[560px] lg:flex-col lg:gap-[22px] lg:px-3.5 lg:pt-[22px] lg:pb-3.5">
          <div className="hidden items-center gap-2.5 px-2.5 text-[22px] font-bold tracking-tight lg:flex">
            <Image src="/icon.png" alt="" width={40} height={40} className="rounded-[11px] shadow-lg ring-1 ring-white/35" />Broke By Me
          </div>
          <Nav />
          <div className="mt-auto hidden lg:block">
            <Image src="/mascot.webp" alt="กระเป๋าเงินร้องไห้" width={640} height={562} priority className="broke:animate-sob mx-auto mb-1 block h-auto w-[204px] drop-shadow-[0_12px_18px_rgba(0,0,0,.4)] [@media(max-height:840px)]:hidden" />
            <p className="rounded-[20px] bg-black/25 p-4 text-[14.5px] leading-snug font-semibold tracking-tight whitespace-nowrap">Zero Balance Wallet Cry<br />ทนอีกนิด เงินจะออกแล้ว</p>
          </div>
        </Glass>
        <main className="grid content-start gap-[18px]">{children}</main>
      </div>
    </>
  );
}
