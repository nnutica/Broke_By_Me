"use client";

import { X } from "lucide-react";
import { useRef, useState } from "react";
import { deleteMyAccount, removeAvatar, removeSalary, saveAvatar, savePassword, setPayDay, setPrimaryAccount, setSalary, updateProfile } from "@/app/actions";
import { Button, buttonVariants } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { thaiMonth } from "@/domain/cycle";
import { formatBaht } from "@/domain/money";
import type { SalaryPeriod } from "@/domain/tax/salary";
import { authClient } from "@/lib/auth-client";
import { cropAvatar, type Crop } from "@/lib/avatar-image";
import { BACKGROUNDS, OWN } from "@/lib/backgrounds";
import { MONTH_OPTIONS, PASSWORD_MIN } from "@/lib/labels";
import { clearBackground, saveBackground } from "@/lib/own-background";
import { cn } from "@/lib/utils";
import { AvatarCrop } from "./avatar-crop";
import { ActionForm, Card, days, Field, Modal, Money, notify, SelectField, SwitchRow, useAction } from "./glass";
import { CardHead, Row, RowText, Rows } from "./layout";
import { UserAvatar } from "./user-avatar";

const NOT_IMAGE = "เปิดรูปนี้ไม่ได้ ลองไฟล์ JPG หรือ PNG";

/** ปุ่มเลือกไฟล์รูป เลือกไฟล์เดิมซ้ำได้ */
function PickImage({ label, disabled, onPick, className, children }: { label: string; disabled?: boolean; onPick: (f: File) => void; className: string; children: React.ReactNode }) {
  return (
    <label className={cn("cursor-pointer has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-lime", disabled && "opacity-60", className)}>
      <input type="file" accept="image/*" aria-label={label} className="sr-only" disabled={disabled} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) onPick(f); }} />
      {children}
    </label>
  );
}

export function ProfileCard({ name, email, avatarId, canUpload }: { name: string; email: string; avatarId: string | null; canUpload: boolean }) {
  const [run, pending] = useAction();
  const [image, setImage] = useState<ImageBitmap | null>(null);
  const pick = (file: File) => createImageBitmap(file).then(setImage, () => notify(NOT_IMAGE));
  const upload = async (crop: Crop) => {
    const form = new FormData();
    form.set("file", await cropAvatar(image!, crop), "avatar");
    run(() => saveAvatar(form), {}, { toast: "เปลี่ยนรูปโปรไฟล์แล้ว", onDone: () => setImage(null) });
  };
  return (
    <Card className="grid gap-3.5">
      <h2>โปรไฟล์</h2>
      <div className="flex flex-wrap items-center gap-4">
        <UserAvatar name={name} version={avatarId} className="size-[72px] [&>[data-slot=avatar-fallback]]:text-3xl" />
        {canUpload ? (
          <div className="flex flex-wrap gap-2">
            <PickImage label="เลือกรูปโปรไฟล์" disabled={pending} onPick={pick} className={buttonVariants({ variant: "secondary" })}>{pending ? "กำลังบันทึก" : avatarId ? "เปลี่ยนรูป" : "ใส่รูป"}</PickImage>
            {avatarId && <Button variant="destructive" disabled={pending} onClick={() => run(removeAvatar, {}, { toast: "ลบรูปโปรไฟล์แล้ว" })}>ลบรูป</Button>}
          </div>
        ) : <p className="flex-1 text-sm text-soft">ใส่รูปได้เมื่อเจ้าของแอพตั้งค่าที่เก็บรูปแล้ว</p>}
      </div>
      <ActionForm action={updateProfile} submit="บันทึกชื่อ" toast="บันทึกชื่อแล้ว"><Field label="ชื่อที่ให้เรียก" name="displayName" defaultValue={name} maxLength={40} /></ActionForm>
      <CardHead title={<span className="text-sm font-normal wrap-anywhere text-soft">{email}</span>}><Button variant="secondary" onClick={async () => { await authClient.signOut(); location.href = "/login"; }}>ออกจากระบบ</Button></CardHead>
      {image && <AvatarCrop image={image} pending={pending} onSave={upload} onClose={() => setImage(null)} />}
    </Card>
  );
}

