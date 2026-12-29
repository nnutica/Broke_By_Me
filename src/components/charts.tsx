"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { addDays, thaiDay } from "@/domain/cycle";
import type { Forecast } from "@/domain/forecast";
import { formatBaht } from "@/domain/money";
import { Card, Segments } from "./glass";
import { CardHead, Dot } from "./layout";

const baht = (s: number) => formatBaht(Math.round(s / 100) * 100);

export function FlowCard(p: { start: string; today: string; daysLeft: number; perDay: number; available: number; history: number[]; spendByDay: number[]; forecast: Forecast; color: string }) {
  const [mode, setMode] = useState<"line" | "bar">("line");
  const [hover, setHover] = useState<number | null>(null);
  const [size, setSize] = useState({ w: 0, h: 210 });
  const ref = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const el = ref.current!;
    const o = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    o.observe(el);
    return () => o.disconnect();
  }, []);

  const now = p.history.length - 1;
  const total = now + Math.max(1, p.daysLeft);
  const avg = p.forecast.enough ? p.forecast.avgPerDay : 0;
  const line = [...p.history, ...Array.from({ length: total - now }, (_, i) => p.available - avg * (i + 1))];
  const dayName = (i: number) => thaiDay(addDays(p.start, i));
  const title = p.available <= 0 ? "เงินหมดก่อนเงินเดือนออก"
    : !p.forecast.enough ? "จดสัก 2-3 วัน แล้วจะทายให้ว่าเงินพอไหม"
    : mode === "bar" ? `7 วันล่าสุดใช้เฉลี่ยวันละ ${baht(avg)} บาท`
    : p.forecast.runsOutInDays === null ? `ใช้แบบนี้ต่อ จะเหลือ ${baht(p.forecast.endBalance)} บาท`
    : `ใช้แบบนี้ต่อ เงินจะหมด ${thaiDay(addDays(p.today, p.forecast.runsOutInDays))}`;

  const { w: W, h: H } = size;
  const L = 8, T = 34, bottom = 26, inner = Math.max(0, W - 16);
  const x = (i: number) => L + (inner * i) / total;
  const hi = mode === "line" ? Math.max(...line, 1) : Math.max(...p.spendByDay, avg, 1);
  const lo = mode === "line" ? Math.min(0, ...line) : 0;
  const y = (n: number) => T + ((H - T - bottom) * (hi - n)) / (hi - lo);
  const path = (a: number, b: number) => line.slice(a, b + 1).map((n, i) => `${i ? "L" : "M"}${x(a + i).toFixed(1)} ${y(n).toFixed(1)}`).join("");
  const bar = inner / total;

  const h = hover === null ? null : Math.min(hover, mode === "bar" ? total - 1 : total);
  const barValue = (i: number) => (i <= now ? p.spendByDay[i] : p.perDay);
  const tip = h === null ? null : mode === "line"
    ? { x: x(h), y: y(line[h]), text: `${dayName(h)} ${h > now ? "คาดว่าเหลือ" : "เหลือ"} ${baht(line[h])}` }
    : { x: L + bar * (h + 0.5), y: y(Math.min(hi, barValue(h))), text: `${dayName(h)} ${h > now ? "ใช้ได้" : "ใช้ไป"} ${baht(barValue(h))}` };
  const tipW = tip ? tip.text.length * 7.3 + 20 : 0;
  const tipX = tip ? Math.max(0, Math.min(W - tipW, tip.x - tipW / 2)) : 0;
  const tipY = tip ? Math.max(0, tip.y - 42) : 0;

  return (
    <Card className="col-span-full flex flex-col gap-2.5 md:col-span-7">
      <CardHead title={title}>
        <Segments label="มุมมองกราฟ" value={mode} onChange={setMode} options={[{ value: "line", label: "เงินคงเหลือ" }, { value: "bar", label: "รายวัน" }]} />
      </CardHead>
      <svg ref={ref} className="block h-[210px] w-full flex-1 touch-pan-y fill-white/80 text-[13px]" role="img" aria-label={title} onPointerLeave={() => setHover(null)} onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        const i = ((e.clientX - r.left - L) / inner) * total;
        setHover(Math.max(0, Math.min(total, mode === "bar" ? Math.floor(i) : Math.round(i))));
      }}>
        <defs><linearGradient id="flow" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={p.color} stopOpacity=".5" /><stop offset="1" stopColor={p.color} stopOpacity="0" /></linearGradient></defs>
        {W > 0 && mode === "line" && (
          <>
            <path d={`${path(0, now)}L${x(now)} ${y(0)}L${x(0)} ${y(0)}Z`} fill="url(#flow)" />
            <path d={`M${L} ${y(0)}H${W - L}`} stroke="rgba(255,255,255,.4)" />
            <path d={path(now, total)} fill="none" stroke={line[total] < 0 ? "#ff4f4f" : "#fff"} strokeWidth="2.5" strokeDasharray="2 7" strokeLinecap="round" />
            <path d={path(0, now)} fill="none" stroke={p.color} strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round" />
            <circle cx={x(now)} cy={y(p.available)} r="7" fill={p.color} stroke="#fff" strokeWidth="2.5" />
          </>
        )}
        {W > 0 && mode === "bar" && Array.from({ length: total }, (_, i) => {
          const height = Math.max(4, Math.min(H - T - bottom, ((H - T - bottom) * barValue(i)) / hi));
          return <rect key={i} x={L + bar * (i + 0.16)} y={H - bottom - height} width={bar * 0.68} height={height} rx={Math.min(6, bar * 0.3)} fill={i > now ? "rgba(162,227,38,.3)" : i === h ? "#fff" : "#a2e326"} stroke={i > now ? "#a2e326" : undefined} strokeDasharray="3 3" />;
        })}
        {W > 0 && (
          <>
            {x(now) - L > 72 && <text x={L} y={H - 5}>{dayName(0)}</text>}
            <text x={Math.max(L + 18, x(now))} y={H - 5} textAnchor="middle">วันนี้</text>
            {W - L - x(now) > 72 && <text x={W - L} y={H - 5} textAnchor="end">{dayName(total)}</text>}
          </>
        )}
        {tip && (
          <>
            {mode === "line" && <><path d={`M${tip.x} ${T}V${H - bottom}`} stroke="rgba(255,255,255,.35)" /><circle cx={tip.x} cy={tip.y} r="5" fill="#fff" /></>}
            <rect x={tipX} y={tipY} width={tipW} height="29" rx="14.5" fill="#fff" />
            <text className="fill-[#11131c] font-semibold" x={tipX + tipW / 2} y={tipY + 19.5} textAnchor="middle">{tip.text}</text>
          </>
        )}
      </svg>
    </Card>
  );
}

