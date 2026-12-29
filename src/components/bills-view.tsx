"use client";

import { Pencil, X } from "lucide-react";
import { useId, useState } from "react";
import { addBill, editBill, endBill } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { thaiDay, thaiMonth } from "@/domain/cycle";
import { CURRENCIES, toThb, type Rate } from "@/domain/currency";
import { formatBaht, parseBaht } from "@/domain/money";
import { MONTH_OPTIONS, plain } from "@/lib/labels";
import type { DueBill, listBills } from "@/server/bills";
import { DueBills } from "./bills";
import { ActionForm, Card, days, Field, Modal, Money, Segments, SelectField, useAction } from "./glass";
import { CardHead, Empty, Row, RowText, Rows } from "./layout";
import type { AccountOption } from "./transactions";

type BillAccount = AccountOption & { isPrimary: boolean };

function CheckRow({ checked, onChange, children }: { checked: boolean; onChange: (on: boolean) => void; children: string }) {
  const id = useId();
  return <div className="flex min-h-11 items-center gap-2.5"><Checkbox id={id} checked={checked} onCheckedChange={(v) => onChange(v === true)} /><Label htmlFor={id} className="cursor-pointer text-base text-white">{children}</Label></div>;
}

type BillItem = Awaited<ReturnType<typeof listBills>>[number];

/** ใส่ยอดต่างประเทศ แล้วแอพคิดบาทให้ เว้นแต่ไม่มีเรทหรือเลือกกำหนดเอง */
function ForeignAmount({ bill, rates }: { bill?: BillItem; rates: Rate[] }) {
  const [amount, setAmount] = useState(bill?.originalAmount ?? "");
  const [currency, setCurrency] = useState(bill?.originalCurrency || "USD");
  const [own, setOwn] = useState(Boolean(bill?.originalAmount) && !bill!.autoRate);
  const rate = rates.find((r) => r.currency === currency);
  const baht = rate && /^\d{1,10}(\.\d{1,2})?$/.test(amount.trim()) ? toThb(amount, rate.thb) : 0;
  const options = CURRENCIES.map((c) => ({ value: c.code as string, label: `${c.code} ${c.name}` }));
  if (!options.some((o) => o.value === currency)) options.push({ value: currency, label: currency });
  return (
    <>
      <div className="grid grid-cols-2 gap-2.5"><Field label="ยอดเงิน" name="originalAmount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} /><SelectField label="สกุลเงิน" name="originalCurrency" value={currency} onChange={(v) => v && setCurrency(v)} options={options} /></div>
      {rate && !own && <p className="text-sm text-soft" aria-live="polite">{baht > 0 && <b className="mr-1.5 text-base text-white">≈ {formatBaht(baht)} บาท</b>}1 {currency} = {rate.thb.toFixed(rate.thb < 1 ? 4 : 2)} บาท ({thaiDay(rate.asOf)}) ปรับตามเรททุกวัน</p>}
      {rate ? <CheckRow checked={own} onChange={setOwn}>กำหนดยอดบาทเอง</CheckRow> : <p className="text-sm text-soft">ยังไม่มีเรท {currency} ใส่ยอดบาทเองก่อน</p>}
      {(own || !rate) && <Money label="ยอดประมาณเป็นบาท" name="amount" defaultValue={bill && plain(bill.amount)} />}
    </>
  );
}

/** ผ่อนเป็นงวด ใส่ยอดต่องวด */
function PlanFields({ bill }: { bill?: BillItem }) {
  const [amount, setAmount] = useState(bill ? plain(bill.amount) : "");
  const [total, setTotal] = useState(bill?.plan ? String(bill.plan.of) : "");
  const [before, setBefore] = useState(bill?.plan?.before ? String(bill.plan.before) : "");
  const each = parseBaht(amount), left = Number(total) - Number(before);
  return (
    <>
      <Money label="งวดละ" name="amount" value={amount} onChange={(e) => setAmount(e.target.value)} />
      <div className="grid grid-cols-2 gap-2.5"><Field label="ผ่อนทั้งหมดกี่งวด" name="installments" inputMode="numeric" value={total} onChange={(e) => setTotal(e.target.value)} /><Field label="จ่ายไปแล้วกี่งวด" name="installmentsPaid" inputMode="numeric" placeholder="0" value={before} onChange={(e) => setBefore(e.target.value)} /></div>
      {!bill && each !== null && left > 0 && <p className="text-sm text-soft" aria-live="polite">เหลือ {left} งวด รวม <b className="text-base text-white">{formatBaht(each * left)}</b> บาท</p>}
    </>
  );
}

