"use client";

import { useState } from "react";
import { editTransaction, removeTransaction, restoreTransaction } from "@/app/actions";
import { CATEGORIES } from "@/domain/categories";
import { thaiDay } from "@/domain/cycle";
import { formatBaht } from "@/domain/money";
import { plain } from "@/lib/labels";
import type { TransactionView } from "@/server/transactions";
import { ActionForm, Field, Modal, Money, Select, useAction } from "./glass";
import { Icon } from "./icons";

export interface AccountOption { id: string; name: string; type: string }

export function TransactionList({ items, accounts, today, empty }: { items: TransactionView[]; accounts: AccountOption[]; today: string; empty: string }) {
  const [editing, setEditing] = useState<TransactionView | null>(null);
  const [run, pending] = useAction();
  if (!items.length) return <p className="sub" style={{ padding: "14px 0" }}>{empty}</p>;
  return (
    <>
      {items.map((t) => (
        <div className="row" key={t.id}>
          <i className="dot" style={{ background: t.category?.color ?? (t.type === "INCOME" ? "var(--lime)" : "#6fe3cf") }} />
          <div className="n"><span>{t.name}</span><small>{t.occurredOn === today ? "วันนี้" : thaiDay(t.occurredOn)}, {t.accountLabel}{t.original && `, ${t.original}`}</small></div>
          <b className={t.type === "INCOME" || t.type === "REFUND" ? "in" : ""}>{t.type === "INCOME" || t.type === "REFUND" ? "+" : ""}{formatBaht(t.amount)}</b>
          <button className="x" aria-label={`แก้ไข ${t.name}`} onClick={() => setEditing(t)}><Icon name="edit" /></button>
          <button className="x" aria-label={`ลบ ${t.name}`} disabled={pending} onClick={() => run(removeTransaction, { id: t.id }, { toast: `ลบ ${t.name} แล้ว`, undo: () => () => restoreTransaction({ id: t.id }) })}><Icon name="x" /></button>
        </div>
      ))}
      {editing && (
        <Modal title="แก้ไขรายการ" onClose={() => setEditing(null)}>
          <ActionForm action={editTransaction} extra={{ id: editing.id }} submit="บันทึก" cancel={() => setEditing(null)} toast="บันทึกแล้ว" onDone={() => setEditing(null)}>
            <Field label="ชื่อรายการ" name="name" defaultValue={editing.name} maxLength={40} />
            {editing.category && <Select label="หมวด" name="categoryKey" defaultValue={editing.category.key} options={CATEGORIES.map((c) => ({ value: c.key, label: c.name }))} />}
            {editing.linked ? <p className="sub">รายการนี้มาจากบิลหรือกระเป๋า ถ้ายอดผิด ให้ลบแล้วทำใหม่</p> : (
              <>
                <div className="two">
                  <Money label="จำนวนเงิน" name="amount" defaultValue={plain(editing.amount)} />
                  <Field label="วันที่" name="occurredOn" type="date" defaultValue={editing.occurredOn} />
                </div>
                {editing.type !== "TRANSFER" && accounts.some((a) => a.id === (editing.fromAccountId ?? editing.toAccountId)) && (
                  <Select label="บัญชี" name="accountId" defaultValue={editing.fromAccountId ?? editing.toAccountId ?? ""} options={accounts.map((a) => ({ value: a.id, label: a.name }))} />
                )}
              </>
            )}
          </ActionForm>
        </Modal>
      )}
    </>
  );
}