export function CategoryRing({ data }: { data: { key: string; name: string; color: string; amount: number }[] }) {
  const sum = data.reduce((s, c) => s + c.amount, 0);
  const round = 2 * Math.PI * 46;
  const starts = data.map((_, i) => data.slice(0, i).reduce((s, c) => s + (c.amount / sum) * round, 0));
  return (
    <Card className="col-span-full flex flex-col gap-3.5 md:col-span-5 xl:col-span-3">
      <h2>รอบนี้หมดไปกับ</h2>
      <svg viewBox="0 0 120 120" className="m-auto w-full max-w-[190px]" role="img" aria-label="สัดส่วนรายจ่ายตามหมวด">
        {!sum && <circle cx="60" cy="60" r="46" fill="none" stroke="rgba(255,255,255,.18)" strokeWidth="15" />}
        {data.map((c, i) => <circle key={c.key} cx="60" cy="60" r="46" fill="none" stroke={c.color} strokeWidth="15" strokeDasharray={`${Math.max(1, (c.amount / sum) * round - (data.length > 1 ? 2.5 : 0))} ${round}`} strokeDashoffset={-starts[i]} transform="rotate(-90 60 60)" />)}
        {sum > 0 && <><text x="60" y="59" textAnchor="middle" fill="#fff" fontSize={sum >= 10_000_000 ? 14 : 19} fontWeight="600">{baht(sum)}</text><text x="60" y="74" textAnchor="middle" fill="rgba(255,255,255,.8)" fontSize="10">บาท</text></>}
      </svg>
      {sum ? <div>{data.map((c) => <Link key={c.key} href={`/transactions?category=${c.key}`} className="-mx-1.5 flex min-h-[34px] items-center gap-2 rounded-[10px] px-1.5 text-[15px] hover:bg-accent"><Dot color={c.color} />{c.name}<b className="ml-auto">{Math.round((c.amount / sum) * 100)}%</b></Link>)}</div>
        : <p className="text-sm text-soft">จดรายการแรกแล้วจะเห็นสัดส่วนตรงนี้</p>}
    </Card>
  );
}
