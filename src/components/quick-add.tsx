"use client";

import { useEffect, useRef, useState } from "react";
import { addTransaction, removeTransaction, suggestCategory } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CATEGORIES } from "@/domain/categories";
import { formatBaht, parseBaht } from "@/domain/money";
import { plain } from "@/lib/labels";
import { Card, ErrorText, Segments, SelectField, useAction, useIdempotencyKey } from "./glass";
import { CardHead } from "./layout";
import type { AccountOption } from "./transactions";

const TYPES = { EXPENSE: "รายจ่าย", INCOME: "รายรับ", REFUND: "คืนเงิน" } as const;
export type Kind = keyof typeof TYPES;

/** solo = หน้าจดด่วนบนมือถือ ปุ่มจดซ้ำอยู่บนสุด */
export function QuickAdd({ accounts, frequent, solo, initialKind = "EXPENSE" }: { solo?: boolean; initialKind?: Kind; accounts: (AccountOption & { isSpendable: boolean; isPrimary: boolean })[]; frequent: { name: string; amount: number; categoryKey: string; accountId: string }[] }) {
  const usable = accounts.filter((a) => a.type === "CARD" || a.isSpendable);
  const list = usable.length ? usable : accounts;
  const first = (list.find((a) => a.isPrimary) ?? list[0])?.id ?? "";
  const [kind, setKind] = useState<Kind>(initialKind);
  const [amount, setAmount] = useState("");
  const [name, setName] = useState("");
  const [category, setCategory] = useState("food");
  const [touched, setTouched] = useState(false);
  const [accountId, setAccountId] = useState(first);
  const [error, setError] = useState("");
  const [key, nextKey] = useIdempotencyKey();
  const [run, pending] = useAction();
  const input = useRef<HTMLInputElement>(null);
  const account = list.some((a) => a.id === accountId) ? accountId : first;

  // จำหมวดจากชื่อร้านที่เคยจด ไม่ทับหมวดที่ผู้ใช้เลือกเอง
  useEffect(() => {
    if (touched || kind === "INCOME" || name.trim().length < 2) return;
    let alive = true;
    const t = setTimeout(() => suggestCategory(name).then((c) => { if (alive && c) setCategory(c); }).catch(() => {}), 300);
    return () => { alive = false; clearTimeout(t); };
  }, [name, touched, kind]);

  const undo = (r: { id?: string }) => (r.id ? () => removeTransaction({ id: r.id }) : undefined);
  const repeats = frequent.length > 0 && (
    <div className="flex flex-wrap gap-2" role="group" aria-label="จดซ้ำ">
      {frequent.map((f) => (
        <Button type="button" variant="secondary" className={solo ? "min-h-[52px] flex-1 px-5" : "px-[15px] text-[15px]"} key={f.name} disabled={pending} onClick={() => run(addTransaction, { type: "EXPENSE", amount: plain(f.amount), name: f.name, categoryKey: f.categoryKey, accountId: f.accountId, idempotencyKey: crypto.randomUUID() }, { toast: `จด ${f.name} ${formatBaht(f.amount)} บาท`, undo })}>{f.name} {formatBaht(f.amount)}</Button>
      ))}
    </div>
  );
  return (
    <Card className={solo ? undefined : "col-span-full md:col-span-7 xl:col-span-5"}>
      <form className="grid content-start gap-3.5" onSubmit={(e) => {
        e.preventDefault();
        const satang = parseBaht(amount);
        if (!satang) { setError("ใส่ยอดเงินก่อน"); input.current?.focus(); return; }
        setError("");
        run(addTransaction, { type: kind, amount, name, categoryKey: category, accountId: account, idempotencyKey: key }, {
          toast: `จด${TYPES[kind]} ${name || ""} ${formatBaht(satang)} บาท`, undo, onError: setError,
          onDone: () => { nextKey(); setAmount(""); setName(""); setTouched(false); input.current?.focus(); },
        });
      }}>
        <CardHead title={`จด${TYPES[kind]}`}>
          <Segments label="ประเภทรายการ" value={kind} onChange={setKind} options={(Object.keys(TYPES) as Kind[]).map((k) => ({ value: k, label: TYPES[k] }))} />
        </CardHead>
        {solo && kind === "EXPENSE" && repeats}
        <label className="flex items-baseline gap-2 border-b border-white/35 focus-within:border-lime">
          <input ref={input} autoFocus={solo} value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" placeholder="0" autoComplete="off" aria-label="จำนวนเงิน" className="w-0 flex-1 bg-transparent text-[46px] leading-[1.3] font-semibold tracking-tight outline-none placeholder:text-white/45" />
          <span>บาท</span>
        </label>
        {error && <ErrorText>{error}</ErrorText>}
        {kind !== "INCOME" && <Segments chips label="หมวด" value={category} onChange={(c) => { setCategory(c); setTouched(true); }} options={CATEGORIES.map((c) => ({ value: c.key as string, label: c.name }))} />}
        <div className="grid grid-cols-2 gap-2.5">
          <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder={solo ? "ชื่อ (ไม่ใส่ก็ได้)" : "ชื่อรายการ (ไม่ใส่ก็ได้)"} aria-label="ชื่อรายการ" autoComplete="off" />
          <SelectField aria-label={kind === "EXPENSE" ? "จ่ายด้วย" : "เข้าบัญชี"} value={account} onChange={setAccountId} options={list.map((a) => ({ value: a.id, label: a.name }))} />
        </div>
        <Button disabled={pending}>จด{TYPES[kind]}</Button>
        {!solo && repeats}
      </form>
    </Card>
  );
}
