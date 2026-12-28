import "server-only";
import { PrismaNeon } from "@prisma/adapter-neon";
import { PrismaPg } from "@prisma/adapter-pg";
import { Prisma, PrismaClient } from "@/generated/prisma/client";

export type Tx = Prisma.TransactionClient;

const store = globalThis as unknown as { prisma?: PrismaClient };

function connect(): PrismaClient {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("ยังไม่ได้ตั้ง DATABASE_URL ดู docs/SETUP.md ข้อ 1");
  // Neon ใช้ driver ของ Neon ส่วน Postgres ในเครื่อง (ใช้ตอนรัน test) ใช้ driver ปกติ
  const neon = new URL(url).hostname.endsWith(".neon.tech");
  return new PrismaClient({ adapter: neon ? new PrismaNeon({ connectionString: url }) : new PrismaPg({ connectionString: url }) });
}

/** ต่อ DB ตอนใช้ครั้งแรก เพื่อให้ build ได้โดยไม่ต้องมี DATABASE_URL */
export const db = new Proxy({} as PrismaClient, {
  get(_, key) {
    const client = (store.prisma ??= connect());
    const value = Reflect.get(client, key);
    return typeof value === "function" ? value.bind(client) : value;
  },
});