export function SignInCard({ email, password, google, googleReady }: { email: string; password: boolean; google: boolean; googleReady: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <Card>
      <CardHead title="วิธีเข้าใช้" />
      <Rows>
        <Row><RowText title="รหัสผ่าน">{password ? "ตั้งไว้แล้ว" : "ยังไม่ได้ตั้ง"}</RowText><Button variant="secondary" onClick={() => setOpen(true)}>{password ? "เปลี่ยน" : "ตั้งรหัสผ่าน"}</Button></Row>
        {googleReady && <Row><RowText title="Google">{google ? "เชื่อมแล้ว" : "จะเชื่อมให้เองเมื่อเข้าด้วย Google อีเมลเดียวกัน"}</RowText></Row>}
      </Rows>
      {open && (
        <Modal title={password ? "เปลี่ยนรหัสผ่าน" : "ตั้งรหัสผ่าน"} onClose={() => setOpen(false)}>
          <ActionForm action={savePassword} submit="บันทึกรหัสผ่าน" cancel={() => setOpen(false)} toast="บันทึกรหัสผ่านแล้ว" onDone={() => setOpen(false)}>
            <input type="email" autoComplete="username" value={email} readOnly hidden />
            {password && <Field label="รหัสผ่านปัจจุบัน" name="current" type="password" autoComplete="current-password" />}
            <Field label={`รหัสผ่านใหม่ (อย่างน้อย ${PASSWORD_MIN} ตัว)`} name="password" type="password" autoComplete="new-password" />
            {password && <p className="text-sm text-soft">เครื่องอื่นที่เข้าค้างไว้จะถูกออกจากระบบ</p>}
          </ActionForm>
        </Modal>
      )}
    </Card>
  );
}

export function PayDayCard({ payDay }: { payDay: number }) {
  return (
    <Card className="grid gap-3.5">
      <h2>วันเงินเดือนออก</h2>
      <ActionForm action={setPayDay} submit="เปลี่ยนวัน" toast="เปลี่ยนวันเงินเดือนแล้ว"><SelectField key={payDay} label="เงินออกทุกวันที่" name="payDay" options={days} defaultValue={payDay} /></ActionForm>
    </Card>
  );
}

export function PrimaryAccountSelect({ accounts }: { accounts: { id: string; name: string; isPrimary: boolean }[] }) {
  const [run] = useAction();
  const current = accounts.find((a) => a.isPrimary)?.id;
  return (
    <div className="grid gap-1.5">
      <SelectField label="บัญชีหลัก" value={current} onChange={(id) => id && id !== current && run(setPrimaryAccount, { id }, { toast: "เปลี่ยนบัญชีหลักแล้ว" })} options={accounts.map((a) => ({ value: a.id, label: a.name }))} />
      <p className="text-sm text-soft">บิลจะจ่ายจากบัญชีนี้ ยกเว้นบิลที่เลือกบัตรหรือบัญชีอื่นไว้</p>
    </div>
  );
}

export function SalaryCard({ salaries, today }: { salaries: (SalaryPeriod & { id: string })[]; today: string }) {
  const [adding, setAdding] = useState(false);
  const [run, pending] = useAction();
  const year = Number(today.slice(0, 4)) + 543;
  return (
    <Card>
      <CardHead title="เงินเดือน"><Button variant="secondary" onClick={() => setAdding(true)}>เงินเดือนเปลี่ยน</Button></CardHead>
      <Rows>
        {salaries.toReversed().map((s) => (
          <Row key={s.id}>
            <RowText title={`เริ่ม ${thaiMonth(s.effectiveMonth)}`}>{s.employer ? s.employer + ", " : ""}รับจริง {formatBaht(s.gross - s.sso - s.withholding - s.provident)}</RowText>
            <b>{formatBaht(s.gross)}</b>
            <Button variant="ghost" size="icon" className="-mr-2.5" aria-label={`ลบเงินเดือน ${thaiMonth(s.effectiveMonth)}`} disabled={pending} onClick={() => run(removeSalary, { id: s.id }, { toast: "ลบแล้ว" })}><X /></Button>
          </Row>
        ))}
      </Rows>
      <p className="text-sm text-soft">ใส่ย้อนหลังได้ทุกช่วง ภาษีทั้งปีจะคิดตามเดือนที่ได้จริง</p>
      {adding && (
        <Modal title="เงินเดือนเปลี่ยน" onClose={() => setAdding(false)}>
          <ActionForm action={setSalary} submit="บันทึก" cancel={() => setAdding(false)} toast="บันทึกเงินเดือนแล้ว" onDone={() => setAdding(false)} transform={(v) => ({ ...v, month: `${Number(v.y) - 543}-${String(v.m).padStart(2, "0")}` })}>
            <p className="text-sm text-soft">เดือนก่อนหน้ายังเป็นยอดเดิม ช่วงที่ไม่มีเงินเดือนให้ใส่ช่วงใหม่ตอนเริ่มงาน</p>
            <div className="grid grid-cols-2 gap-2.5">
              <SelectField label="เริ่มเดือน" name="m" defaultValue={Number(today.slice(5, 7))} options={MONTH_OPTIONS} />
              <SelectField label="ปี" name="y" defaultValue={year} options={[1, 0, -1, -2, -3].map((d) => ({ value: year + d, label: String(year + d) }))} />
            </div>
            <Money label="เงินเดือนก่อนหัก" name="gross" />
            <Field label="ที่ทำงาน (ไม่ใส่ก็ได้)" name="employer" maxLength={40} />
            <div className="grid grid-cols-2 gap-2.5"><Money label="ประกันสังคม" name="sso" placeholder="0" /><Money label="ภาษีหัก ณ ที่จ่าย" name="withholding" placeholder="0" /></div>
            <Money label="กองทุนสำรองเลี้ยงชีพ" name="provident" placeholder="0" />
          </ActionForm>
        </Modal>
      )}
    </Card>
  );
}

