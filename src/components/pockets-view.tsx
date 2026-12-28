"use client";

import { useState, type CSSProperties } from "react";
import { addPocket, closePocket, putIn, takeOut } from "@/app/actions";
import { daysUntil } from "@/domain/cycle";
import { formatBaht, parseBaht } from "@/domain/money";
import { suggestedPlan } from "@/domain/pocket";
import { plain } from "@/lib/labels";
import type { PocketView } from "@/server/pockets";
import { ActionForm, Field, Glass, Modal, Money, Select, useAction } from "./glass";
import type { AccountOption } from "./transactions";

const COLORS = [["#5fb8ff", "#2a62d8"], ["#ff9d6b", "#d3503f"], ["#b6e02a", "#5f9412"], ["#f39be0", "#9a3fa8"], ["#6fe3cf", "#1d8f86"], ["#ffd166", "#c98216"]];

export function PocketsView({ pockets, accounts, today }: { pockets: PocketView[]; accounts: AccountOption[]; today: string }) {
  const [move, setMove] = useState<{ id: string; put: boolean } | null>(null);
  const [adding, setAdding] = useState(false);
  const [run, pending] = useAction();
  const money = accounts.filter((a) => a.type !== "CARD").map((a) => ({ value: a.id, label: a.name }));
  const picked = pockets.find((p) => p.id === move?.id);
  return (
    <div className="pks">
      {pockets.map((p, i) => {
        const level = Math.max(4, Math.min(100, (p.held / p.target) * 100) * 0.86);
        const [c1, c2] = COLORS[i % COLORS.length];
        return (
          <Glass key={p.id} className="pk" style={{ "--c1": c1 + "cc", "--c2": c2 + "dd" } as CSSProperties}>
            <div className="liq" style={{ height: level + "%" }}><svg viewBox="0 0 200 16" preserveAspectRatio="none" aria-hidden="true"><path d="M0 16V9C34-3 66-1 100 8s66 9 100-1v9z" /></svg></div>
            <div><h2>{p.name}</h2><p>{p.accountLabel}</p><p>{p.held >= p.target ? "ถึงเป้าแล้ว" : p.planRemaining ? `รอบนี้ตั้งใจเก็บอีก ${formatBaht(p.planRemaining)}` : p.planPerCycle ? "เก็บครบรอบนี้แล้ว" : p.kind === "LOCKED" ? "ล็อกไว้" : ""}</p></div>
            <div>
              <div className="m">{formatBaht(p.held)}</div>
              <p style={{ marginBottom: 14 }}>จากเป้า {formatBaht(p.target)} บาท</p>
              <div className="wrap">
                <button className="pill" onClick={() => setMove({ id: p.id, put: true })}>เก็บเพิ่ม</button>
                {p.held > 0 ? <button className="pill" onClick={() => setMove({ id: p.id, put: false })}>ถอนออก</button>
                  : <button className="pill" disabled={pending} onClick={() => run(closePocket, { id: p.id }, { toast: `ปิดกระเป๋า ${p.name} แล้ว` })}>ปิดกระเป๋า</button>}
              </div>
            </div>
          </Glass>
        );
      })}
      <button className="newpk" onClick={() => setAdding(true)}>สร้างกระเป๋าใหม่</button>
      {move && picked && (
        <Modal title={(move.put ? "เก็บเข้า " : "ถอนจาก ") + picked.name} onClose={() => setMove(null)}>
          <ActionForm action={move.put ? putIn : takeOut} extra={{ id: picked.id }} submit={move.put ? "เก็บเงิน" : "ถอนเงิน"} cancel={() => setMove(null)} toast={move.put ? "เก็บเงินแล้ว" : "ถอนเงินแล้ว"} onDone={() => setMove(null)}>
            <Money label={move.put ? "จะเก็บเท่าไหร่" : `จะถอนเท่าไหร่ (มีอยู่ ${formatBaht(picked.held)})`} name="amount" defaultValue={move.put && picked.planRemaining ? plain(picked.planRemaining) : ""} />
            <Select label={move.put ? "ใช้เงินจากบัญชี" : "ย้ายไปบัญชี"} name="accountId" options={money} defaultValue={picked.accountId} />
            <p className="sub">ถ้าเลือกบัญชีอื่น แอพจะจดเป็นรายการโอนให้ด้วย อย่าลืมโอนจริงในแอพธนาคาร</p>
          </ActionForm>
        </Modal>
      )}
      {adding && <Modal title="สร้างกระเป๋าใหม่" onClose={() => setAdding(false)}><NewPocket money={money} today={today} onClose={() => setAdding(false)} /></Modal>}
    </div>
  );
}

function NewPocket({ money, today, onClose }: { money: { value: string; label: string }[]; today: string; onClose: () => void }) {
  const [target, setTarget] = useState("");
  const [date, setDate] = useState("");
  const satang = parseBaht(target);
  const plan = satang && date > today ? suggestedPlan(satang, 0, Math.max(1, Math.round(daysUntil(today, date) / 30.4))) : null;
  return (
    <ActionForm action={addPocket} submit="สร้างกระเป๋า" cancel={onClose} toast="สร้างกระเป๋าแล้ว" onDone={onClose}>
      <Field label="ชื่อกระเป๋า" name="name" maxLength={40} />
      <Select label="แบบ" name="kind" options={[{ value: "GOAL", label: "เก็บตามเป้าหมาย" }, { value: "LOCKED", label: "ล็อกไว้ ห้ามแตะ" }]} />
      <div className="two"><Money label="เป้าหมาย (บาท)" name="target" value={target} onChange={(e) => setTarget(e.target.value)} /><Field label="ภายในวันที่ (ไม่ใส่ก็ได้)" name="targetDate" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div>
      <Money label="ตั้งใจเก็บรอบละ" name="planPerCycle" placeholder={plan ? plain(plan) : "0"} />
      {plan && <p className="sub">ถ้าจะให้ทัน ต้องเก็บรอบละ {formatBaht(plan)} บาท</p>}
      <Select label="เก็บไว้ในบัญชี" name="accountId" options={money} />
    </ActionForm>
  );
}
