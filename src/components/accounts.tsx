"use client";

import { useState } from "react";
import { addAccount, closeAccount, editAccount, removeTransaction, syncBalance, transfer } from "@/app/actions";
import { formatBaht } from "@/domain/money";
import { ACCOUNT_TYPES, plain } from "@/lib/labels";
import type { AccountView } from "@/server/accounts";
import { ActionForm, days, Field, Glass, Modal, Money, Select, useAction, useIdempotencyKey } from "./glass";

const options = (accounts: AccountView[]) => accounts.map((a) => ({ value: a.id, label: a.name }));

function SyncForm({ account, onClose }: { account: AccountView; onClose: () => void }) {
  return (
    <ActionForm action={syncBalance} extra={{ id: account.id }} submit="ปรับยอด" cancel={onClose} toast="ปรับยอดแล้ว" undo={(r) => (r.id ? () => removeTransaction({ id: r.id }) : undefined)} onDone={onClose}>
      <p className="sub">เปิดแอพธนาคาร แล้วกรอกยอดที่เห็น ส่วนต่างจะถูกจดเป็นหนึ่งรายการ</p>
      <Money label={account.type === "CARD" ? "ยอดบัตรที่ยังไม่จ่าย" : "ยอดเงินตอนนี้"} name="actual" defaultValue={plain(Math.abs(account.balance))} />
    </ActionForm>
  );
}

export function SyncButton({ accounts }: { accounts: AccountView[] }) {
  const [id, setId] = useState<string | null>(null);
  const account = accounts.find((a) => a.id === id);
  return (
    <>
      <button className="pill" onClick={() => setId(accounts[0].id)}>ปรับยอดให้ตรง</button>
      {account && (
        <Modal title="ปรับยอดให้ตรงกับเงินจริง" onClose={() => setId(null)}>
          <Select label="บัญชี" value={account.id} onChange={(e) => setId(e.target.value)} options={options(accounts)} />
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
      <Select label="จาก" name="accountId" options={options(sources)} />
      {!card && <Select label="ไป" name="toAccountId" options={options(accounts)} defaultValue={accounts.find((a) => a.id !== sources[0]?.id)?.id} />}
      <Money label="จำนวนเงิน" name="amount" defaultValue={card && card.balance < 0 ? plain(-card.balance) : ""} />
    </ActionForm>
  );
}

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
      <Glass className="card sumr">
        <div><b>{formatBaht(sum((a) => a.type !== "CARD" && a.isSpendable))}</b><span className="sub">เงินที่นับว่าใช้จ่าย</span></div>
        <div><b>{formatBaht(-sum((a) => a.type === "CARD"))}</b><span className="sub">ค้างบัตรทุกใบ</span></div>
        <div><b>{formatBaht(sum((a) => a.type !== "CARD" && !a.isSpendable))}</b><span className="sub">แยกไว้ ไม่นับ</span></div>
        <div className="wrap"><button className="pill" onClick={() => setOpen({ kind: "transfer" })}>โอนระหว่างบัญชี</button><button className="pill go" onClick={() => setOpen({ kind: "add" })}>เพิ่มบัญชีหรือบัตร</button></div>
      </Glass>
      <div className="accs">
        {accounts.map((a) => (
          <Glass key={a.id} className={"ac " + (a.type !== "CARD" && !a.isSpendable ? "off" : "")}>
            <div><h2>{a.name}</h2><span className="sub">{ACCOUNT_TYPES[a.type]}{a.type === "CARD" && ` ตัดรอบวันที่ ${a.statementDay} จ่ายวันที่ ${a.dueDay}`}</span></div>
            <div><div className="m">{formatBaht(a.type === "CARD" ? -a.balance : a.balance)}</div><span className="sub">{a.type === "CARD" ? "ยอดที่ยังไม่จ่าย" : "ยอดเงิน"}</span></div>
            {a.type !== "CARD" && <button className="sw" role="switch" aria-checked={a.isSpendable} disabled={pending} onClick={() => run(editAccount, { id: a.id, isSpendable: !a.isSpendable }, { toast: a.isSpendable ? `ไม่นับ ${a.name} แล้ว` : `นับ ${a.name} แล้ว` })}>นับเป็นเงินที่ใช้จ่ายได้</button>}
            <div className="wrap">
              {a.type === "CARD" && a.balance < 0 && <button className="pill" onClick={() => setOpen({ kind: "pay", id: a.id })}>จ่ายบัตรใบนี้</button>}
              <button className="pill" onClick={() => setOpen({ kind: "sync", id: a.id })}>ปรับยอด</button>
              <button className="pill" onClick={() => setOpen({ kind: "edit", id: a.id })}>แก้ไข</button>
            </div>
          </Glass>
        ))}
      </div>
      {open?.kind === "transfer" && <Modal title="โอนระหว่างบัญชี" onClose={close}><TransferForm accounts={accounts} onClose={close} /></Modal>}
      {open?.kind === "pay" && picked && <Modal title={"จ่ายบัตร " + picked.name} onClose={close}><TransferForm accounts={accounts} card={picked} onClose={close} /></Modal>}
      {open?.kind === "sync" && picked && <Modal title={"ปรับยอด " + picked.name} onClose={close}><SyncForm account={picked} onClose={close} /></Modal>}
      {open?.kind === "add" && (
        <Modal title="เพิ่มบัญชีหรือบัตร" onClose={close}>
          <ActionForm action={addAccount} submit="เพิ่มบัญชี" cancel={close} toast="เพิ่มแล้ว" onDone={close}>
            <Select label="ประเภท" name="type" value={newType} onChange={(e) => setNewType(e.target.value)} options={Object.entries(ACCOUNT_TYPES).map(([value, label]) => ({ value, label }))} />
            <Field label="ชื่อเล่น ไม่ต้องใส่เลขบัญชี" name="name" maxLength={40} />
            <Money label={newType === "CARD" ? "ยอดที่ยังไม่จ่าย" : "ยอดเงินตอนนี้"} name="opening" placeholder="0" />
            {newType === "CARD" && <div className="two"><Select label="ตัดรอบวันที่" name="statementDay" options={days} defaultValue={5} /><Select label="จ่ายวันที่" name="dueDay" options={days} defaultValue={25} /></div>}
          </ActionForm>
        </Modal>
      )}
      {open?.kind === "edit" && picked && (
        <Modal title="แก้ไขบัญชี" onClose={close}>
          <ActionForm action={editAccount} extra={{ id: picked.id }} submit="บันทึก" cancel={close} toast="บันทึกแล้ว" onDone={close}>
            <Field label="ชื่อเล่นบัญชี" name="name" defaultValue={picked.name} maxLength={40} />
            {picked.type === "CARD" && <div className="two"><Select label="ตัดรอบวันที่" name="statementDay" options={days} defaultValue={picked.statementDay ?? 5} /><Select label="จ่ายวันที่" name="dueDay" options={days} defaultValue={picked.dueDay ?? 25} /></div>}
          </ActionForm>
          {closeError && <p className="error" role="alert">{closeError}</p>}
          <button className="pill danger" disabled={pending} onClick={() => run(closeAccount, { id: picked.id }, { toast: `ปิด ${picked.name} แล้ว`, onDone: close, onError: setCloseError })}>ปิดบัญชีนี้</button>
        </Modal>
      )}
    </>
  );
}
