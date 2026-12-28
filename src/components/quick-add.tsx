"use client";

import { useEffect, useRef, useState } from "react";
import { addTransaction, removeTransaction, suggestCategory } from "@/app/actions";
import { CATEGORIES } from "@/domain/categories";
import { formatBaht, parseBaht } from "@/domain/money";
import { plain } from "@/lib/labels";
import { Glass, useAction, useIdempotencyKey } from "./glass";
import type { AccountOption } from "./transactions";

const TYPES = { EXPENSE: "รายจ่าย", INCOME: "รายรับ", REFUND: "คืนเงิน" } as const;
type Kind = keyof typeof TYPES;

export function QuickAdd({ accounts, frequent }: { accounts: (AccountOption & { isSpendable: boolean })[]; frequent: { name: string; amount: number; categoryKey: string; accountId: string }[] }) {
  const usable = accounts.filter((a) => a.type === "CARD" || a.isSpendable);
  const list = usable.length ? usable : accounts;
  const [kind, setKind] = useState<Kind>("EXPENSE");
  const [amount, setAmount] = useState("");
  const [name, setName] = useState("");
  const [category, setCategory] = useState("food");
  const [touched, setTouched] = useState(false);
  const [accountId, setAccountId] = useState(list[0]?.id ?? "");
  const [error, setError] = useState("");
  const [key, nextKey] = useIdempotencyKey();
  const [run, pending] = useAction();
  const input = useRef<HTMLInputElement>(null);
  const account = list.some((a) => a.id === accountId) ? accountId : (list[0]?.id ?? "");

  // จำหมวดจากชื่อร้านที่เคยจด ไม่ทับหมวดที่ผู้ใช้เลือกเอง
  useEffect(() => {
    if (touched || kind === "INCOME" || name.trim().length < 2) return;
    let alive = true;
    const t = setTimeout(() => suggestCategory(name).then((c) => { if (alive && c) setCategory(c); }).catch(() => {}), 300);
    return () => { alive = false; clearTimeout(t); };
  }, [name, touched, kind]);

  const undo = (r: { id?: string }) => (r.id ? () => removeTransaction({ id: r.id }) : undefined);
  return (
    <Glass className="card add">
      <form className="stack" onSubmit={(e) => {
        e.preventDefault();
        const satang = parseBaht(amount);
        if (!satang) { setError("ใส่ยอดเงินก่อน"); input.current?.focus(); return; }
        setError("");
        run(addTransaction, { type: kind, amount, name, categoryKey: category, accountId: account, idempotencyKey: key }, {
          toast: `จด${TYPES[kind]} ${name || ""} ${formatBaht(satang)} บาท`, undo, onError: setError,
          onDone: () => { nextKey(); setAmount(""); setName(""); setTouched(false); input.current?.focus(); },
        });
      }}>
        <div className="head">
          <h2>จด{TYPES[kind]}</h2>
          <div className="seg">{(Object.keys(TYPES) as Kind[]).map((k) => <button type="button" className="pill" key={k} aria-pressed={k === kind} onClick={() => setKind(k)}>{TYPES[k]}</button>)}</div>
        </div>
        <label className="amt"><input ref={input} value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" placeholder="0" autoComplete="off" aria-label="จำนวนเงิน" /><span>บาท</span></label>
        {error && <p className="error" role="alert">{error}</p>}
        {kind !== "INCOME" && <div className="wrap" role="group" aria-label="หมวด">{CATEGORIES.map((c) => <button type="button" className="pill" key={c.key} aria-pressed={c.key === category} onClick={() => { setCategory(c.key); setTouched(true); }}>{c.name}</button>)}</div>}
        <div className="two">
          <input className="field" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="ชื่อรายการ (ไม่ใส่ก็ได้)" aria-label="ชื่อรายการ" autoComplete="off" />
          <select className="field" value={account} onChange={(e) => setAccountId(e.target.value)} aria-label={kind === "EXPENSE" ? "จ่ายด้วย" : "เข้าบัญชี"}>{list.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
        </div>
        <button className="pill go" disabled={pending}>จด{TYPES[kind]}</button>
        {frequent.length > 0 && (
          <div className="wrap" role="group" aria-label="จดด่วน">
            {frequent.map((f) => (
              <button type="button" className="pill" key={f.name + f.amount + f.accountId} disabled={pending} onClick={() => run(addTransaction, { type: "EXPENSE", amount: plain(f.amount), name: f.name, categoryKey: f.categoryKey, accountId: f.accountId, idempotencyKey: crypto.randomUUID() }, { toast: `จด ${f.name} ${formatBaht(f.amount)} บาท`, undo })}>{f.name} {formatBaht(f.amount)}</button>
            ))}
          </div>
        )}
      </form>
    </Glass>
  );
}
