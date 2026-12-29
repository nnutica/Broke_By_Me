"use client";

import { useEffect, useRef, useState } from "react";
import { confirmSalary, movePayDate } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { addDays, thaiDay } from "@/domain/cycle";
import { formatBaht } from "@/domain/money";
import { LEVELS, percentLeft, type Level } from "@/domain/level";
import type { Spendable } from "@/domain/spendable";
import { plain } from "@/lib/labels";
import { cn } from "@/lib/utils";
import { DateField } from "./date-field";
import { ActionForm, Glass, Modal, Money, SelectField, useIdempotencyKey } from "./glass";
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

export function Hero({ s, spent, level, today, payDate, accounts, expectedNet }: { s: Spendable; spent: number; level: Level; today: string; payDate: string; accounts: AccountOption[]; expectedNet: number }) {
  const [moving, setMoving] = useState(false);
  const shown = useCountTo(s.available);
  const text = formatBaht(shown);
  const left = percentLeft(s.available, spent);
  const { color, label } = LEVELS[level];
  return (
    <Glass lens className="col-span-full flex min-h-[270px] flex-col justify-between gap-5 p-[26px] text-lg md:col-span-5 md:min-h-[328px]">
      {s.status === "awaiting-salary" ? <Payday payDate={payDate} accounts={accounts} expectedNet={expectedNet} available={s.available} onLater={() => setMoving(true)} /> : (
        <>
          <div>
            <p>{s.available < 0 ? "ใช้เกินไปแล้ว" : s.available === 0 ? "หมดพอดีเป๊ะ" : "ใช้ได้อีก"}</p>
            <div className={cn("mt-1.5 mb-2.5 font-semibold tracking-tighter tabular-nums transition-colors duration-600", text.length > 7 ? "text-[clamp(44px,5vw,72px)]/none" : "text-[clamp(56px,7.4vw,108px)]/none")} style={{ color: level === "ok" ? undefined : color }} aria-live="polite" data-testid="available">{text}</div>
            <p>{s.available > 0 ? `วันละ ${formatBaht(s.perDay)} บาท จนถึงวันเงินเดือนออก` : "Zero Balance Wallet Cry ทนอีกนิด เงินจะออกแล้ว"}</p>
          </div>
          <div>
            <div className="h-3.5 overflow-hidden rounded-full bg-black/35 shadow-[inset_0_1px_4px_rgba(0,0,0,.5)]"><div className="h-full rounded-full transition-[width,background-color] duration-600" style={{ width: left + "%", backgroundColor: color, backgroundImage: "linear-gradient(rgba(255,255,255,.45), transparent 45%, rgba(0,0,0,.18))" }} /></div>
            <p className="mt-2 text-base" data-testid="level"><span className="font-semibold" style={{ color }}>{level === "low" && left > 50 ? "ใช้เร็วไปหน่อย" : label}</span>{s.available > 0 && ` เหลือ ${left}% ของรอบนี้`}</p>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-3 text-base"><span>อีก {s.daysLeft} วัน เงินออก {thaiDay(payDate)}</span><Button variant="secondary" onClick={() => setMoving(true)}>เปลี่ยนวันเงินออก</Button></div>
          </div>
        </>
      )}
      {moving && (
        <Modal title="รอบนี้เงินออกวันไหน" onClose={() => setMoving(false)}>
          <ActionForm action={movePayDate} submit="เปลี่ยนวัน" cancel={() => setMoving(false)} toast="เปลี่ยนวันเงินออกแล้ว" onDone={() => setMoving(false)}>
            <DateField label="วันเงินออกของรอบนี้" name="date" today={today} min={addDays(today, 1)} max={addDays(today, 62)} defaultValue={payDate > today ? payDate : addDays(today, 1)} />
            <p className="text-sm text-soft">รอบถัดไปกลับไปใช้วันเดิม ถ้าจะเปลี่ยนถาวร ไปที่หน้าตั้งค่า</p>
          </ActionForm>
        </Modal>
      )}
    </Glass>
  );
}

function Payday({ payDate, accounts, expectedNet, available, onLater }: { payDate: string; accounts: AccountOption[]; expectedNet: number; available: number; onLater: () => void }) {
  const [key, next] = useIdempotencyKey();
  return (
    <div className="grid content-start gap-3.5 text-base">
      <h2 className="text-[28px]">เงินเดือนเข้าแล้วหรือยัง</h2>
      <p>กำหนด {thaiDay(payDate)} ตอนนี้เหลือ {formatBaht(available)} บาท ยืนยันแล้วจะเริ่มรอบใหม่ให้</p>
      <ActionForm action={confirmSalary} extra={{ idempotencyKey: key }} submit="เข้าแล้ว เริ่มรอบใหม่" toast="เงินเข้าแล้ว เริ่มรอบใหม่" onDone={next}>
        <div className="grid grid-cols-2 gap-2.5">
          <Money label="ยอดที่เข้าจริง" name="net" defaultValue={expectedNet > 0 ? plain(expectedNet) : ""} />
          <SelectField label="เข้าบัญชี" name="accountId" options={accounts.filter((a) => a.type !== "CARD").map((a) => ({ value: a.id, label: a.name }))} />
        </div>
      </ActionForm>
      <Button variant="link" className="justify-self-start px-0" onClick={onLater}>ยังไม่เข้า เลื่อนวันเงินออก</Button>
    </div>
  );
}
