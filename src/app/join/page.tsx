import type { Metadata } from "next";
import Link from "next/link";
import { Background } from "@/components/background";
import { Field, Glass, ToastProvider } from "@/components/glass";
import { joinEmail } from "@/server/join";
import { JoinForm } from "./join-form";

export const metadata: Metadata = { title: "ตั้งรหัสผ่าน", referrer: "no-referrer" };

export default async function JoinPage({ searchParams }: { searchParams: Promise<{ token?: string | string[] }> }) {
  const { token } = await searchParams;
  const email = typeof token === "string" ? await joinEmail(token) : null;
  return (
    <div className="solo">
      <Background />
      <Glass className="stack">
        {email && typeof token === "string" ? (
          <>
            <h1>ตั้งรหัสผ่าน</h1>
            <Field label="อีเมล" type="email" autoComplete="username" value={email} readOnly />
            <ToastProvider><JoinForm token={token} /></ToastProvider>
          </>
        ) : (
          <>
            <h1>ลิงก์นี้ใช้ไม่ได้แล้ว</h1>
            <p>ลิงก์ใช้ได้ครั้งเดียวภายใน 7 วัน ขอลิงก์ใหม่จากเจ้าของแอพ</p>
            <Link className="pill" href="/login">ไปหน้าเข้าใช้งาน</Link>
          </>
        )}
      </Glass>
    </div>
  );
}
