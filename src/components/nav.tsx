"use client";

import { CreditCard, House, List, Percent, PiggyBank, ReceiptText, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { LinkSpinner } from "./pending";

const ITEMS: [string, string, LucideIcon][] = [["/", "หน้าแรก", House], ["/transactions", "รายการ", List], ["/accounts", "บัญชี", CreditCard], ["/bills", "บิล", ReceiptText], ["/pockets", "กระเป๋า", PiggyBank], ["/tax", "ภาษี", Percent]];

/** แถบข้างบนจอใหญ่ กลายเป็นแถบล่างบนจอเล็ก */
export function Nav() {
  const path = usePathname();
  return (
    <nav aria-label="เมนูหลัก" className="flex gap-0.5 lg:grid lg:gap-1.5">
      {ITEMS.map(([href, label, Icon]) => {
        const here = path === href;
        return (
          <Link key={href} href={href} aria-label={label} aria-current={here ? "page" : undefined} className={cn("flex min-h-[46px] items-center gap-3 rounded-full px-3.5 whitespace-nowrap", here ? "bg-linear-to-b from-white/30 to-white/15 font-semibold shadow-[inset_0_1px_0_rgba(255,255,255,.6),0_6px_16px_rgba(0,0,0,.22)]" : "text-soft hover:bg-white/10 hover:text-white")}>
            <Icon className={cn("size-5 flex-none", here && "text-lime")} />
            <span className={cn(!here && "max-md:hidden")}>{label}</span>
            <LinkSpinner className="ml-auto max-lg:hidden" />
          </Link>
        );
      })}
    </nav>
  );
}
