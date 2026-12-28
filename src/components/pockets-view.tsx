"use client";

import { useState, type CSSProperties } from "react";
import { addPocket, closePocket, putIn, takeOut } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { daysUntil } from "@/domain/cycle";
import { formatBaht, parseBaht } from "@/domain/money";
import { suggestedPlan } from "@/domain/pocket";
import { plain } from "@/lib/labels";
import type { PocketView } from "@/server/pockets";
import { DateField } from "./date-field";
import { ActionForm, Field, Glass, Modal, Money, SelectField, useAction, type Option } from "./glass";
import type { AccountOption } from "./transactions";

const COLORS = [["#5fb8ff", "#2a62d8"], ["#ff9d6b", "#d3503f"], ["#b6e02a", "#5f9412"], ["#f39be0", "#9a3fa8"], ["#6fe3cf", "#1d8f86"], ["#ffd166", "#c98216"]];
const onLiquid = "bg-[#0a0c16]/50 hover:bg-[#0a0c16]/70";

export function PocketsView({ pockets, accounts, today }: { pockets: PocketView[]; accounts: AccountOption[]; today: string }) {
  const [move, setMove] = useState<{ id: string; put: boolean } | null>(null);
  const [adding, setAdding] = useState(false);
  const [run, pending] = useAction();
  const money = accounts.filter((a) => a.type !== "CARD").map((a) => ({ value: a.id, label: a.name }));
  const picked = pockets.find((p) => p.id === move?.id);
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(250px,1fr))] gap-[18px]">
      {pockets.map((p, i) => {
        const level = Math.max(4, Math.min(100, (p.held / p.target) * 100) * 0.86);
        const [c1, c2] = COLORS[i % COLORS.length];
        const status = p.held >= p.target ? "ถึงเป้าแล้ว" : p.planRemaining ? `รอบนี้ตั้งใจเก็บอีก ${formatBaht(p.planRemaining)}` : p.planPerCycle ? "เก็บครบรอบนี้แล้ว" : p.kind === "LOCKED" ? "ล็อกไว้" : "";
        return (
          <Glass key={p.id} className="isolate flex min-h-[360px] flex-col justify-between gap-4 overflow-hidden p-[22px] text-shadow-[0_1px_8px_rgba(0,0,0,.5)]" style={{ "--c1": c1 + "cc", "--c2": c2 + "dd" } as CSSProperties}>
            <div className="absolute inset-x-0 bottom-0 -z-10 bg-linear-to-b from-(--c1) to-(--c2) transition-[height] duration-800 ease-[cubic-bezier(.3,1.3,.5,1)]" style={{ height: level + "%" }}>
              <svg viewBox="0 0 200 16" preserveAspectRatio="none" aria-hidden="true" className="absolute bottom-full left-0 h-4 w-full fill-(--c1)"><path d="M0 16V9C34-3 66-1 100 8s66 9 100-1v9z" /></svg>
            </div>
            <div><h2>{p.name}</h2><p>{p.accountLabel}</p><p>{status}</p></div>
            <div>
              <div className="text-[42px] leading-tight font-semibold tracking-tight">{formatBaht(p.held)}</div>
              <p className="mb-3.5">จากเป้า {formatBaht(p.target)} บาท</p>
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" className={onLiquid} onClick={() => setMove({ id: p.id, put: true })}>เก็บเพิ่ม</Button>
                {p.held > 0 ? <Button variant="secondary" className={onLiquid} onClick={() => setMove({ id: p.id, put: false })}>ถอนออก</Button>
                  : <Button variant="secondary" className={onLiquid} disabled={pending} onClick={() => run(closePocket, { id: p.id }, { toast: `ปิดกระเป๋า ${p.name} แล้ว` })}>ปิดกระเป๋า</Button>}
              </div>
            </div>
          </Glass>
        );
      })}
      <button className="min-h-[360px] cursor-pointer rounded-lg border-[1.5px] border-dashed border-white/50 bg-[#0e111e]/35 text-lg hover:bg-white/10" onClick={() => setAdding(true)}>สร้างกระเป๋าใหม่</button>
      {move && picked && (
        <Modal title={(move.put ? "เก็บเข้า " : "ถอนจาก ") + picked.name} onClose={() => setMove(null)}>
          <ActionForm action={move.put ? putIn : takeOut} extra={{ id: picked.id }} submit={move.put ? "เก็บเงิน" : "ถอนเงิน"} cancel={() => setMove(null)} toast={move.put ? "เก็บเงินแล้ว" : "ถอนเงินแล้ว"} onDone={() => setMove(null)}>
            <Money label={move.put ? "จะเก็บเท่าไหร่" : `จะถอนเท่าไหร่ (มีอยู่ ${formatBaht(picked.held)})`} name="amount" defaultValue={move.put && picked.planRemaining ? plain(picked.planRemaining) : ""} />
            <SelectField label={move.put ? "ใช้เงินจากบัญชี" : "ย้ายไปบัญชี"} name="accountId" options={money} defaultValue={picked.accountId} />
            <p className="text-sm text-soft">ถ้าเลือกบัญชีอื่น แอพจะจดเป็นรายการโอนให้ด้วย อย่าลืมโอนจริงในแอพธนาคาร</p>
          </ActionForm>
        </Modal>
      )}
      {adding && <Modal title="สร้างกระเป๋าใหม่" onClose={() => setAdding(false)}><NewPocket money={money} today={today} onClose={() => setAdding(false)} /></Modal>}
    </div>
  );
}

function NewPocket({ money, today, onClose }: { money: Option[]; today: string; onClose: () => void }) {
  const [target, setTarget] = useState("");
  const [date, setDate] = useState("");
  const satang = parseBaht(target);
  const plan = satang && date > today ? suggestedPlan(satang, 0, Math.max(1, Math.round(daysUntil(today, date) / 30.4))) : null;
  return (
    <ActionForm action={addPocket} submit="สร้างกระเป๋า" cancel={onClose} toast="สร้างกระเป๋าแล้ว" onDone={onClose}>
      <Field label="ชื่อกระเป๋า" name="name" maxLength={40} />
      <SelectField label="แบบ" name="kind" options={[{ value: "GOAL", label: "เก็บตามเป้าหมาย" }, { value: "LOCKED", label: "ล็อกไว้ ห้ามแตะ" }]} />
      <div className="grid grid-cols-2 gap-2.5"><Money label="เป้าหมาย (บาท)" name="target" value={target} onChange={(e) => setTarget(e.target.value)} /><DateField label="ภายในวันที่ (ไม่ใส่ก็ได้)" name="targetDate" today={today} min={today} value={date} onChange={setDate} optional /></div>
      <Money label="ตั้งใจเก็บรอบละ" name="planPerCycle" placeholder={plan ? plain(plan) : "0"} />
      {plan && <p className="text-sm text-soft">ถ้าจะให้ทัน ต้องเก็บรอบละ {formatBaht(plan)} บาท</p>}
      <SelectField label="เก็บไว้ในบัญชี" name="accountId" options={money} />
    </ActionForm>
  );
}
