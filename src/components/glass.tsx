"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, useTransition, type ComponentProps, type ReactNode } from "react";
import type { Action, Result } from "@/lib/result";
import { attachLens } from "@/lib/lens";

export function Glass({ lens, className = "", ...props }: ComponentProps<"div"> & { lens?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => (lens && ref.current ? attachLens(ref.current) : undefined), [lens]);
  return <div ref={ref} className={"glass " + className} {...props} />;
}

// ---------- toast
type Undo = () => Promise<Result>;
const ToastContext = createContext<(message: string, undo?: Undo) => void>(() => {});
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{ message: string; undo?: Undo; id: number } | null>(null);
  const [pending, start] = useTransition();
  const show = useCallback((message: string, undo?: Undo) => setToast({ message, undo, id: Date.now() }), []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(t);
  }, [toast]);
  return (
    <ToastContext value={show}>
      {children}
      <div role="status">
        {toast && (
          <div className="glass toast">
            <span style={{ paddingRight: toast.undo ? 0 : 12 }}>{toast.message}</span>
            {toast.undo && (
              <button className="pill" disabled={pending} onClick={() => start(async () => { const r = await toast.undo!(); show(r.ok ? "ย้อนกลับแล้ว" : r.error); })}>เลิกทำ</button>
            )}
          </div>
        )}
      </div>
    </ToastContext>
  );
}

// ---------- เรียก action
interface RunOptions { toast?: string; undo?: (r: { id?: string }) => Undo | undefined; onDone?: () => void }

/** เรียก server action แล้วแสดง toast เน็ตหลุดก็ยังบอกผู้ใช้ */
export function useAction() {
  const show = useToast();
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
      if (!r.ok) return (o.onError ?? show)(r.error);
      if (o.toast) show(o.toast, o.undo?.(r));
      o.onDone?.();
    });
  }, [show]);
  return [run, pending] as const;
}

export function ActionForm({ action, extra, submit, cancel, children, className = "stack", transform, ...o }: RunOptions & { action: Action; extra?: Record<string, unknown>; submit: string; cancel?: () => void; children: ReactNode; className?: string; transform?: (v: Record<string, unknown>) => Record<string, unknown> }) {
  const [run, pending] = useAction();
  const [error, setError] = useState("");
  return (
    <form className={className} noValidate onSubmit={(e) => {
      e.preventDefault();
      setError("");
      const v = { ...Object.fromEntries(new FormData(e.currentTarget)), ...extra };
      run(action, transform ? transform(v) : v, { ...o, onError: setError });
    }}>
      {children}
      {error && <p className="error" role="alert">{error}</p>}
      <div className={cancel ? "two" : "stack"}>
        {cancel && <button type="button" className="pill" onClick={cancel}>ยกเลิก</button>}
        <button className="pill go" disabled={pending}>{submit}</button>
      </div>
    </form>
  );
}

// ---------- dialog
export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current; d?.showModal(); d?.querySelector<HTMLElement>("input,select")?.focus(); return () => d?.close(); }, []);
  return (
    <dialog ref={ref} className="glass" aria-label={title} onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => e.target === ref.current && onClose()}>
      <div className="stack"><h2>{title}</h2>{children}</div>
    </dialog>
  );
}

export function Field({ label, ...props }: ComponentProps<"input"> & { label: string }) {
  return <label className="stack"><span className="sub">{label}</span><input className="field" autoComplete="off" {...props} /></label>;
}
export const Money = (p: ComponentProps<typeof Field>) => <Field inputMode="decimal" {...p} />;
export function Select({ label, options, ...props }: ComponentProps<"select"> & { label: string; options: { value: string | number; label: string }[] }) {
  return <label className="stack"><span className="sub">{label}</span><select className="field" {...props}>{options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label>;
}

/** key กันบันทึกซ้ำ เปลี่ยนใหม่หลังบันทึกสำเร็จเท่านั้น */
export function useIdempotencyKey() {
  const [key, setKey] = useState(() => crypto.randomUUID());
  return [key, useCallback(() => setKey(crypto.randomUUID()), [])] as const;
}

export const days = Array.from({ length: 31 }, (_, i) => ({ value: i + 1, label: String(i + 1) }));
