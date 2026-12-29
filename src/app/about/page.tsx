import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { Background } from "@/components/background";
import { BugButton } from "@/components/bug-button";
import { Card, Glass } from "@/components/glass";
import { buttonVariants } from "@/components/ui/button";
import { DEV, ROADMAP } from "@/lib/about";
import { cn } from "@/lib/utils";
import { getProfile } from "@/server/cycles";
import { getUser } from "@/server/session";

export const metadata: Metadata = { title: "About This App" };

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="mt-14 grid gap-3">
    <h2 className="text-2xl tracking-tight">{title}</h2>
    {children}
  </section>
);

/** เปิดอ่านได้โดยไม่ต้อง login */
export default async function AboutPage() {
  const user = await getUser();
  const p = user && (await getProfile(user.id));
  return (
    <>
      <Background {...(p && { kind: p.background, tint: p.glassTint, lite: p.reduceEffects })} />
      <main className="mx-auto grid max-w-[1180px] gap-[18px] p-3.5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] lg:p-[18px]">
        <Link href={user ? "/" : "/login"} className={cn(buttonVariants({ variant: "secondary" }), "justify-self-start lg:col-span-2")}><ArrowLeft />{user ? "กลับหน้าแรก" : "กลับไปเข้าใช้งาน"}</Link>

        <Glass className="p-[clamp(24px,4.5vw,56px)] text-[17px] leading-relaxed">
          <Image src="/mascot.webp" alt="กระเป๋าเงินร้องไห้" width={640} height={562} priority className="mb-6 h-auto w-[min(220px,55%)] drop-shadow-[0_12px_18px_rgba(0,0,0,.4)]" />
          <h1 className="text-[clamp(34px,5vw,52px)] leading-tight font-semibold tracking-tight">About This App</h1>
          <p className="mt-1 text-xl text-lime">Broke By Me ผู้ช่วยการเงิน</p>

          <div className="mt-10 grid gap-5">
            <p>เหนื่อยไหม กับการแบ่งเงิน คำนวณเงินแต่ละเดือนให้รอดถึงปลายเดือน</p>
            <p>ใช้ชีวิตสไตล์ Zero Balance ค่าแรงไม่สอดคล้องกับค่าครองชีพ ต้องมานั่งคิดรายวันว่า ก่อนเงินออกจะใช้ยังไงดี</p>
            <p>Broke By Me จะเข้ามาช่วยคุณเอง ถ้าเทียบกับเจ้าอื่นในตลาด แอพเรานั้น</p>
          </div>
          {/* จุดไข่ปลาไหลลงมา ให้ต้องเลื่อนก่อนเจอมุก */}
          <div aria-hidden className="my-8 grid h-[58vh] content-between justify-items-start pl-1">
            {[0.3, 0.45, 0.6, 0.8, 1].map((opacity) => <i key={opacity} className="size-2.5 rounded-full bg-white" style={{ opacity }} />)}
          </div>
          <p className="text-[clamp(28px,4vw,42px)] leading-snug font-semibold tracking-tight text-balance">ก็ไม่ได้ต่างจากของคนอื่นหรอก</p>
          <p className="mt-2 text-xl">แค่ชื่อกวนตีนกว่าเฉยๆ</p>

          <Section title="ที่มาของชื่อ">
            <p>Dev จักรพรรดิผู้พิทักษ์เมฆา ผู้รักความสันโดษอย่าง <b>นายนัท</b> ไปเจอแอพ MAKE by KBank สร้างด้วยเคแบงก์ เลยเกิดไอเดียตั้งชื่อล้อ กลายเป็น <b>Broke By Me แตกโดยฉัน</b></p>
            <p>ซึ่งแตกในหลายๆ ความหมายเลยแหละ</p>
          </Section>
          <Section title="Disclaimer">
            <p>แอพนี้ก็เหมือนจดลงกระดาษทั่วไป มันโอนเงินจริงไม่ได้ เพราะงั้น จงมองมันเป็นผู้ช่วยการเงิน</p>
            <p>ภาษีเป็นตัวเลขประมาณ เช็กกับกรมสรรพากรก่อนยื่นจริง</p>
            <p>แอพนี้ทำขึ้นมาล้อเล่น ไม่เกี่ยวข้องกับ KBank หรือ MAKE by KBank</p>
          </Section>
        </Glass>

        <aside className="flex flex-col gap-[18px]">
          <Glass>
            <Image src={DEV.photo} alt={DEV.name} width={581} height={873} priority className="aspect-[4/5] w-full rounded-t-lg object-cover object-[50%_62%]" />
            <div className="px-[22px] pt-4 pb-5">
              <h2 className="text-xl">{DEV.name}</h2>
              <p className="mt-0.5 text-soft">{DEV.title}</p>
            </div>
          </Glass>
          <Card className="lg:sticky lg:top-[18px]">
            <h2 className="border-b-2 border-white/70 pb-2 text-2xl tracking-tight">Roadmap</h2>
            <ul className="mt-3 grid gap-2.5 text-[17px]">
              {ROADMAP.map(({ text, done }) => <li key={text}>{done ? <s className="text-soft decoration-2">{text}<span className="sr-only"> (เสร็จแล้ว)</span></s> : text}</li>)}
            </ul>
            <BugButton />
          </Card>
        </aside>
      </main>
    </>
  );
}
