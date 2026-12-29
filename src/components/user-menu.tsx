"use client";

import { ChevronDown, LogOut, Settings, Trophy } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { resetAnnouncement } from "./announcement";
import { Modal, notify } from "./glass";
import { Button } from "./ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "./ui/dropdown-menu";
import { UserAvatar } from "./user-avatar";

export function UserMenu({ name, avatarId }: { name: string; avatarId: string | null }) {
  const [leaving, setLeaving] = useState(false);
  const [busy, setBusy] = useState(false);
  const signOut = async () => {
    setBusy(true);
    const { error } = await authClient.signOut().catch(() => ({ error: true }));
    if (!error) {
      resetAnnouncement();
      return location.assign("/login");
    }
    setBusy(false);
    notify("ออกจากระบบไม่สำเร็จ ลองอีกครั้ง");
  };
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger aria-label={`เมนูของ ${name}`} className="group flex min-h-11 max-w-60 cursor-pointer items-center gap-2.5 rounded-full bg-[#0e111e]/55 pr-3.5 pl-1.5 inset-ring inset-ring-white/28 hover:bg-white/20">
          <UserAvatar name={name} version={avatarId} />
          <span className="truncate">{name}</span>
          <ChevronDown className="size-4 flex-none text-soft transition-transform group-data-[state=open]:rotate-180" aria-hidden />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem asChild><Link href="/achievements"><Trophy />Achievement</Link></DropdownMenuItem>
          <DropdownMenuItem asChild><Link href="/settings"><Settings />ตั้งค่า</Link></DropdownMenuItem>
          <DropdownMenuItem onSelect={() => setLeaving(true)}><LogOut />ออกจากระบบ</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {leaving && (
        <Modal title="ออกจากระบบไหม" onClose={() => setLeaving(false)}>
          <p>ข้อมูลยังอยู่ครบ กลับมาเข้าด้วยบัญชีเดิมได้ทุกเมื่อ</p>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setLeaving(false)}>ยกเลิก</Button>
            <Button disabled={busy} onClick={signOut}>{busy ? "กำลังออก" : "ออกจากระบบ"}</Button>
          </div>
        </Modal>
      )}
    </>
  );
}
