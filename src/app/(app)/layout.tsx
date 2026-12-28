import Image from "next/image";
import { Background } from "@/components/background";
import { Glass, ToastProvider } from "@/components/glass";
import { Nav } from "@/components/nav";
import { requireProfile } from "@/server/session";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const p = await requireProfile();
  return (
    <ToastProvider>
      <Background kind={p.background} tint={p.glassTint} lite={p.reduceEffects} />
      <div className="app">
        <Glass className="side">
          <div className="logo"><Image src="/icon.png" alt="" width={40} height={40} />Broke By Me</div>
          <Nav />
          <div className="foot">
            <Image className="cry" src="/mascot.webp" alt="กระเป๋าเงินร้องไห้" width={640} height={562} priority />
            <p className="slogan">Zero Balance Wallet Cry<br />ทนอีกนิด เงินจะออกแล้ว</p>
          </div>
        </Glass>
        <main className="main">{children}</main>
      </div>
    </ToastProvider>
  );
}
