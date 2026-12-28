"use client";

import { useRef, useState } from "react";
import { deleteMyAccount, removeSalary, savePassword, setPayDay, setSalary, updateProfile } from "@/app/actions";
import { formatBaht } from "@/domain/money";
import { thaiMonth } from "@/domain/cycle";
import type { SalaryPeriod } from "@/domain/tax/salary";
import { authClient } from "@/lib/auth-client";
import { PASSWORD_MIN } from "@/lib/labels";
import { clearBackground, saveBackground } from "@/lib/own-background";
import { ActionForm, days, Field, Glass, Modal, Money, Select, useAction, useToast } from "./glass";
import { Icon } from "./icons";

export function ProfileCard({ name, email }: { name: string; email: string }) {
  return (
    <Glass className="card stack">
      <h2>โปรไฟล์</h2>
      <ActionForm action={updateProfile} submit="บันทึกชื่อ" toast="บันทึกชื่อแล้ว"><Field label="ชื่อที่ให้เรียก" name="displayName" defaultValue={name} maxLength={40} /></ActionForm>
      <div className="head"><span className="sub">{email}</span><button className="pill" onClick={async () => { await authClient.signOut(); location.href = "/login"; }}>ออกจากระบบ</button></div>
    </Glass>
  );
}

export function SignInCard({ email, password, google, googleReady }: { email: string; password: boolean; google: boolean; googleReady: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <Glass className="card">
      <div className="head"><h2>วิธีเข้าใช้</h2></div>
      <div>
        <div className="row"><div className="n"><span>รหัสผ่าน</span><small>{password ? "ตั้งไว้แล้ว" : "ยังไม่ได้ตั้ง"}</small></div><button className="pill" onClick={() => setOpen(true)}>{password ? "เปลี่ยน" : "ตั้งรหัสผ่าน"}</button></div>
        {googleReady && <div className="row"><div className="n"><span>Google</span><small>{google ? "เชื่อมแล้ว" : "จะเชื่อมให้เองเมื่อเข้าด้วย Google อีเมลเดียวกัน"}</small></div></div>}
      </div>
      {open && (
        <Modal title={password ? "เปลี่ยนรหัสผ่าน" : "ตั้งรหัสผ่าน"} onClose={() => setOpen(false)}>
          <ActionForm action={savePassword} submit="บันทึกรหัสผ่าน" cancel={() => setOpen(false)} toast="บันทึกรหัสผ่านแล้ว" onDone={() => setOpen(false)}>
            <input type="email" autoComplete="username" value={email} readOnly hidden />
            {password && <Field label="รหัสผ่านปัจจุบัน" name="current" type="password" autoComplete="current-password" />}
            <Field label={`รหัสผ่านใหม่ (อย่างน้อย ${PASSWORD_MIN} ตัว)`} name="password" type="password" autoComplete="new-password" />
            {password && <p className="sub">เครื่องอื่นที่เข้าค้างไว้จะถูกออกจากระบบ</p>}
          </ActionForm>
        </Modal>
      )}
    </Glass>
  );
}

export function PayDayCard({ payDay }: { payDay: number }) {
  return (
    <Glass className="card stack">
      <h2>วันเงินเดือนออก</h2>
      <ActionForm action={setPayDay} submit="เปลี่ยนวัน" toast="เปลี่ยนวันเงินเดือนแล้ว"><Select key={payDay} label="เงินออกทุกวันที่" name="payDay" options={days} defaultValue={payDay} /></ActionForm>
    </Glass>
  );
}

export function SalaryCard({ salaries, today }: { salaries: (SalaryPeriod & { id: string })[]; today: string }) {
  const [adding, setAdding] = useState(false);
  const [run, pending] = useAction();
  return (
    <Glass className="card">
      <div className="head"><h2>เงินเดือน</h2><button className="pill" onClick={() => setAdding(true)}>เงินเดือนเปลี่ยน</button></div>
      <div>
        {salaries.toReversed().map((s) => (
          <div className="row" key={s.id}>
            <div className="n"><span>เริ่ม {thaiMonth(s.effectiveMonth)}</span><small>{s.employer ? s.employer + ", " : ""}รับจริง {formatBaht(s.gross - s.sso - s.withholding - s.provident)}</small></div>
            <b>{formatBaht(s.gross)}</b>
            <button className="x" aria-label={`ลบเงินเดือน ${thaiMonth(s.effectiveMonth)}`} disabled={pending} onClick={() => run(removeSalary, { id: s.id }, { toast: "ลบแล้ว" })}><Icon name="x" /></button>
          </div>
        ))}
      </div>
      <p className="sub">ใส่ย้อนหลังได้ทุกช่วง ภาษีทั้งปีจะคิดตามเดือนที่ได้จริง</p>
      {adding && (
        <Modal title="เงินเดือนเปลี่ยน" onClose={() => setAdding(false)}>
          <ActionForm action={setSalary} submit="บันทึก" cancel={() => setAdding(false)} toast="บันทึกเงินเดือนแล้ว" onDone={() => setAdding(false)} transform={(v) => ({ ...v, month: `${Number(v.y) - 543}-${String(v.m).padStart(2, "0")}` })}>
            <p className="sub">เดือนก่อนหน้ายังเป็นยอดเดิม ช่วงที่ไม่มีเงินเดือนให้ใส่ช่วงใหม่ตอนเริ่มงาน</p>
            <div className="two"><MonthPicker today={today} /></div>
            <Money label="เงินเดือนก่อนหัก" name="gross" />
            <Field label="ที่ทำงาน (ไม่ใส่ก็ได้)" name="employer" maxLength={40} />
            <div className="two"><Money label="ประกันสังคม" name="sso" placeholder="0" /><Money label="ภาษีหัก ณ ที่จ่าย" name="withholding" placeholder="0" /></div>
            <Money label="กองทุนสำรองเลี้ยงชีพ" name="provident" placeholder="0" />
          </ActionForm>
        </Modal>
      )}
    </Glass>
  );
}

