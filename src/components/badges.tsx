"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { saveShelf } from "@/app/actions";
import { badgeImage, findBadge, isSecret, SHELF_MAX, type Badge } from "@/lib/badges";
import { cn } from "@/lib/utils";
import { useAnnouncementOpen } from "./announcement";
import { Card, Modal, SAVED, useAction } from "./glass";
import { CardHead } from "./layout";
import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogTitle } from "./ui/dialog";

export function BadgeImage({ badge, locked, className }: { badge: Badge; locked?: boolean; className?: string }) {
  // รูป Side Quest เป็นแนวตั้ง
  const hidden = locked && isSecret(badge);
  const tall = isSecret(badge) && !locked;
  // eslint-disable-next-line @next/next/no-img-element -- รูปเล็กและย่อมาแล้ว ไม่ต้องให้ Vercel แปลงอีก
  return <img src={hidden ? "/badges/secret.webp" : badgeImage(badge)} alt="" width={tall ? 240 : 245} height={tall ? 320 : 214} loading="lazy" className={cn("h-auto w-full object-contain", tall ? "aspect-[3/4]" : "aspect-[8/7]", hidden ? "opacity-80 brightness-75" : locked && "blur-[3px] brightness-[.38] grayscale", className)} />;
}

const post = async (body: object): Promise<string[]> => {
  const r = await fetch("/api/achievements", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  return r.ok ? (await r.json()).badges : [];
};

/** ถาม server ตอนเปิดแอพและหลังบันทึกทุกครั้ง ถามไม่ได้ก็เงียบไว้ รอบหน้าค่อยโชว์ */
export function BadgePopup() {
  const router = useRouter();
  const news = useAnnouncementOpen();
  const [queue, setQueue] = useState<string[]>([]);
  useEffect(() => {
    const check = () => void post({}).then(setQueue).catch(() => {});
    check();
    window.addEventListener(SAVED, check);
    return () => window.removeEventListener(SAVED, check);
  }, []);
  const badge = findBadge(queue[0] ?? "");
  if (!badge || news) return null;
  const next = () => {
    setQueue((q) => q.slice(1));
    post({ seen: [badge.id] }).then(() => router.refresh()).catch(() => {});
  };
  return (
    <Dialog open onOpenChange={(open) => !open && next()}>
      <DialogContent key={badge.id} aria-describedby={undefined} showCloseButton={false} className="max-w-[360px] justify-items-center gap-3 text-center">
        <p className="text-soft">ปลดล็อกแล้ว</p>
        <BadgeImage badge={badge} className="max-w-[245px] drop-shadow-[0_14px_30px_rgba(118,185,0,.45)]" />
        <DialogTitle className="w-full pr-0 text-center text-[26px]">{badge.name}</DialogTitle>
        <Button autoFocus className="w-full" onClick={next}>{queue.length > 1 ? `ดูอันต่อไป (อีก ${queue.length - 1})` : "รับไว้ทั้งน้ำตา"}</Button>
      </DialogContent>
    </Dialog>
  );
}

const known = (ids: string[]) => ids.map(findBadge).filter((b) => b !== undefined);

/** ชั้นโชว์ Badge บนหน้าแรก */
export function BadgeShelf({ earned, shelf }: { earned: string[]; shelf: string[] }) {
  const [picking, setPicking] = useState(false);
  const shown = known(shelf);
  return (
    <Card className="col-span-full">
      <CardHead title="Badge ของฉัน">{earned.length > 0 && <Button variant="secondary" onClick={() => setPicking(true)}>เลือก Badge</Button>}</CardHead>
      {shown.length > 0 ? (
        <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-6 lg:grid-cols-4">
          {shown.map((b) => <li key={b.id} className="grid content-start justify-items-center gap-2 text-center"><BadgeImage badge={b} className="aspect-auto h-[140px] sm:h-[190px]" /><b>{b.name}</b></li>)}
        </ul>
      ) : <p className="mt-3 text-soft">{earned.length ? `มี ${earned.length} อันแล้ว เลือกมาโชว์ได้ ${SHELF_MAX} อัน` : "ยังไม่มี Badge ใช้ชีวิตไปเดี๋ยวก็ได้เอง"}</p>}
      {picking && <Modal title={`เลือก Badge มาโชว์ ไม่เกิน ${SHELF_MAX} อัน`} onClose={() => setPicking(false)}><ShelfPicker earned={known(earned)} shelf={shown.map((b) => b.id)} onClose={() => setPicking(false)} /></Modal>}
    </Card>
  );
}

function ShelfPicker({ earned, shelf, onClose }: { earned: Badge[]; shelf: string[]; onClose: () => void }) {
  const [picked, setPicked] = useState(shelf);
  const [run, pending] = useAction();
  const full = picked.length >= SHELF_MAX;
  return (
    <>
      <ul className="-mx-1 grid max-h-[55dvh] grid-cols-2 gap-2.5 overflow-y-auto p-1 sm:grid-cols-3">
        {earned.map((b) => {
          const at = picked.indexOf(b.id);
          const on = at >= 0;
          return (
            <li key={b.id} className="grid">
              <button type="button" aria-pressed={on} disabled={!on && full} onClick={() => setPicked((p) => (on ? p.filter((x) => x !== b.id) : [...p, b.id]))} className={cn("relative grid cursor-pointer content-start justify-items-center gap-1.5 rounded-[18px] p-2.5 text-center text-sm disabled:cursor-not-allowed disabled:opacity-40", on ? "bg-lime/15 inset-ring-2 inset-ring-lime" : "bg-black/25 hover:bg-white/10")}>
                <BadgeImage badge={b} className="aspect-auto h-[100px]" />
                {b.name}
                {on && <span aria-hidden className="absolute top-1.5 right-1.5 grid size-6 place-items-center rounded-full bg-lime text-sm font-semibold text-ink">{at + 1}</span>}
              </button>
            </li>
          );
        })}
      </ul>
      <p className="text-sm text-soft" aria-live="polite">เลือกแล้ว {picked.length} จาก {SHELF_MAX} โชว์เรียงตามลำดับที่กด</p>
      <div className="grid grid-cols-2 gap-2.5">
        <Button variant="secondary" onClick={onClose}>ยกเลิก</Button>
        <Button disabled={pending} onClick={() => run(saveShelf, { badges: picked }, { toast: "บันทึกแล้ว", onDone: onClose })}>บันทึก</Button>
      </div>
    </>
  );
}

/** Badge ที่ได้แล้ว กดดูเฉลยว่าได้มาเพราะอะไร */
export function EarnedBadge({ badge, on, how }: { badge: Badge; on: string; how: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="grid cursor-pointer content-start justify-items-center gap-1.5 rounded-[18px] text-center transition-transform hover:scale-[1.03] motion-reduce:transition-none">
        <BadgeImage badge={badge} className="max-w-[196px]" />
        <b>{badge.name}</b>
        <small className="text-sm text-soft">ได้เมื่อ {on}</small>
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent aria-describedby={undefined} className="max-w-[360px] justify-items-center gap-3 text-center">
          <BadgeImage badge={badge} className="max-w-[245px] drop-shadow-[0_14px_30px_rgba(118,185,0,.45)]" />
          <DialogTitle className="w-full pr-0 text-center text-[26px]">{badge.name}</DialogTitle>
          <div className="w-full rounded-[18px] bg-black/25 p-4">
            <p className="text-sm text-soft">ได้มาเพราะ</p>
            <p className="text-lg font-semibold">{how}</p>
          </div>
          <p className="text-sm text-soft">ได้เมื่อ {on}</p>
        </DialogContent>
      </Dialog>
    </>
  );
}
