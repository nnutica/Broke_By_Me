"use client";

import { useState } from "react";
import { addAccount, closeAccount, editAccount, removeTransaction, setPrimaryAccount, syncBalance, transfer } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { formatBaht } from "@/domain/money";
import { ACCOUNT_TYPES, plain } from "@/lib/labels";
import { cn } from "@/lib/utils";
import type { AccountView } from "@/server/accounts";
import { ActionForm, Card, days, ErrorText, Field, Modal, Money, SelectField, SwitchRow, useAction, useIdempotencyKey } from "./glass";

const options = (accounts: AccountView[]) => accounts.map((a) => ({ value: a.id, label: a.name }));

function SyncForm({ account, onClose }: { account: AccountView; onClose: () => void }) {
  return (
    <ActionForm action={syncBalance} extra={{ id: account.id }} submit="ปรับยอด" cancel={onClose} toast="ปรับยอดแล้ว" undo={(r) => (r.id ? () => removeTransaction({ id: r.id }) : undefined)} onDone={onClose}>
      <p className="text-sm text-soft">เปิดแอพธนาคาร แล้วกรอกยอดที่เห็น ส่วนต่างจะถูกจดเป็นหนึ่งรายการ</p>
      <Money label={account.type === "CARD" ? "ยอดบัตรที่ยังไม่จ่าย" : "ยอดเงินตอนนี้"} name="actual" defaultValue={plain(Math.abs(account.balance))} />
    </ActionForm>
  );
}

export function SyncButton({ accounts }: { accounts: AccountView[] }) {
  const [id, setId] = useState<string | null>(null);
  const account = accounts.find((a) => a.id === id);
  return (
    <>
      <Button variant="secondary" onClick={() => setId(accounts[0].id)}>ปรับยอดให้ตรง</Button>
      {account && (
        <Modal title="ปรับยอดให้ตรงกับเงินจริง" onClose={() => setId(null)}>
          <SelectField label="บัญชี" value={account.id} onChange={setId} options={options(accounts)} />
          <SyncForm key={account.id} account={account} onClose={() => setId(null)} />
        </Modal>
      )}
    </>
  );
}

function TransferForm({ accounts, card, onClose }: { accounts: AccountView[]; card?: AccountView; onClose: () => void }) {
  const [key] = useIdempotencyKey();
  const sources = accounts.filter((a) => a.type !== "CARD");
  return (
    <ActionForm action={transfer} extra={{ idempotencyKey: key, ...(card ? { toAccountId: card.id } : {}) }} submit={card ? "จ่ายบัตร" : "โอนเงิน"} cancel={onClose} toast={card ? `จ่ายบัตร ${card.name} แล้ว` : "โอนแล้ว"} undo={(r) => (r.id ? () => removeTransaction({ id: r.id }) : undefined)} onDone={onClose}>
      <SelectField label="จาก" name="accountId" options={options(sources)} />
      {!card && <SelectField label="ไป" name="toAccountId" options={options(accounts)} defaultValue={accounts.find((a) => a.id !== sources[0]?.id)?.id} />}
      <Money label="จำนวนเงิน" name="amount" defaultValue={card && card.balance < 0 ? plain(-card.balance) : ""} />
    </ActionForm>
  );
}

function CardDays({ statementDay = 5, dueDay = 25 }: { statementDay?: number; dueDay?: number }) {
  return <div className="grid grid-cols-2 gap-2.5"><SelectField label="ตัดรอบวันที่" name="statementDay" options={days} defaultValue={statementDay} /><SelectField label="จ่ายวันที่" name="dueDay" options={days} defaultValue={dueDay} /></div>;
}

const Total = ({ value, label }: { value: number; label: string }) => <div><b className="block text-[28px] leading-tight tracking-tight">{formatBaht(value)}</b><span className="text-sm text-soft">{label}</span></div>;

type Open = { kind: "add" | "transfer" } | { kind: "sync" | "edit" | "pay"; id: string };