function MonthPicker({ today }: { today: string }) {
  const year = Number(today.slice(0, 4)) + 543;
  return (
    <>
      <Select label="เริ่มเดือน" name="m" defaultValue={Number(today.slice(5, 7))} options={Array.from({ length: 12 }, (_, i) => ({ value: i + 1, label: thaiMonth(`2026-${String(i + 1).padStart(2, "0")}-01`).split(" ")[0] }))} />
      <Select label="ปี" name="y" defaultValue={year} options={[1, 0, -1, -2, -3].map((d) => ({ value: year + d, label: String(year + d) }))} />
    </>
  );
}

export function LookCard({ background, tint, reduceEffects }: { background: "city" | "own"; tint: number; reduceEffects: boolean }) {
  const [run, pending] = useAction();
  const [value, setValue] = useState(tint);
  const [seen, setSeen] = useState(tint);
  const [busy, setBusy] = useState(false);
  const show = useToast();
  const file = useRef<HTMLInputElement>(null);
  if (seen !== tint) { setSeen(tint); setValue(tint); } // ค่าจาก server เปลี่ยน เช่น เลือกรูปใหม่
  const saveTint = () => value !== tint && run(updateProfile, { glassTint: value });
  return (
    <Glass className="card stack">
      <h2>หน้าตา</h2>
      <div className="bgs" role="group" aria-label="รูปพื้นหลัง">
        <button style={{ backgroundImage: "url(/bg-city.jpg)" }} aria-pressed={background === "city"} disabled={pending} onClick={() => run(updateProfile, { background: "city", glassTint: 44 }, { onDone: () => void clearBackground().catch(() => {}) })}>เมืองกลางคืน</button>
        <label aria-pressed={background === "own"}>
          <input ref={file} type="file" accept="image/*" disabled={busy} onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            setBusy(true);
            try { run(updateProfile, { background: "own", glassTint: await saveBackground(f) }, { toast: "เปลี่ยนพื้นหลังแล้ว" }); }
            catch { show("เปิดรูปนี้ไม่ได้ ลองไฟล์ JPG หรือ PNG"); }
            setBusy(false);
            if (file.current) file.current.value = "";
          }} />
          {busy ? "กำลังใส่รูป" : "รูปของตัวเอง"}
        </label>
      </div>
      <p className="sub">รูปอยู่ในเบราว์เซอร์นี้เท่านั้น เปิดเครื่องอื่นจะเห็นรูปเมือง</p>
      <label className="stack"><span className="sub">ความเข้มกระจก</span><input type="range" min={15} max={90} value={value} onChange={(e) => { setValue(Number(e.target.value)); document.documentElement.style.setProperty("--t", String(Number(e.target.value) / 100)); }} onPointerUp={saveTint} onKeyUp={saveTint} onBlur={saveTint} /></label>
      <button className="sw" role="switch" aria-checked={reduceEffects} disabled={pending} onClick={() => run(updateProfile, { reduceEffects: !reduceEffects })}>ลดเอฟเฟกต์กระจก (เครื่องช้า)</button>
    </Glass>
  );
}

export function DangerCard() {
  const [open, setOpen] = useState(false);
  return (
    <Glass className="card stack">
      <h2>ข้อมูลของฉัน</h2>
      <a className="pill" href="/api/export" download>ดาวน์โหลดรายการทั้งหมด (CSV)</a>
      <button className="pill danger" onClick={() => setOpen(true)}>ลบบัญชีและข้อมูลทั้งหมด</button>
      {open && (
        <Modal title="ลบบัญชีและข้อมูลทั้งหมด" onClose={() => setOpen(false)}>
          <ActionForm action={deleteMyAccount} submit="ลบถาวร" cancel={() => setOpen(false)}>
            <p className="sub">รายการ บัญชี บิล กระเป๋า และภาษีจะหายหมด กู้คืนไม่ได้ ดาวน์โหลด CSV ไว้ก่อนถ้ายังอยากเก็บ</p>
            <Field label="พิมพ์คำว่า ลบ เพื่อยืนยัน" name="confirm" />
          </ActionForm>
        </Modal>
      )}
    </Glass>
  );
}