/** ใช้ทั้งเพิ่มและแก้ไข */
function BillForm({ bill, accounts, rates, onDone, onCancel }: { bill?: BillItem; accounts: BillAccount[]; rates: Rate[]; onDone: () => void; onCancel?: () => void }) {
  const [frequency, setFrequency] = useState<"MONTHLY" | "YEARLY" | "PLAN">(bill?.plan ? "PLAN" : (bill?.frequency ?? "MONTHLY"));
  const [reserve, setReserve] = useState(true);
  const [foreign, setForeign] = useState(Boolean(bill?.originalAmount));
  const yearly = frequency === "YEARLY";
  const plan = frequency === "PLAN";
  const money = accounts.filter((a) => a.type !== "CARD");
  const primary = accounts.find((a) => a.isPrimary);
  const others = accounts.filter((a) => !a.isPrimary).sort((a, b) => Number(b.type === "CARD") - Number(a.type === "CARD"));
  const [other, setOther] = useState(others.some((a) => a.id === bill?.accountId));
  return (
    <ActionForm action={bill ? editBill : addBill} extra={bill ? { id: bill.id } : { frequency: plan ? "MONTHLY" : frequency }} submit={bill ? "บันทึก" : "เพิ่มบิล"} toast={bill ? "แก้บิลแล้ว" : "เพิ่มบิลแล้ว"} cancel={onCancel} onDone={onDone}>
      <Field label="ชื่อบิล" name="name" maxLength={40} defaultValue={bill?.name} />
      {!bill && <Segments label="จ่ายบ่อยแค่ไหน" value={frequency} onChange={setFrequency} options={[{ value: "MONTHLY", label: "รายเดือน" }, { value: "YEARLY", label: "รายปี" }, { value: "PLAN", label: "ผ่อนเป็นงวด" }]} />}
      {plan ? <PlanFields bill={bill} /> : foreign ? <ForeignAmount bill={bill} rates={rates} /> : <Money label="ยอดเงิน" name="amount" defaultValue={bill && plain(bill.amount)} />}
      {!plan && <CheckRow checked={foreign} onChange={setForeign}>คิดเงินเป็นสกุลต่างประเทศ</CheckRow>}
      <div className="grid grid-cols-2 gap-2.5"><SelectField label="ครบกำหนดวันที่" name="dueDay" options={days} defaultValue={bill?.dueDay} />{yearly && <SelectField label="เดือน" name="dueMonth" options={MONTH_OPTIONS} defaultValue={bill?.dueMonth ?? undefined} />}</div>
      {!other && <p className="text-sm text-soft">จ่ายจากบัญชีหลัก ({primary?.name})</p>}
      {others.length > 0 && <CheckRow checked={other} onChange={setOther}>จ่ายด้วยบัตรหรือบัญชีอื่น</CheckRow>}
      {other && <SelectField label="จ่ายด้วย" name="accountId" options={others.map((a) => ({ value: a.id, label: a.name }))} defaultValue={bill?.accountId && bill.accountId !== primary?.id ? bill.accountId : undefined} />}
      {!bill && yearly && <CheckRow checked={reserve} onChange={setReserve}>ทยอยเก็บเดือนละ 1/12</CheckRow>}
      {!bill && yearly && reserve && <SelectField label="เก็บไว้ในบัญชี" name="reserveInAccountId" defaultValue={primary?.id} options={money.map((a) => ({ value: a.id, label: a.name }))} />}
      {bill && <p className="text-sm text-soft">มีผลกับงวดที่ยังไม่จ่าย รายการที่จ่ายไปแล้วไม่เปลี่ยน</p>}
    </ActionForm>
  );
}

export function BillsView({ due, bills, accounts, rates, today }: { due: DueBill[]; bills: BillItem[]; accounts: BillAccount[]; rates: Rate[]; today: string }) {
  const [editing, setEditing] = useState<BillItem | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [run, pending] = useAction();
  const unpaid = due.filter((b) => !b.paid).reduce((s, b) => s + b.amount, 0);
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
                <RowText title={b.name}>{b.frequency === "YEARLY" ? `ทุกปี วันที่ ${b.dueDay} ${MONTH_OPTIONS[(b.dueMonth ?? 1) - 1].label}` : `ทุกเดือน วันที่ ${b.dueDay}`}, {b.accountLabel}{b.plan && <><br />เหลือ {b.plan.left} จาก {b.plan.of} งวด อีก {formatBaht(b.amount * b.plan.left)} บาท หมด {thaiMonth(b.plan.last)}</>}</RowText>
                {b.originalAmount && <span className="text-sm text-soft">{b.originalAmount} {b.originalCurrency}</span>}
                <b>{b.originalAmount && "≈ "}{formatBaht(b.amount)}</b>
                <div className="-mr-2.5 flex">
                  <Button variant="ghost" size="icon" aria-label={`แก้ไขบิล ${b.name}`} onClick={() => setEditing(b)}><Pencil className="size-[18px]" /></Button>
                  <Button variant="ghost" size="icon" aria-label={`เลิกบิล ${b.name}`} disabled={pending} onClick={() => run(endBill, { id: b.id }, { toast: `เลิกบิล ${b.name} แล้ว` })}><X /></Button>
                </div>
              </Row>
            ))}
          </Rows>
        </Card>
      </div>
      <Card className="grid gap-3.5">
        <h2>เพิ่มบิลประจำ</h2>
        <BillForm key={formKey} accounts={accounts} rates={rates} onDone={() => setFormKey((k) => k + 1)} />
      </Card>
      {editing && <Modal title="แก้ไขบิล" onClose={() => setEditing(null)}><BillForm bill={editing} accounts={accounts} rates={rates} onDone={() => setEditing(null)} onCancel={() => setEditing(null)} /></Modal>}
    </div>
  );
}