export function AccountsView({ accounts }: { accounts: AccountView[] }) {
  const [open, setOpen] = useState<Open | null>(null);
  const [newType, setNewType] = useState("BANK");
  const [closeError, setCloseError] = useState("");
  const [run, pending] = useAction();
  const close = () => { setOpen(null); setCloseError(""); };
  const picked = open && "id" in open ? accounts.find((a) => a.id === open.id) : undefined;
  const sum = (f: (a: AccountView) => boolean) => accounts.filter(f).reduce((s, a) => s + a.balance, 0);
  return (
    <>
      <Card className="flex flex-wrap items-center gap-x-10 gap-y-3.5">
        <Total value={sum((a) => a.type !== "CARD" && a.isSpendable)} label="เงินที่นับว่าใช้จ่าย" />
        <Total value={-sum((a) => a.type === "CARD")} label="ค้างบัตรทุกใบ" />
        <Total value={sum((a) => a.type !== "CARD" && !a.isSpendable)} label="แยกไว้ ไม่นับ" />
        <div className="flex flex-wrap gap-2 md:ml-auto"><Button variant="secondary" onClick={() => setOpen({ kind: "transfer" })}>โอนระหว่างบัญชี</Button><Button onClick={() => setOpen({ kind: "add" })}>เพิ่มบัญชีหรือบัตร</Button></div>
      </Card>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(290px,1fr))] gap-[18px]">
        {accounts.map((a) => (
          <Card key={a.id} className="flex min-h-[214px] flex-col gap-3.5">
            <div><div className="flex items-start justify-between gap-2.5"><h2>{a.name}</h2>{a.isPrimary && <span className="flex-none rounded-full bg-lime px-3 py-0.5 text-sm font-semibold text-ink">บัญชีหลัก</span>}</div><span className="text-sm text-soft">{ACCOUNT_TYPES[a.type]}{a.type === "CARD" && ` ตัดรอบวันที่ ${a.statementDay} จ่ายวันที่ ${a.dueDay}`}</span></div>
            <div>
              <div className={cn("text-[38px] leading-tight font-semibold tracking-tight", a.type !== "CARD" && !a.isSpendable && "text-soft")}>{formatBaht(a.type === "CARD" ? -a.balance : a.balance)}</div>
              <span className="text-sm text-soft">{a.type === "CARD" ? "ยอดที่ยังไม่จ่าย" : "ยอดเงิน"}</span>
            </div>
            {a.type !== "CARD" && <SwitchRow checked={a.isSpendable} disabled={pending} onCheckedChange={(on) => run(editAccount, { id: a.id, isSpendable: on }, { toast: on ? `นับ ${a.name} แล้ว` : `ไม่นับ ${a.name} แล้ว` })}>นับเป็นเงินที่ใช้จ่ายได้</SwitchRow>}
            <div className="mt-auto flex flex-wrap gap-2">
              {a.type === "CARD" && a.balance < 0 && <Button variant="secondary" onClick={() => setOpen({ kind: "pay", id: a.id })}>จ่ายบัตรใบนี้</Button>}
              <Button variant="secondary" onClick={() => setOpen({ kind: "sync", id: a.id })}>ปรับยอด</Button>
              <Button variant="secondary" onClick={() => setOpen({ kind: "edit", id: a.id })}>แก้ไข</Button>
              {a.type !== "CARD" && !a.isPrimary && <Button variant="secondary" disabled={pending} aria-label={`ตั้ง ${a.name} เป็นบัญชีหลัก`} onClick={() => run(setPrimaryAccount, { id: a.id }, { toast: `บิลที่ไม่ได้เลือกบัญชีจะจ่ายจาก ${a.name}` })}>ตั้งเป็นบัญชีหลัก</Button>}
            </div>
          </Card>
        ))}
      </div>
      {open?.kind === "transfer" && <Modal title="โอนระหว่างบัญชี" onClose={close}><TransferForm accounts={accounts} onClose={close} /></Modal>}
      {open?.kind === "pay" && picked && <Modal title={"จ่ายบัตร " + picked.name} onClose={close}><TransferForm accounts={accounts} card={picked} onClose={close} /></Modal>}
      {open?.kind === "sync" && picked && <Modal title={"ปรับยอด " + picked.name} onClose={close}><SyncForm account={picked} onClose={close} /></Modal>}
      {open?.kind === "add" && (
        <Modal title="เพิ่มบัญชีหรือบัตร" onClose={close}>
          <ActionForm action={addAccount} submit="เพิ่มบัญชี" cancel={close} toast="เพิ่มแล้ว" onDone={close}>
            <SelectField label="ประเภท" name="type" value={newType} onChange={setNewType} options={Object.entries(ACCOUNT_TYPES).map(([value, label]) => ({ value, label }))} />
            <Field label="ชื่อเล่น ไม่ต้องใส่เลขบัญชี" name="name" maxLength={40} />
            <Money label={newType === "CARD" ? "ยอดที่ยังไม่จ่าย" : "ยอดเงินตอนนี้"} name="opening" placeholder="0" />
            {newType === "CARD" && <CardDays />}
          </ActionForm>
        </Modal>
      )}
      {open?.kind === "edit" && picked && (
        <Modal title="แก้ไขบัญชี" onClose={close}>
          <ActionForm action={editAccount} extra={{ id: picked.id }} submit="บันทึก" cancel={close} toast="บันทึกแล้ว" onDone={close}>
            <Field label="ชื่อเล่นบัญชี" name="name" defaultValue={picked.name} maxLength={40} />
            {picked.type === "CARD" && <CardDays statementDay={picked.statementDay ?? undefined} dueDay={picked.dueDay ?? undefined} />}
          </ActionForm>
          {closeError && <ErrorText>{closeError}</ErrorText>}
          <Button variant="destructive" disabled={pending} onClick={() => run(closeAccount, { id: picked.id }, { toast: `ปิด ${picked.name} แล้ว`, onDone: close, onError: setCloseError })}>ปิดบัญชีนี้</Button>
        </Modal>
      )}
    </>
  );
}
