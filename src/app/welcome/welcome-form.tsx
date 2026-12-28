"use client";

import { useState } from "react";
import { onboard } from "@/app/actions";
import { ActionForm, days, Field, Money, Select } from "@/components/glass";
import { Icon } from "@/components/icons";
import { ACCOUNT_TYPES } from "@/lib/labels";

type Row = { id: number; type: string; name: string; opening: string };

export function WelcomeForm() {
  const [rows, setRows] = useState<Row[]>([{ id: 1, type: "BANK", name: "บัญชีเงินเดือน", opening: "" }, { id: 2, type: "CARD", name: "บัตรเครดิต", opening: "" }]);
  const set = (id: number, patch: Partial<Row>) => setRows((r) => r.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  return (
    <ActionForm action={onboard} submit="เริ่มใช้งาน" extra={{ accounts: rows.map(({ type, name, opening }) => ({ type, name: name || ACCOUNT_TYPES[type as "BANK"], opening })) }}>
      <h1>เริ่มใช้ Broke By Me</h1>
      <Field label="ให้เรียกว่าอะไร" name="displayName" maxLength={40} />
      <div className="two">
        <Money label="เงินเดือนก่อนหัก" name="grossSalary" />
        <Select label="เงินออกทุกวันที่" name="payDay" options={days} defaultValue={25} />
      </div>
      <p className="sub">มีกี่บัญชี กี่บัตร ใส่ได้หมด ใช้ชื่อเล่น ไม่ต้องใส่เลขบัญชี</p>
      <div className="stack" style={{ gap: 10 }}>
        {rows.map((r) => (
          <div className="ob" key={r.id}>
            <input className="field" aria-label="ชื่อเล่นบัญชี" placeholder="ชื่อเล่น" maxLength={40} value={r.name} onChange={(e) => set(r.id, { name: e.target.value })} autoComplete="off" />
            <select className="field" aria-label="ประเภท" value={r.type} onChange={(e) => set(r.id, { type: e.target.value })}>{Object.entries(ACCOUNT_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
            <input className="field" aria-label={r.type === "CARD" ? "ยอดค้าง" : "ยอดเงิน"} placeholder={r.type === "CARD" ? "ยอดค้าง" : "ยอดเงิน"} inputMode="decimal" value={r.opening} onChange={(e) => set(r.id, { opening: e.target.value })} autoComplete="off" />
            <button type="button" className="x" aria-label="ลบแถวนี้" disabled={rows.length === 1} onClick={() => setRows((x) => x.filter((y) => y.id !== r.id))}><Icon name="x" /></button>
          </div>
        ))}
      </div>
      <button type="button" className="pill" onClick={() => setRows((r) => [...r, { id: Math.max(...r.map((x) => x.id)) + 1, type: "BANK", name: "", opening: "" }])}>เพิ่มอีกบัญชี</button>
    </ActionForm>
  );
}