const tile = "relative grid h-[84px] w-[132px] items-end rounded-2xl bg-black/30 bg-cover bg-center px-3 py-2 text-left text-sm inset-ring inset-ring-white/35 text-shadow-[0_1px_6px_#000]";
const picked = "ring-3 ring-lime";

export function LookCard({ background, tint, reduceEffects }: { background: string; tint: number; reduceEffects: boolean }) {
  const [run, pending] = useAction();
  const [value, setValue] = useState(tint);
  const [seen, setSeen] = useState(tint);
  const [busy, setBusy] = useState(false);
  const saved = useRef(tint);
  if (seen !== tint) { setSeen(tint); setValue(tint); } // ค่าจาก server เปลี่ยน เช่น เลือกรูปใหม่
  const own = async (file: File) => {
    setBusy(true);
    try { run(updateProfile, { background: OWN, glassTint: await saveBackground(file) }, { toast: "เปลี่ยนพื้นหลังแล้ว" }); }
    catch { notify(NOT_IMAGE); }
    setBusy(false);
  };
  return (
    <Card className="grid gap-3.5">
      <h2>หน้าตา</h2>
      <div className="flex flex-wrap gap-3" role="group" aria-label="รูปพื้นหลัง">
        {BACKGROUNDS.map((b) => (
          <button key={b.key} className={cn(tile, "cursor-pointer", background === b.key && picked)} style={{ backgroundImage: `url(${b.src})` }} aria-pressed={background === b.key} disabled={pending} onClick={() => run(updateProfile, { background: b.key, glassTint: b.tint }, { onDone: () => void clearBackground().catch(() => {}) })}>{b.name}</button>
        ))}
        <PickImage label="เลือกรูปพื้นหลังของตัวเอง" disabled={busy} onPick={own} className={cn(tile, background === OWN && picked)}>{busy ? "กำลังใส่รูป" : "รูปของตัวเอง"}</PickImage>
      </div>
      <p className="text-sm text-soft">รูปของตัวเองอยู่ในเบราว์เซอร์นี้เท่านั้น เปิดเครื่องอื่นจะเห็นรูปแรกของแอพ</p>
      <div>
        <span className="text-sm text-soft">ความเข้มกระจก</span>
        <Slider aria-label="ความเข้มกระจก" min={15} max={90} value={[value]} onValueChange={([v]) => { setValue(v); document.documentElement.style.setProperty("--tint", String(v / 100)); }} onValueCommit={([v]) => { if (v !== saved.current) { saved.current = v; run(updateProfile, { glassTint: v }, { onDone: () => document.documentElement.style.removeProperty("--tint") }); } }} />
      </div>
      <SwitchRow checked={reduceEffects} disabled={pending} onCheckedChange={(on) => run(updateProfile, { reduceEffects: on })}>ลดเอฟเฟกต์กระจก (เครื่องช้า)</SwitchRow>
    </Card>
  );
}

export function DangerCard() {
  const [open, setOpen] = useState(false);
  return (
    <Card className="grid gap-3.5">
      <h2>ข้อมูลของฉัน</h2>
      <a className={buttonVariants({ variant: "secondary" })} href="/api/export" download>ดาวน์โหลดรายการทั้งหมด (CSV)</a>
      <Button variant="destructive" onClick={() => setOpen(true)}>ลบบัญชีและข้อมูลทั้งหมด</Button>
      {open && (
        <Modal title="ลบบัญชีและข้อมูลทั้งหมด" onClose={() => setOpen(false)}>
          <ActionForm action={deleteMyAccount} submit="ลบถาวร" cancel={() => setOpen(false)}>
            <p className="text-sm text-soft">รายการ บัญชี บิล กระเป๋า ภาษี และรูปโปรไฟล์จะหายหมด กู้คืนไม่ได้ ดาวน์โหลด CSV ไว้ก่อนถ้ายังอยากเก็บ</p>
            <Field label="พิมพ์คำว่า ลบ เพื่อยืนยัน" name="confirm" />
          </ActionForm>
        </Modal>
      )}
    </Card>
  );
}
