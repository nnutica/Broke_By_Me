"use client";

import Image from "next/image";
import { useSyncExternalStore } from "react";
import { todayBangkok } from "@/domain/cycle";
import { ANNOUNCEMENT as A } from "@/lib/announcement";
import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogTitle } from "./ui/dialog";

const KEY = "announcement";
const listeners = new Set<() => void>();
const subscribe = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };
// ปิดแล้วไม่ขึ้นอีกในแท็บนี้ เปิดเว็บใหม่หรือ login ใหม่ถึงขึ้นอีกครั้ง
const waiting = () => {
  if (!A || todayBangkok() > A.until) return false;
  try { return sessionStorage.getItem(KEY) !== A.id; } catch { return false; }
};
const close = () => { try { sessionStorage.setItem(KEY, A!.id); } catch {} listeners.forEach((f) => f()); };
/** เรียกตอนออกจากระบบ */
export const resetAnnouncement = () => { try { sessionStorage.removeItem(KEY); } catch {} };

export const useAnnouncementOpen = () => useSyncExternalStore(subscribe, waiting, () => false);

export function Announcement() {
  const open = useAnnouncementOpen();
  if (!A) return null;
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) close(); }}>
      <DialogContent aria-describedby={undefined} showCloseButton={false} className="w-[min(520px,calc(100vw-2rem),calc((100dvh-7.5rem)*.75))] max-w-none gap-2.5 p-2.5 sm:max-w-none">
        <DialogTitle className="sr-only">ประกาศ</DialogTitle>
        {/* ในรูปมีภาพปุ่ม คนจะแตะที่รูป จึงให้ปิดได้เหมือนกัน */}
        <Image src={A.image} alt={A.alt} width={A.width} height={A.height} loading="eager" sizes="520px" onClick={close} className="h-auto w-full cursor-pointer rounded-[18px]" />
        <Button autoFocus className="min-h-[52px] text-lg" onClick={close}>{A.button}</Button>
      </DialogContent>
    </Dialog>
  );
}
