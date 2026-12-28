"use client";

import { useState } from "react";
import { ErrorText, Field } from "@/components/glass";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";

const message = (e: { status?: number; code?: string }) =>
  e.status === 401 || e.code === "INVALID_EMAIL" ? "อีเมลหรือรหัสผ่านไม่ถูกต้อง"
  : e.status === 429 ? "ลองผิดหลายครั้งเกินไป รอ 15 นาทีแล้วลองใหม่"
  : "ต่อ server ไม่ได้ ลองอีกครั้ง";

export function LoginForm({ google }: { google: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const attempt = async (call: () => Promise<{ error: { status?: number; code?: string } | null }>, done?: () => void) => {
    setBusy(true);
    setError("");
    const r = await call().catch(() => ({ error: {} }));
    if (r.error) { setError(message(r.error)); setBusy(false); } else done?.();
  };
  return (
    <div className="grid w-[min(360px,100%)] gap-3.5 text-left">
      <form className="grid gap-3.5" noValidate onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const email = String(f.get("email")).trim(), password = String(f.get("password"));
        if (!email || !password) return setError("กรอกอีเมลและรหัสผ่าน");
        attempt(() => authClient.signIn.email({ email, password }), () => location.assign("/"));
      }}>
        <Field label="อีเมล" name="email" type="email" autoComplete="username" />
        <Field label="รหัสผ่าน" name="password" type="password" autoComplete="current-password" />
        {error && <ErrorText>{error}</ErrorText>}
        <Button disabled={busy}>เข้าใช้งาน</Button>
      </form>
      {google && <Button variant="secondary" disabled={busy} onClick={() => attempt(() => authClient.signIn.social({ provider: "google", callbackURL: "/", errorCallbackURL: "/login" }))}>เข้าด้วย Google</Button>}
    </div>
  );
}
