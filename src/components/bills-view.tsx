"use client";

import { useState } from "react";
import { addBill, endBill } from "@/app/actions";
import { formatBaht } from "@/domain/money";
import { MONTH_OPTIONS } from "@/lib/labels";
import type { DueBill, listBills } from "@/server/bills";
import { DueBills } from "./bills";
import { ActionForm, days, Field, Glass, Money, Select, useAction } from "./glass";
import { Icon } from "./icons";
import type { AccountOption } from "./transactions";

export function BillsView({ due, bills, accounts, today }: { due: DueBill[]; bills: Awaited<ReturnType<typeof listBills>>; accounts: AccountOption[]; today: string }) {
  const [yearly, setYearly] = useState(false);
  const [reserve, setReserve] = useState(true);
  const [foreign, setForeign] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const [run, pending] = useAction();
  const unpaid = due.filter((b) => !b.paid).reduce((s, b) => s + b.amount, 0);
  const money = accounts.filter((a) => a.type !== "CARD");
  return (
    <div className="split">
      <div className="stack" style={{ gap: 18 }}>
        <Glass className="card"><div className="head"><h2>ต้องจ่ายก่อนเงินออก</h2><span>ค้างจ่าย {formatBaht(unpaid)} บาท</span></div><div><DueBills bills={due} today={today} accounts={accounts} empty="ไม่มีบิลก่อนเงินออก" /></div></Glass>
        <Glass className="card"><div className="head"><h2>บิลประจำทั้งหมด</h2></div>
          <div>
            {!bills.length && <p className="sub" style={{ padding: "14px 0" }}>ยังไม่มีบิล เพิ่มอันแรกจากช่องด้านข้าง</p>}
            {bills.map((b) => (
              <div className="row" key={b.id}>
                <div className="n"><span>{b.name}</span><small>{b.frequency === "YEARLY" ? `ทุกปี วันที่ ${b.dueDay} ${MONTH_OPTIONS[(b.dueMonth ?? 1) - 1].label}` : `ทุกเดือน วันที่ ${b.dueDay}`}, {b.accountLabel}</small></div>
                <b>{formatBaht(b.amount)}</b>
                <button className="x" aria-label={`เลิกบิล ${b.name}`} disabled={pending} onClick={() => run(endBill, { id: b.id }, { toast: `เลิกบิล ${b.name} แล้ว` })}><Icon name="x" /></button>
              </div>
            ))}
          </div>
        </Glass>
      </div>
      <Glass className="card stack">
        <h2>เพิ่มบิลประจำ</h2>
        <ActionForm key={formKey} action={addBill} submit="เพิ่มบิล" toast="เพิ่มบิลแล้ว" onDone={() => { setFormKey((k) => k + 1); setYearly(false); setForeign(false); }} extra={{ frequency: yearly ? "YEARLY" : "MONTHLY" }}>
          <Field label="ชื่อบิล" name="name" maxLength={40} />
          <div className="seg"><button type="button" className="pill" aria-pressed={!yearly} onClick={() => setYearly(false)}>รายเดือน</button><button type="button" className="pill" aria-pressed={yearly} onClick={() => setYearly(true)}>รายปี</button></div>
          <Money label={foreign ? "ยอดประมาณเป็นบาท" : "ยอดเงิน"} name="amount" />
          <div className="two"><Select label="ครบกำหนดวันที่" name="dueDay" options={days} />{yearly && <Select label="เดือน" name="dueMonth" options={MONTH_OPTIONS} />}</div>
          <Select label="จ่ายด้วย" name="accountId" options={accounts.map((a) => ({ value: a.id, label: a.name }))} />
          <label className="check"><input type="checkbox" checked={foreign} onChange={(e) => setForeign(e.target.checked)} />คิดเงินเป็นสกุลต่างประเทศ</label>
          {foreign && <div className="two"><Field label="ยอดเดิม" name="originalAmount" inputMode="decimal" /><Field label="สกุลเงิน" name="originalCurrency" defaultValue="USD" maxLength={3} /></div>}
          {yearly && <label className="check"><input type="checkbox" checked={reserve} onChange={(e) => setReserve(e.target.checked)} />ทยอยเก็บเดือนละ 1/12</label>}
          {yearly && reserve && <Select label="เก็บไว้ในบัญชี" name="reserveInAccountId" options={money.map((a) => ({ value: a.id, label: a.name }))} />}
        </ActionForm>
      </Glass>
    </div>
  );
}
