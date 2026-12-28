"use client";

import { X } from "lucide-react";
import { useId, useState } from "react";
import { addBill, endBill } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { formatBaht } from "@/domain/money";
import { MONTH_OPTIONS } from "@/lib/labels";
import type { DueBill, listBills } from "@/server/bills";
import { DueBills } from "./bills";
import { ActionForm, Card, days, Field, Money, Segments, SelectField, useAction } from "./glass";
import { CardHead, Empty, Row, RowText, Rows } from "./layout";
import type { AccountOption } from "./transactions";

function CheckRow({ checked, onChange, children }: { checked: boolean; onChange: (on: boolean) => void; children: string }) {
  const id = useId();
  return <div className="flex min-h-11 items-center gap-2.5"><Checkbox id={id} checked={checked} onCheckedChange={(v) => onChange(v === true)} /><Label htmlFor={id} className="cursor-pointer text-base text-white">{children}</Label></div>;
}

export function BillsView({ due, bills, accounts, today }: { due: DueBill[]; bills: Awaited<ReturnType<typeof listBills>>; accounts: AccountOption[]; today: string }) {
  const [frequency, setFrequency] = useState<"MONTHLY" | "YEARLY">("MONTHLY");
  const [reserve, setReserve] = useState(true);
  const [foreign, setForeign] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const [run, pending] = useAction();
  const yearly = frequency === "YEARLY";
  const unpaid = due.filter((b) => !b.paid).reduce((s, b) => s + b.amount, 0);
  const money = accounts.filter((a) => a.type !== "CARD");
  return (
    <div className="grid items-start gap-[18px] min-[801px]:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
      <div className="grid gap-[18px]">
        <Card>
          <CardHead title="ต้องจ่ายก่อนเงินออก"><span>ค้างจ่าย {formatBaht(unpaid)} บาท</span></CardHead>
          <Rows><DueBills bills={due} today={today} accounts={accounts} empty="ไม่มีบิลก่อนเงินออก" /></Rows>
        </Card>
        <Card>
          <CardHead title="บิลประจำทั้งหมด" />
          <Rows>
            {!bills.length && <Empty>ยังไม่มีบิล เพิ่มอันแรกจากช่องด้านข้าง</Empty>}
            {bills.map((b) => (
              <Row key={b.id}>
                <RowText title={b.name}>{b.frequency === "YEARLY" ? `ทุกปี วันที่ ${b.dueDay} ${MONTH_OPTIONS[(b.dueMonth ?? 1) - 1].label}` : `ทุกเดือน วันที่ ${b.dueDay}`}, {b.accountLabel}</RowText>
                <b>{formatBaht(b.amount)}</b>
                <Button variant="ghost" size="icon" className="-mr-2.5" aria-label={`เลิกบิล ${b.name}`} disabled={pending} onClick={() => run(endBill, { id: b.id }, { toast: `เลิกบิล ${b.name} แล้ว` })}><X /></Button>
              </Row>
            ))}
          </Rows>
        </Card>
      </div>
      <Card className="grid gap-3.5">
        <h2>เพิ่มบิลประจำ</h2>
        <ActionForm key={formKey} action={addBill} submit="เพิ่มบิล" toast="เพิ่มบิลแล้ว" onDone={() => { setFormKey((k) => k + 1); setFrequency("MONTHLY"); setForeign(false); }} extra={{ frequency }}>
          <Field label="ชื่อบิล" name="name" maxLength={40} />
          <Segments label="จ่ายบ่อยแค่ไหน" value={frequency} onChange={setFrequency} options={[{ value: "MONTHLY", label: "รายเดือน" }, { value: "YEARLY", label: "รายปี" }]} />
          <Money label={foreign ? "ยอดประมาณเป็นบาท" : "ยอดเงิน"} name="amount" />
          <div className="grid grid-cols-2 gap-2.5"><SelectField label="ครบกำหนดวันที่" name="dueDay" options={days} />{yearly && <SelectField label="เดือน" name="dueMonth" options={MONTH_OPTIONS} />}</div>
          <SelectField label="จ่ายด้วย" name="accountId" options={accounts.map((a) => ({ value: a.id, label: a.name }))} />
          <CheckRow checked={foreign} onChange={setForeign}>คิดเงินเป็นสกุลต่างประเทศ</CheckRow>
          {foreign && <div className="grid grid-cols-2 gap-2.5"><Field label="ยอดเดิม" name="originalAmount" inputMode="decimal" /><Field label="สกุลเงิน" name="originalCurrency" defaultValue="USD" maxLength={3} /></div>}
          {yearly && <CheckRow checked={reserve} onChange={setReserve}>ทยอยเก็บเดือนละ 1/12</CheckRow>}
          {yearly && reserve && <SelectField label="เก็บไว้ในบัญชี" name="reserveInAccountId" options={money.map((a) => ({ value: a.id, label: a.name }))} />}
        </ActionForm>
      </Card>
    </div>
  );
}
