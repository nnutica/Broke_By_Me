"use client";

import { ZoomIn, ZoomOut } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { centerCrop, clampCrop, cropSide, drawCrop, MAX_ZOOM, type Crop } from "@/lib/avatar-image";
import { Modal } from "./glass";
import { Button } from "./ui/button";
import { Slider } from "./ui/slider";

const ARROWS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

/** ลากเพื่อเลื่อน ใช้แถบ ลูกกลิ้ง หรือสองนิ้วเพื่อซูม */
export function AvatarCrop({ image, pending, onSave, onClose }: { image: ImageBitmap; pending: boolean; onSave: (c: Crop) => void; onClose: () => void }) {
  const [crop, setCrop] = useState(() => centerCrop(image));
  const canvas = useRef<HTMLCanvasElement>(null);
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  useEffect(() => { if (canvas.current) drawCrop(canvas.current, image, crop); }, [image, crop]);

  const change = (next: (c: Crop) => Crop) => setCrop((c) => clampCrop(image, next(c)));
  const zoomBy = (ratio: number) => change((c) => ({ ...c, zoom: c.zoom * ratio }));
  const move = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const all = fingers.current;
    const from = all.get(e.pointerId);
    if (!from) return;
    const to = { x: e.clientX, y: e.clientY };
    const other = [...all].find(([id]) => id !== e.pointerId)?.[1];
    all.set(e.pointerId, to);
    if (other) {
      const gap = (p: { x: number; y: number }) => Math.max(1, Math.hypot(p.x - other.x, p.y - other.y));
      return zoomBy(gap(to) / gap(from));
    }
    const width = e.currentTarget.clientWidth;
    change((c) => {
      const perPixel = cropSide(image, c.zoom) / width;
      return { ...c, x: c.x - (to.x - from.x) * perPixel, y: c.y - (to.y - from.y) * perPixel };
    });
  };
  const release = (e: React.PointerEvent) => { fingers.current.delete(e.pointerId); };

  return (
    <Modal title="เลือกส่วนที่จะแสดง" onClose={onClose}>
      <canvas
        ref={canvas} width={560} height={560} tabIndex={0} role="img" aria-label="ส่วนของรูปที่จะแสดง ใช้ปุ่มลูกศรเพื่อเลื่อน"
        className="mx-auto aspect-square w-[min(280px,100%)] cursor-grab touch-none rounded-full ring-2 ring-white/60 active:cursor-grabbing"
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); }}
        onPointerMove={move} onPointerUp={release} onPointerCancel={release}
        onWheel={(e) => zoomBy(Math.exp(-e.deltaY / 500))}
        onKeyDown={(e) => {
          const d = ARROWS[e.key];
          if (!d) return;
          e.preventDefault();
          change((c) => { const step = cropSide(image, c.zoom) / 20; return { ...c, x: c.x + d[0] * step, y: c.y + d[1] * step }; });
        }}
      />
      <div className="flex items-center gap-3 text-soft">
        <ZoomOut className="size-5 flex-none" aria-hidden />
        <Slider aria-label="ซูมรูป" min={1} max={MAX_ZOOM} step={0.05} value={[crop.zoom]} onValueChange={([zoom]) => change((c) => ({ ...c, zoom }))} />
        <ZoomIn className="size-5 flex-none" aria-hidden />
      </div>
      <p className="text-center text-sm text-soft">ลากรูปเพื่อเลื่อน</p>
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose}>ยกเลิก</Button>
        <Button disabled={pending} onClick={() => onSave(crop)}>{pending ? "กำลังบันทึก" : "ใช้รูปนี้"}</Button>
      </div>
    </Modal>
  );
}
