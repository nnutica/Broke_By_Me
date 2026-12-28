import type { Metadata } from "next";
import Image from "next/image";
import { redirect } from "next/navigation";
import { Background } from "@/components/background";
import { Glass } from "@/components/glass";
import { googleReady } from "@/server/auth";
import { getUser } from "@/server/session";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "เข้าใช้งาน" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  if (await getUser()) redirect("/");
  const { error } = await searchParams;
  return (
    <div className="solo login">
      <Background />
      <Glass lens>
        <Image className="mascot" src="/mascot.webp" alt="กระเป๋าเงินร้องไห้" width={640} height={562} priority />
        <div className="stack"><h1>Zero Balance Wallet Cry<br />ทนอีกนิด เงินจะออกแล้ว</h1></div>
        {error && <p className="error" role="alert">{error === "unable_to_create_user" ? "อีเมลนี้ยังไม่ได้รับเชิญ ขอให้เจ้าของแอพเพิ่มให้ก่อน" : "เข้าใช้งานไม่สำเร็จ ลองอีกครั้ง"}</p>}
        <LoginForm google={googleReady()} />
        <p className="sub">เข้าได้เฉพาะคนที่ได้รับเชิญ ลืมรหัสผ่านให้ขอลิงก์ใหม่จากเจ้าของแอพ</p>
      </Glass>
    </div>
  );
}
