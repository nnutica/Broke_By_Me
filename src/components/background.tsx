"use client";

import { useEffect, useState } from "react";
import { BACKGROUNDS, findBackground, OWN } from "@/lib/backgrounds";
import { BACKGROUND_EVENT, loadBackground } from "@/lib/own-background";

export function Background({ kind = BACKGROUNDS[0].key, tint = BACKGROUNDS[0].tint, lite = false }: { kind?: string; tint?: number; lite?: boolean }) {
  const [own, setOwn] = useState<string | null>(null);
  useEffect(() => {
    if (kind !== OWN) return;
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
  const preset = findBackground(kind);
  const image = kind === OWN && own ? own : preset.src;
  const dim = image === own ? Math.max(0, (tint - 50) / 110) : preset.dim;
  return (
    <>
      <style>{`:root{--tint:${tint / 100};--dim:${dim.toFixed(2)}}`}</style>
      <div className="scene" style={{ backgroundImage: `url(${image})` }} />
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
