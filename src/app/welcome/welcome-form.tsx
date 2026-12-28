"use client";

import { X } from "lucide-react";
import { useState } from "react";
import { onboard } from "@/app/actions";
import { ActionForm, days, Field, Money, SelectField } from "@/components/glass";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ACCOUNT_TYPES } from "@/lib/labels";

type Row = { id: number; type: string; name: string; opening: string };

export function WelcomeForm() {
  const [rows, setRows] = useState<Row[]>([{ id: 1, type: "BANK", name: "บัญชีเงินเดือน", opening: "" }, { id: 2, type: "CARD", name: "บัตรเครดิต", opening: "" }]);
  const set = (id: number, patch: Partial<Row>) => setRows((r) => r.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  return (
    <ActionForm action={onboard} submit="เริ่มใช้งาน" extra={{ accounts: rows.map(({ type, name, opening }) => ({ type, name: name || ACCOUNT_TYPES[type as "BANK"], opening })) }}>
      <h1>เริ่มใช้ Broke By Me</h1>
      <Field label="ให้เรียกว่าอะไร" name="displayName" maxLength={40} />
      <div className="grid grid-cols-2 gap-2.5">
        <Money label="เงินเดือนก่อนหัก" name="grossSalary" />
        <SelectField label="เงินออกทุกวันที่" name="payDay" options={days} defaultValue={25} />
      </div>
      <p className="text-sm text-soft">มีกี่บัญชี กี่บัตร ใส่ได้หมด ใช้ชื่อเล่น ไม่ต้องใส่เลขบัญชี</p>
      <div className="grid gap-2.5">
        {rows.map((r) => (
          <div className="grid grid-cols-[1fr_1fr_44px] items-center gap-2 md:grid-cols-[1.3fr_1.1fr_1fr_44px]" key={r.id}>
            <Input className="max-md:col-span-3" aria-label="ชื่อเล่นบัญชี" placeholder="ชื่อเล่น" maxLength={40} value={r.name} onChange={(e) => set(r.id, { name: e.target.value })} autoComplete="off" />
            <SelectField aria-label="ประเภท" value={r.type} onChange={(type) => set(r.id, { type })} options={Object.entries(ACCOUNT_TYPES).map(([value, label]) => ({ value, label }))} />
            <Input aria-label={r.type === "CARD" ? "ยอดค้าง" : "ยอดเงิน"} placeholder={r.type === "CARD" ? "ยอดค้าง" : "ยอดเงิน"} inputMode="decimal" value={r.opening} onChange={(e) => set(r.id, { opening: e.target.value })} autoComplete="off" />
            <Button type="button" variant="ghost" size="icon" aria-label="ลบแถวนี้" disabled={rows.length === 1} onClick={() => setRows((x) => x.filter((y) => y.id !== r.id))}><X /></Button>
          </div>
        ))}
      </div>
      <Button type="button" variant="secondary" onClick={() => setRows((r) => [...r, { id: Math.max(...r.map((x) => x.id)) + 1, type: "BANK", name: "", opening: "" }])}>เพิ่มอีกบัญชี</Button>
    </ActionForm>
  );
}
