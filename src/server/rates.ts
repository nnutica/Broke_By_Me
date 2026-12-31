import { after } from "next/server";
import { z } from "zod";
import { CURRENCIES, ratesInThb, toThb, type Rate } from "@/domain/currency";
import { todayBangkok } from "@/domain/cycle";
import type { Satang } from "@/domain/money";
import { fromDate, toDate } from "./convert";
import { db, type Tx } from "./db";
import { RuleError } from "./errors";

/** Frankfurter ฟรี ไม่ใช้ key ส่งไปแค่ชื่อสกุลเงิน */
const API = "https://api.frankfurter.dev";
const RECHECK_MS = 3600_000;
const RETRY_MS = 10 * 60_000;
const shape = z.array(z.object({ date: z.iso.date(), quote: z.string(), rate: z.number() }));
let lastTry = 0;

export async function listRates(tx: Tx = db): Promise<Rate[]> {
  return (await tx.exchangeRate.findMany()).map((r) => ({ currency: r.currency, thb: Number(r.thb), asOf: fromDate(r.asOf) }));
}

/** ได้เรทของวันนี้แล้วไม่ดึงซ้ำ ยังไม่ได้ก็ถามใหม่ได้ทุกชั่วโมง แล้วปรับยอดบิลที่ให้แอพคิดบาทให้ ดึงไม่ได้ใช้เรทเดิมต่อ */
export async function refreshRates(now = Date.now()): Promise<void> {
  const latest = await db.exchangeRate.findFirst({ orderBy: { fetchedAt: "desc" }, select: { fetchedAt: true, asOf: true } });
  if ((latest && (fromDate(latest.asOf) >= todayBangkok(new Date(now)) || now - latest.fetchedAt.getTime() < RECHECK_MS)) || now - lastTry < RETRY_MS) return;
  lastTry = now;
  try {
    const quotes = ["THB", ...CURRENCIES.map((c) => c.code).filter((c) => c !== "USD")].join(",");
    const r = await fetch(`${process.env.RATES_URL || API}/v2/rates?base=USD&quotes=${quotes}`, { signal: AbortSignal.timeout(5_000), cache: "no-store" });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const rates = ratesInThb(shape.parse(await r.json()));
    if (!rates.length) throw new Error("ไม่มีเรทเงินบาทในคำตอบ");
    const fetchedAt = new Date(now);
    await db.$transaction([
      ...rates.map((x) => {
        const data = { thb: x.thb.toFixed(8), asOf: toDate(x.asOf), fetchedAt };
        return db.exchangeRate.upsert({ where: { currency: x.currency }, create: { currency: x.currency, ...data }, update: data });
      }),
      db.$executeRaw`UPDATE "Bill" b SET "amountSatang" = GREATEST(1, ROUND(b."originalAmount" * r."thb" * 100)) FROM "ExchangeRate" r WHERE r."currency" = b."originalCurrency" AND b."autoRate" AND b."endedAt" IS NULL`,
    ]);
  } catch (e) {
    console.error("ดึงเรทเงินไม่ได้ ใช้เรทเดิมต่อ", e);
  }
}

/** ครั้งแรกสุดต้องรอ หลังจากนั้นดึงหลังส่งหน้าไปแล้ว คนใช้ไม่ต้องรอเว็บนอก */
export async function currentRates(): Promise<Rate[]> {
  const rates = await listRates();
  if (rates.length) {
    after(() => refreshRates());
    return rates;
  }
  await refreshRates();
  return listRates();
}

export async function estimateThb(original: { amount: string; currency: string } | undefined, tx: Tx): Promise<Satang> {
  if (!original) throw new RuleError("ใส่ยอดเงินก่อน");
  const rate = (await listRates(tx)).find((r) => r.currency === original.currency);
  if (!rate) throw new RuleError(`ยังไม่มีเรท ${original.currency} ใส่ยอดบาทเองก่อน`);
  const amount = toThb(original.amount, rate.thb);
  if (amount < 1) throw new RuleError("ใส่ยอดเงินก่อน");
  return amount;
}
