"use client";

import { Pencil, X } from "lucide-react";
import { useState } from "react";
import { editTransaction, removeTransaction, restoreTransaction } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { CATEGORIES } from "@/domain/categories";
import { thaiDay } from "@/domain/cycle";
import { formatBaht } from "@/domain/money";
import { plain } from "@/lib/labels";
import type { TransactionView } from "@/server/transactions";
import { DateField } from "./date-field";
import { ActionForm, Field, Modal, Money, SelectField, useAction } from "./glass";
import { Dot, Empty, Row, RowText } from "./layout";

export interface AccountOption { id: string; name: string; type: string }

export function TransactionList({ items, accounts, today, empty }: { items: TransactionView[]; accounts: AccountOption[]; today: string; empty: string }) {
  const [editing, setEditing] = useState<TransactionView | null>(null);
  const [run, pending] = useAction();
  if (!items.length) return <Empty>{empty}</Empty>;
  return (
    <>
      {items.map((t) => {
        const plus = t.type === "INCOME" || t.type === "REFUND";
        return (
          <Row key={t.id}>
            <Dot color={t.category?.color ?? (t.type === "INCOME" ? "#a2e326" : "#6fe3cf")} />
            <RowText title={t.name}>{t.occurredOn === today ? "วันนี้" : thaiDay(t.occurredOn)}, {t.accountLabel}{t.original && `, ${t.original}`}</RowText>
            <b className={plus ? "text-lime" : undefined}>{plus && "+"}{formatBaht(t.amount)}</b>
            <div className="-mr-2.5 flex">
              <Button variant="ghost" size="icon" aria-label={`แก้ไข ${t.name}`} onClick={() => setEditing(t)}><Pencil className="size-[18px]" /></Button>
              <Button variant="ghost" size="icon" aria-label={`ลบ ${t.name}`} disabled={pending} onClick={() => run(removeTransaction, { id: t.id }, { toast: `ลบ ${t.name} แล้ว`, undo: () => () => restoreTransaction({ id: t.id }) })}><X /></Button>
            </div>
          </Row>
        );
      })}
      {editing && (
        <Modal title="แก้ไขรายการ" onClose={() => setEditing(null)}>
          <ActionForm action={editTransaction} extra={{ id: editing.id }} submit="บันทึก" cancel={() => setEditing(null)} toast="บันทึกแล้ว" onDone={() => setEditing(null)}>
            <Field label="ชื่อรายการ" name="name" defaultValue={editing.name} maxLength={40} />
            {editing.category && <SelectField label="หมวด" name="categoryKey" defaultValue={editing.category.key} options={CATEGORIES.map((c) => ({ value: c.key, label: c.name }))} />}
            {editing.linked ? <p className="text-sm text-soft">รายการนี้มาจากบิลหรือกระเป๋า ถ้ายอดผิด ให้ลบแล้วทำใหม่</p> : (
              <>
                <div className="grid grid-cols-2 gap-2.5">
                  <Money label="จำนวนเงิน" name="amount" defaultValue={plain(editing.amount)} />
                  <DateField label="วันที่" name="occurredOn" defaultValue={editing.occurredOn} today={today} />
                </div>
                {editing.type !== "TRANSFER" && accounts.some((a) => a.id === (editing.fromAccountId ?? editing.toAccountId)) && (
                  <SelectField label="บัญชี" name="accountId" defaultValue={editing.fromAccountId ?? editing.toAccountId ?? ""} options={accounts.map((a) => ({ value: a.id, label: a.name }))} />
                )}
              </>
            )}
          </ActionForm>
        </Modal>
      )}
    </>
  );
}
