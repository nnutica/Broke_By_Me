"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "./icons";

const ITEMS: [string, string, IconName][] = [["/", "หน้าแรก", "home"], ["/transactions", "รายการ", "list"], ["/accounts", "บัญชี", "accounts"], ["/bills", "บิล", "bills"], ["/pockets", "กระเป๋า", "pockets"], ["/tax", "ภาษี", "tax"]];

export function Nav() {
  const path = usePathname();
  return (
    <nav aria-label="เมนูหลัก">
      {ITEMS.map(([href, label, icon]) => (
        <Link key={href} href={href} aria-label={label} aria-current={path === href ? "page" : undefined}><Icon name={icon} /><span>{label}</span></Link>
      ))}
    </nav>
  );
}
