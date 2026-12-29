"use client";

import { Check, Pencil } from "lucide-react";
import { useState } from "react";
import { payBill, unpayBill } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { thaiDay } from "@/domain/cycle";
import { formatBaht } from "@/domain/money";
import { plain } from "@/lib/labels";
import { cn } from "@/lib/utils";
import type { DueBill } from "@/server/bills";
import { ActionForm, Modal, Money, SelectField, useAction } from "./glass";
import { Empty, Row, RowText } from "./layout";
import type { AccountOption } from "./transactions";

export function DueBills({ bills, today, accounts, empty }: { bills: DueBill[]; today: string; accounts: AccountOption[]; empty: string }) {
  const [run, pending] = useAction();
  const [exact, setExact] = useState<DueBill | null>(null);
  if (!bills.length) return <Empty>{empty}</Empty>;
  const toggle = (b: DueBill) => {
    const which = { billId: b.billId, dueDate: b.dueDate };
    if (b.paid) run(unpayBill, which, { toast: `ยกเลิกการจ่าย ${b.name}` });
    else if (b.original) setExact(b); // สกุลเงินต่างประเทศ ต้องใส่ยอดบาทที่ถูกตัดจริง
    else run(payBill, which, { toast: b.installment && b.installment.no === b.installment.of ? `จ่าย ${b.name} งวดสุดท้ายแล้ว` : `จ่าย ${b.name} แล้ว`, undo: () => () => unpayBill(which) });
  };
  return (
    <>
      {bills.map((b) => (
        <Row key={b.billId + b.dueDate}>
          <button aria-pressed={b.paid} disabled={pending} aria-label={`จ่าย ${b.name} แล้ว`} onClick={() => toggle(b)} className={cn("grid size-11 flex-none cursor-pointer place-items-center rounded-full", b.paid ? "bg-lime text-ink" : "bg-black/25 text-transparent inset-ring-[1.5px] inset-ring-white/55 hover:text-white/60")}><Check className="size-5" /></button>
          <RowText title={<span className={cn(b.paid && "line-through opacity-75")}>{b.name}</span>}>
            {!b.paid && b.dueDate < today ? <span className="text-destructive">เลยกำหนด {thaiDay(b.dueDate)}</span> : thaiDay(b.dueDate)}, {b.accountLabel}{b.installment && `, งวด ${b.installment.no}/${b.installment.of}`}{b.reserved > 0 && `, เก็บไว้แล้ว ${formatBaht(b.reserved)}`}{b.original && `, ${b.original}`}
          </RowText>
          <b>{b.original && !b.paid && "≈ "}{formatBaht(b.amount)}</b>
          {!b.paid && <Button variant="ghost" size="icon" className="-mr-2.5" aria-label={`จ่าย ${b.name} ด้วยยอดอื่น`} onClick={() => setExact(b)}><Pencil className="size-[18px]" /></Button>}
        </Row>
      ))}
      {exact && (
        <Modal title={"จ่าย " + exact.name} onClose={() => setExact(null)}>
          <ActionForm action={payBill} extra={{ billId: exact.billId, dueDate: exact.dueDate }} submit="จ่ายแล้ว" cancel={() => setExact(null)} toast={`จ่าย ${exact.name} แล้ว`} onDone={() => setExact(null)}>
            <Money label={exact.original ? `ยอดบาทที่ถูกตัดจริง (${exact.original})` : "ยอดที่จ่ายจริง"} name="amount" defaultValue={plain(exact.amount)} />
            <SelectField label="จ่ายด้วย" name="accountId" defaultValue={exact.accountId} options={accounts.map((a) => ({ value: a.id, label: a.name }))} />
          </ActionForm>
        </Modal>
      )}
    </>
  );
}
