import "dotenv/config";
import { defineConfig } from "prisma/config";

// ใช้กับคำสั่ง prisma เท่านั้น ตัวแอพต่อ DB ผ่าน src/server/db.ts
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: { url: process.env.DATABASE_URL_UNPOOLED ?? "" },
});
