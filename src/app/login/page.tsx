import type { Metadata } from "next";
import Image from "next/image";
import { redirect } from "next/navigation";
import { AboutLink } from "@/components/about-link";
import { ErrorText } from "@/components/glass";
import { SoloPage } from "@/components/solo-page";
import { googleReady } from "@/server/auth";
import { inviteOnly } from "@/server/invites";
import { getUser } from "@/server/session";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "เข้าใช้งาน" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  if (await getUser()) redirect("/");
  const { error } = await searchParams;
  const google = googleReady();
  return (
    <SoloPage lens className="grid justify-items-center gap-[22px] text-center">
      <Image className="h-auto w-[min(250px,70%)]" src="/mascot.webp" alt="กระเป๋าเงินร้องไห้" width={640} height={562} priority />
      <h1>Zero Balance Wallet Cry<br />ทนอีกนิด เงินจะออกแล้ว</h1>
      {error && <ErrorText>{error === "unable_to_create_user" && inviteOnly() ? "อีเมลนี้ยังไม่ได้รับเชิญ ขอให้เจ้าของแอพเพิ่มให้ก่อน" : "เข้าใช้งานไม่สำเร็จ ลองอีกครั้ง"}</ErrorText>}
      <LoginForm google={google} />
      <p className="text-sm text-soft">{inviteOnly() ? "เข้าได้เฉพาะคนที่ได้รับเชิญ" : google ? "มาครั้งแรกให้เข้าด้วย Google" : "ขอลิงก์เข้าใช้ครั้งแรกจากเจ้าของแอพ"}</p>
      <AboutLink />
    </SoloPage>
  );
}
