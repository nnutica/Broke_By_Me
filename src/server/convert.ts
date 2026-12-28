import type { LocalDate } from "@/domain/cycle";

export const toDate = (d: LocalDate) => new Date(d + "T00:00:00Z");
export const fromDate = (d: Date): LocalDate => d.toISOString().slice(0, 10);
export const big = (satang: number) => BigInt(satang);
export const num = (satang: bigint | null | undefined) => Number(satang ?? 0);
