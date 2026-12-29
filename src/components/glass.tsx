"use client";

import { useCallback, useEffect, useId, useRef, useState, useTransition, type ComponentProps, type ReactNode } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { attachLens } from "@/lib/lens";
import type { Action, Result } from "@/lib/result";
import { cn } from "@/lib/utils";

export function Glass({ lens, className, ...props }: ComponentProps<"div"> & { lens?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => (lens && ref.current ? attachLens(ref.current) : undefined), [lens]);
  return <div ref={ref} className={cn("glass", className)} {...props} />;
}
export const Card = ({ className, ...props }: ComponentProps<typeof Glass>) => <Glass className={cn("p-[22px]", className)} {...props} />;

// ---------- แจ้งเตือน
type Undo = () => Promise<Result>;

/** มีแจ้งเตือนทีละอัน อันใหม่แทนอันเก่า */
export function notify(message: string, undo?: Undo) {
  toast(message, {
    id: "app",
    duration: 6000,
    action: undo && { label: "เลิกทำ", onClick: (e) => { e.preventDefault(); undo().then((r) => notify(r.ok ? "ย้อนกลับแล้ว" : r.error)).catch(() => notify("ต่อ server ไม่ได้ ลองอีกครั้ง")); } },
  });
}

// ---------- เรียก action
/** event บน window หลังบันทึกสำเร็จทุกครั้ง */
export const SAVED = "saved";
interface RunOptions { toast?: string; undo?: (r: { id?: string }) => Undo | undefined; onDone?: () => void }

/** เรียก server action แล้วแจ้งผล เน็ตหลุดก็ยังบอกผู้ใช้ */
export function useAction() {
  const [pending, start] = useTransition();
  const run = useCallback((action: Action, input: Record<string, unknown>, o: RunOptions & { onError?: (message: string) => void } = {}) => {
    start(async () => {
      let r: Result;
      try {
        r = await action(input);
      } catch (e) {
        if (e && typeof e === "object" && "digest" in e) throw e; // redirect
        r = { ok: false, error: "ต่อ server ไม่ได้ เช็กอินเทอร์เน็ตแล้วลองอีกครั้ง" };
      }
      if (!r) return; // กำลังเปลี่ยนหน้า
      if (!r.ok) return (o.onError ?? notify)(r.error);
      window.dispatchEvent(new Event(SAVED));
      if (o.toast) notify(o.toast, o.undo?.(r));
      o.onDone?.();
    });
  }, []);
  return [run, pending] as const;
}

export const ErrorText = ({ children }: { children: ReactNode }) => <p role="alert" className="font-medium text-destructive">{children}</p>;

export function ActionForm({ action, extra, submit, cancel, children, transform, ...o }: RunOptions & { action: Action; extra?: Record<string, unknown>; submit: string; cancel?: () => void; children: ReactNode; transform?: (v: Record<string, unknown>) => Record<string, unknown> }) {
  const [run, pending] = useAction();
  const [error, setError] = useState("");
  return (
    <form className="grid content-start gap-3.5" noValidate onSubmit={(e) => {
      e.preventDefault();
      e.stopPropagation();
      setError("");
      const v = { ...Object.fromEntries(new FormData(e.currentTarget)), ...extra };
      run(action, transform ? transform(v) : v, { ...o, onError: setError });
    }}>
      {children}
      {error && <ErrorText>{error}</ErrorText>}
      <div className={cn("grid gap-2.5", cancel && "grid-cols-2")}>
        {cancel && <Button type="button" variant="secondary" onClick={cancel}>ยกเลิก</Button>}
        <Button disabled={pending}>{submit}</Button>
      </div>
    </form>
  );
}

// ---------- popup
export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent aria-describedby={undefined}><DialogTitle>{title}</DialogTitle>{children}</DialogContent>
    </Dialog>
  );
}

// ---------- ช่องกรอก
const box = "grid content-start gap-1.5";

export function Field({ label, className, ...props }: ComponentProps<"input"> & { label: string }) {
  const id = useId();
  return <div className={cn(box, className)}><Label htmlFor={id}>{label}</Label><Input id={id} autoComplete="off" {...props} /></div>;
}
export const Money = (p: ComponentProps<typeof Field>) => <Field inputMode="decimal" {...p} />;

export interface Option { value: string | number; label: string }
/** ใส่ label เมื่ออยากให้มีชื่อช่องข้างบน ใส่ aria-label เมื่อไม่อยากให้เห็น */
export function SelectField({ label, options, name, value, defaultValue, onChange, className, "aria-label": ariaLabel }: { label?: string; options: Option[]; name?: string; value?: string | number; defaultValue?: string | number; onChange?: (value: string) => void; className?: string; "aria-label"?: string }) {
  const id = useId();
  const select = (
    <Select name={name} value={value === undefined ? undefined : String(value)} defaultValue={value === undefined ? String(defaultValue ?? options[0]?.value ?? "") : undefined} onValueChange={onChange}>
      <SelectTrigger id={id} aria-label={ariaLabel} className={label ? undefined : className}><SelectValue /></SelectTrigger>
      <SelectContent>{options.map((o) => <SelectItem key={o.value} value={String(o.value)}>{o.label}</SelectItem>)}</SelectContent>
    </Select>
  );
  return label ? <div className={cn(box, className)}><Label htmlFor={id}>{label}</Label>{select}</div> : select;
}

export function SwitchRow({ children, ...props }: ComponentProps<typeof Switch>) {
  const id = useId();
  return <div className="flex min-h-11 items-center gap-3"><Switch id={id} {...props} /><Label htmlFor={id} className="cursor-pointer text-base text-white">{children}</Label></div>;
}

/** เลือกหนึ่งอย่างจากไม่กี่ตัว */
export function Segments<T extends string>({ value, onChange, options, label, chips }: { value: T; onChange: (v: T) => void; options: { value: T; label: string }[]; label: string; chips?: boolean }) {
  return (
    <ToggleGroup type="single" value={value} onValueChange={(v) => v && onChange(v as T)} aria-label={label} variant={chips ? "outline" : "default"} spacing={chips ? 2 : 0} className={chips ? "w-auto flex-wrap" : undefined}>
      {options.map((o) => <ToggleGroupItem key={o.value} value={o.value}>{o.label}</ToggleGroupItem>)}
    </ToggleGroup>
  );
}

/** key กันบันทึกซ้ำ เปลี่ยนใหม่หลังบันทึกสำเร็จเท่านั้น */
export function useIdempotencyKey() {
  const [key, setKey] = useState(() => crypto.randomUUID());
  return [key, useCallback(() => setKey(crypto.randomUUID()), [])] as const;
}

export const days = Array.from({ length: 31 }, (_, i) => ({ value: i + 1, label: String(i + 1) }));
