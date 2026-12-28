"use client";

import { useEffect, useState } from "react";
import { BACKGROUND_EVENT, loadBackground } from "@/lib/own-background";

export function Background({ kind = "city", tint = 44, lite = false }: { kind?: string; tint?: number; lite?: boolean }) {
  const [own, setOwn] = useState<string | null>(null);
  useEffect(() => {
    if (kind !== "own") return;
    let url: string | null = null;
    let alive = true;
    const load = () => loadBackground().then((blob) => {
      if (!alive) return;
      if (url) URL.revokeObjectURL(url);
      url = blob && URL.createObjectURL(blob);
      setOwn(url);
    }).catch(() => {});
    load();
    window.addEventListener(BACKGROUND_EVENT, load);
    return () => { alive = false; window.removeEventListener(BACKGROUND_EVENT, load); if (url) URL.revokeObjectURL(url); };
  }, [kind]);
  useEffect(() => { document.body.classList.toggle("lite", lite); }, [lite]);
  const image = kind === "own" && own ? own : "/bg-city.jpg";
  return (
    <>
      <style>{`:root{--t:${tint / 100};--d:${image === own ? Math.max(0, (tint - 50) / 110).toFixed(2) : 0}}`}</style>
      <div className="bg" style={{ backgroundImage: `url(${image})` }} />
    </>
  );
}

/** ทั้งจอเป็นสีเทาเมื่อเงินหมด */
export function BrokeFlag({ on }: { on: boolean }) {
  useEffect(() => {
    document.body.classList.toggle("broke", on);
    return () => document.body.classList.remove("broke");
  }, [on]);
  return null;
}
