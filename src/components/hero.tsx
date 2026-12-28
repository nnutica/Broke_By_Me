"use client";

import { useEffect, useRef, useState } from "react";
import { confirmSalary, movePayDate } from "@/app/actions";
import { addDays, thaiDay } from "@/domain/cycle";
import { formatBaht } from "@/domain/money";
import type { Spendable } from "@/domain/spendable";
import { plain } from "@/lib/labels";
import { ActionForm, Field, Glass, Modal, Money, Select, useIdempotencyKey } from "./glass";
import type { AccountOption } from "./transactions";

function useCountTo(target: number) {
  const [shown, setShown] = useState(target);
  const from = useRef(target);
  useEffect(() => {
    const start = from.current;
    if (start === target) return;
    const instant = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t0 = performance.now();
    let id = requestAnimationFrame(function step(t) {
      const k = instant ? 1 : Math.min(1, (t - t0) / 500);
      const v = k < 1 ? Math.round((start + (target - start) * (1 - (1 - k) ** 3)) / 100) * 100 : target;
      from.current = v;
      setShown(v);
      if (k < 1) id = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(id);
  }, [target]);
  return shown;
}

export function Hero({ s, spent, today, payDate, accounts, expectedNet }: { s: Spendable; spent: number; today: string; payDate: string; accounts: AccountOption[]; expectedNet: number }) {
  const [moving, setMoving] = useState(false);
  const shown = useCountTo(s.available);
  const text = formatBaht(shown);
  const left = Math.max(0, Math.min(100, (s.available / Math.max(1, s.available + spent)) * 100));
  return (
    <Glass lens className="hero">
      {s.status === "awaiting-salary" ? <Payday payDate={payDate} accounts={accounts} expectedNet={expectedNet} available={s.available} onLater={() => setMoving(true)} /> : (
        <>
          <div>
            <p>{s.available < 0 ? "ใช้เกินไปแล้ว" : s.available === 0 ? "หมดพอดีเป๊ะ" : "ใช้ได้อีก"}</p>
            <div className={"big" + (text.length > 7 ? " long" : "")} aria-live="polite" data-testid="available">{text}</div>
            <p>{s.available > 0 ? `วันละ ${formatBaht(s.perDay)} บาท จนถึงวันเงินเดือนออก` : "Zero Balance Wallet Cry ทนอีกนิด เงินจะออกแล้ว"}</p>
          </div>
          <div>
            <div className="life"><i style={{ width: left + "%" }} /></div>
            <div className="head" style={{ marginTop: 12 }}><span>อีก {s.daysLeft} วัน เงินออก {thaiDay(payDate)}</span><button className="pill" onClick={() => setMoving(true)}>เปลี่ยนวันเงินออก</button></div>
          </div>
        </>
      )}
      {moving && (
        <Modal title="รอบนี้เงินออกวันไหน" onClose={() => setMoving(false)}>
          <ActionForm action={movePayDate} submit="เปลี่ยนวัน" cancel={() => setMoving(false)} toast="เปลี่ยนวันเงินออกแล้ว" onDone={() => setMoving(false)}>
            <Field label="วันเงินออกของรอบนี้" name="date" type="date" min={addDays(today, 1)} max={addDays(today, 62)} defaultValue={payDate > today ? payDate : addDays(today, 1)} />
            <p className="sub">รอบถัดไปกลับไปใช้วันเดิม ถ้าจะเปลี่ยนถาวร ไปที่หน้าตั้งค่า</p>
          </ActionForm>
        </Modal>
      )}
    </Glass>
  );
}

function Payday({ payDate, accounts, expectedNet, available, onLater }: { payDate: string; accounts: AccountOption[]; expectedNet: number; available: number; onLater: () => void }) {
  const [key, next] = useIdempotencyKey();
  return (
    <div className="stack">
      <h2 style={{ fontSize: 28 }}>เงินเดือนเข้าแล้วหรือยัง</h2>
      <p>กำหนด {thaiDay(payDate)} ตอนนี้เหลือ {formatBaht(available)} บาท ยืนยันแล้วจะเริ่มรอบใหม่ให้</p>
      <ActionForm action={confirmSalary} extra={{ idempotencyKey: key }} submit="เข้าแล้ว เริ่มรอบใหม่" toast="เงินเข้าแล้ว เริ่มรอบใหม่" onDone={next}>
        <div className="two">
          <Money label="ยอดที่เข้าจริง" name="net" defaultValue={expectedNet > 0 ? plain(expectedNet) : ""} />
          <Select label="เข้าบัญชี" name="accountId" options={accounts.filter((a) => a.type !== "CARD").map((a) => ({ value: a.id, label: a.name }))} />
        </div>
      </ActionForm>
      <button className="link" onClick={onLater}>ยังไม่เข้า เลื่อนวันเงินออก</button>
    </div>
  );
}
