"use client";

import { useState } from "react";
import { payBill, unpayBill } from "@/app/actions";
import { thaiDay } from "@/domain/cycle";
import { formatBaht } from "@/domain/money";
import { plain } from "@/lib/labels";
import type { DueBill } from "@/server/bills";
import { ActionForm, Modal, Money, Select, useAction } from "./glass";
import { Icon } from "./icons";
import type { AccountOption } from "./transactions";

export function DueBills({ bills, today, accounts, empty }: { bills: DueBill[]; today: string; accounts: AccountOption[]; empty: string }) {
  const [run, pending] = useAction();
  const [exact, setExact] = useState<DueBill | null>(null);
  if (!bills.length) return <p className="sub" style={{ padding: "14px 0" }}>{empty}</p>;
  const toggle = (b: DueBill) => {
    const which = { billId: b.billId, dueDate: b.dueDate };
    if (b.paid) run(unpayBill, which, { toast: `ยกเลิกการจ่าย ${b.name}` });
    else if (b.original) setExact(b); // สกุลเงินต่างประเทศ ต้องใส่ยอดบาทที่ถูกตัดจริง
    else run(payBill, which, { toast: `จ่าย ${b.name} แล้ว`, undo: () => () => unpayBill(which) });
  };
  return (
    <>
      {bills.map((b) => (
        <div className={"row " + (b.paid ? "paid" : "")} key={b.billId + b.dueDate}>
          <button className="tick" aria-pressed={b.paid} disabled={pending} aria-label={`จ่าย ${b.name} แล้ว`} onClick={() => toggle(b)}><Icon name="ok" /></button>
          <div className="n">
            <span>{b.name}</span>
            <small>{!b.paid && b.dueDate < today ? <em className="error" style={{ fontStyle: "normal" }}>เลยกำหนด {thaiDay(b.dueDate)}</em> : thaiDay(b.dueDate)}, {b.accountLabel}{b.reserved > 0 && `, เก็บไว้แล้ว ${formatBaht(b.reserved)}`}</small>
          </div>
          <b>{formatBaht(b.amount)}</b>
          {!b.paid && <button className="x" aria-label={`จ่าย ${b.name} ด้วยยอดอื่น`} onClick={() => setExact(b)}><Icon name="edit" /></button>}
        </div>
      ))}
      {exact && (
        <Modal title={"จ่าย " + exact.name} onClose={() => setExact(null)}>
          <ActionForm action={payBill} extra={{ billId: exact.billId, dueDate: exact.dueDate }} submit="จ่ายแล้ว" cancel={() => setExact(null)} toast={`จ่าย ${exact.name} แล้ว`} onDone={() => setExact(null)}>
            <Money label={exact.original ? `ยอดบาทที่ถูกตัดจริง (${exact.original})` : "ยอดที่จ่ายจริง"} name="amount" defaultValue={plain(exact.amount)} />
            <Select label="จ่ายด้วย" name="accountId" defaultValue={exact.accountId} options={accounts.map((a) => ({ value: a.id, label: a.name }))} />
          </ActionForm>
        </Modal>
      )}
    </>
  );
}
