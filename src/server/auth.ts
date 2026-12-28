import "server-only";
import { betterAuth, type BetterAuthOptions } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { PASSWORD_MAX, PASSWORD_MIN } from "@/lib/labels";
import { db } from "./db";
import { canSignUp, markInviteUsed } from "./invites";
import { clearAttempts, countAttempt } from "./throttle";

const need = (name: string) => {
  const v = process.env[name];
  if (!v) throw new Error(`ยังไม่ได้ตั้ง ${name} ใน .env`);
  return v;
};

/** Google เป็นตัวเลือก ถ้ายังไม่ใส่ค่า ปุ่มจะไม่ขึ้นและเข้าด้วยรหัสผ่านได้ตามปกติ */
export const googleReady = () => Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

const SIGN_IN = "/sign-in/email";
const emailOf = (body: unknown) => {
  const e = (body as { email?: unknown } | undefined)?.email;
  return typeof e === "string" ? e : "";
};

export const authOptions = () =>
  ({
    appName: "Broke By Me",
    baseURL: need("BETTER_AUTH_URL"),
    secret: need("BETTER_AUTH_SECRET"),
    database: prismaAdapter(db, { provider: "postgresql" }),
    // สมัครด้วยรหัสผ่านตรงๆ ไม่ได้ เพราะแอพส่งเมลยืนยันไม่ได้ ให้เข้าด้วย Google ก่อนแล้วตั้งรหัสในหน้าตั้งค่า หรือใช้ลิงก์จาก join.ts
    emailAndPassword: { enabled: true, disableSignUp: true, minPasswordLength: PASSWORD_MIN, maxPasswordLength: PASSWORD_MAX },
    socialProviders: googleReady() ? { google: { clientId: need("GOOGLE_CLIENT_ID"), clientSecret: need("GOOGLE_CLIENT_SECRET"), prompt: "select_account" } } : {},
    account: { updateAccountOnSignIn: false },
    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        if (ctx.path === SIGN_IN && !(await countAttempt(emailOf(ctx.body)))) throw new APIError("TOO_MANY_REQUESTS", { code: "TOO_MANY_ATTEMPTS", message: "Too many attempts" });
      }),
      after: createAuthMiddleware(async (ctx) => {
        if (ctx.path === SIGN_IN && ctx.context.newSession) await clearAttempts(emailOf(ctx.body));
      }),
    },
    // เก็บเฉพาะที่แอพใช้: ไม่เก็บชื่อ รูป token จาก Google และไม่เก็บ IP กับชื่อเบราว์เซอร์
    databaseHooks: {
      user: {
        create: {
          // คืน false = ไม่สร้างบัญชี Better Auth จะพากลับหน้า login พร้อม ?error=
          before: async (user) => ((await canSignUp(user)) ? { data: { name: "", image: null } } : false),
          after: async (user) => markInviteUsed(user.email),
        },
      },
      account: { create: { before: async () => ({ data: { accessToken: null, refreshToken: null, idToken: null, accessTokenExpiresAt: null, refreshTokenExpiresAt: null, scope: null } }) } },
      session: { create: { before: async () => ({ data: { ipAddress: null, userAgent: null } }) } },
    },
    plugins: [nextCookies()],
  }) satisfies BetterAuthOptions;

const create = () => betterAuth(authOptions());
let instance: ReturnType<typeof create> | undefined;
/** สร้างตอนใช้ครั้งแรก เพื่อให้ build ได้โดยไม่ต้องมีค่าใน .env */
export const getAuth = () => (instance ??= create());
