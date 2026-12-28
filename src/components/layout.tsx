import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

export function CardHead({ title, children }: { title: ReactNode; children?: ReactNode }) {
  return <div className="flex flex-wrap items-center justify-between gap-3"><h2>{title}</h2>{children}</div>;
}

/** หนึ่งบรรทัดในรายการ */
export function Row({ className, ...props }: ComponentProps<"div">) {
  return <div data-slot="row" className={cn("flex items-center gap-3.5 border-t border-line py-[11px] [&>b]:tabular-nums", className)} {...props} />;
}
export function RowText({ title, children, className }: { title: ReactNode; children?: ReactNode; className?: string }) {
  return (
    <div className={cn("flex-1 text-left", className)}>
      <span className="block wrap-anywhere">{title}</span>
      {children && <small className="text-sm text-soft">{children}</small>}
    </div>
  );
}
export const Rows = ({ className, ...props }: ComponentProps<"div">) => <div className={cn("mt-3", className)} {...props} />;
export const Empty = ({ children }: { children: ReactNode }) => <p className="py-3.5 text-sm text-soft">{children}</p>;
export const Dot = ({ color }: { color: string }) => <i className="size-3 flex-none rounded" style={{ background: color }} />;
