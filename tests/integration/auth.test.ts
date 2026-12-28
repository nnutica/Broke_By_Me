import "./helpers";
import { betterAuth } from "better-auth";
import { afterEach, beforeEach, expect, test } from "vitest";
import { authOptions } from "@/server/auth";
import { db } from "@/server/db";
import { invite } from "@/server/invites";
import { createJoinToken, join, joinEmail, signInMethods } from "@/server/join";

process.env.BETTER_AUTH_SECRET ||= "integration-test-only-000000000000000000";
process.env.BETTER_AUTH_URL ||= "http://localhost:3000";
const PASSWORD = "กระเป๋าว่างเปล่า 2569";
let email = "";
let google = { id: "", email: "", emailVerified: true };

const auth = () => betterAuth({
  ...authOptions(),
  plugins: [],
  logger: { disabled: true },
  // ข้ามแค่การตรวจลายเซ็นของ Google ส่วนที่เหลือเป็นทางเดินจริงทั้งหมด
  socialProviders: { google: { clientId: "x", clientSecret: "x", verifyIdToken: async () => true } },
});
const part = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
const googleToken = () => [part({ alg: "RS256" }), part({ iss: "https://accounts.google.com", aud: "x", sub: google.id, email: google.email, email_verified: google.emailVerified, name: "ชื่อจริงจาก Google", picture: "https://example.com/me.jpg" }), "sig"].join(".");
const viaGoogle = () => auth().api.signInSocial({ body: { provider: "google", idToken: { token: googleToken(), accessToken: "SECRET-ACCESS" } } });
const viaPassword = (password: string) => auth().api.signInEmail({ body: { email, password }, headers: new Headers({ "user-agent": "UA", "x-forwarded-for": "1.2.3.4" }) });

beforeEach(() => { delete process.env.INVITE_ONLY; email = `t-${crypto.randomUUID()}@test.invalid`; google = { id: "g-" + email, email, emailVerified: true }; });
afterEach(async () => {
  await db.user.deleteMany({ where: { email } });
  await db.invite.deleteMany({ where: { email } });
  await db.verification.deleteMany({ where: { OR: [{ value: email }, { id: { startsWith: "attempt:" } }] } });
});

test("สมัครเองไม่ได้ แม้อีเมลจะถูกเชิญ", async () => {
  await invite(email);
  await expect(auth().api.signUpEmail({ body: { email, password: PASSWORD, name: "x" } })).rejects.toThrow();
  expect(await db.user.count({ where: { email } })).toBe(0);
});

test("ลิงก์ใช้ได้ครั้งเดียว แม้กดพร้อมกัน และไม่มี token หรือรหัสจริงใน DB", async () => {
  const token = await createJoinToken(email.toUpperCase());
  expect(await joinEmail(token)).toBe(email);
  await expect(join(token, "สั้นไป")).rejects.toThrow("10-128");
  const r = await Promise.allSettled([1, 2, 3, 4].map(() => join(token, PASSWORD)));
  expect(r.filter((x) => x.status === "fulfilled")).toHaveLength(1);
  expect(await joinEmail(token)).toBeNull();
  const account = await db.account.findFirstOrThrow({ where: { user: { email } } });
  expect(account.password).not.toContain(PASSWORD);
  expect((await viaPassword(PASSWORD)).user.email).toBe(email);
  await expect(viaPassword("ผิดแน่นอน 123")).rejects.toThrow();
  const s = await db.session.findFirstOrThrow({ where: { user: { email } } });
  expect([s.ipAddress, s.userAgent]).toEqual([null, null]);
});

test("ลิงก์ใหม่ยกเลิกลิงก์เก่า ลิงก์หมดอายุใช้ไม่ได้ และรหัสใหม่ตัด session เดิม", async () => {
  const first = await createJoinToken(email);
  const second = await createJoinToken(email);
  await expect(join(first, PASSWORD)).rejects.toThrow("หมดอายุ");
  await join(second, PASSWORD);
  await viaPassword(PASSWORD);
  const expired = await createJoinToken(email);
  await db.verification.updateMany({ where: { value: email }, data: { expiresAt: new Date(0) } });
  await expect(join(expired, PASSWORD + "2")).rejects.toThrow("หมดอายุ");
  await join(await createJoinToken(email), PASSWORD + "3");
  expect(await db.session.count({ where: { user: { email } } })).toBe(0);
  await expect(viaPassword(PASSWORD)).rejects.toThrow();
  await viaPassword(PASSWORD + "3");
});

test("เดารหัสได้ 8 ครั้ง ยิงพร้อมกันก็ไม่หลุด", async () => {
  await join(await createJoinToken(email), PASSWORD);
  const r = await Promise.allSettled(Array.from({ length: 20 }, () => viaPassword("ผิดแน่นอน 123")));
  const codes = r.map((x) => (x.status === "rejected" ? (x.reason as { statusCode: number }).statusCode : 200));
  expect(codes.filter((c) => c === 401)).toHaveLength(8);
  expect(codes.filter((c) => c === 429)).toHaveLength(12);
  await expect(viaPassword(PASSWORD)).rejects.toMatchObject({ statusCode: 429 });
});

test("ปกติใครมี Google ก็สมัครได้ แต่เมลต้องยืนยันแล้ว", async () => {
  google.emailVerified = false;
  await expect(viaGoogle()).rejects.toThrow();
  expect(await db.user.count({ where: { email } })).toBe(0);
  google.emailVerified = true;
  await viaGoogle();
  expect(await db.user.count({ where: { email } })).toBe(1);
});

test("INVITE_ONLY ไม่ได้เชิญเข้าไม่ได้ เชิญแล้วเข้าได้ และเก็บแค่ที่ใช้", async () => {
  process.env.INVITE_ONLY = "1";
  await expect(viaGoogle()).rejects.toThrow();
  expect(await db.user.count({ where: { email } })).toBe(0);
  await invite(email);
  await viaGoogle();
  await viaGoogle(); // เข้าซ้ำต้องไม่เขียน token กลับมา
  const user = await db.user.findUniqueOrThrow({ where: { email }, include: { accounts: true } });
  expect([user.name, user.image]).toEqual(["", null]);
  expect(user.accounts).toHaveLength(1);
  expect(user.accounts[0]).toMatchObject({ providerId: "google", accountId: google.id, accessToken: null, refreshToken: null, idToken: null, scope: null });
});

test("ใช้ทั้งสองทางแล้วเป็นคนเดียวกัน ไม่ว่าเริ่มทางไหนก่อน", async () => {
  await join(await createJoinToken(email), PASSWORD);
  await viaGoogle();
  const user = await db.user.findUniqueOrThrow({ where: { email } });
  expect(await signInMethods(user.id)).toEqual({ password: true, google: true });

  await db.user.delete({ where: { id: user.id } });
  await viaGoogle();
  await join(await createJoinToken(email), PASSWORD);
  expect((await viaPassword(PASSWORD)).user.email).toBe(email);
  expect(await db.account.count({ where: { user: { email } } })).toBe(2);
});

test("Google ที่ยังไม่ยืนยันอีเมล เชื่อมเข้าบัญชีคนอื่นไม่ได้", async () => {
  await join(await createJoinToken(email), PASSWORD);
  google.emailVerified = false;
  await expect(viaGoogle()).rejects.toThrow();
  expect(await db.account.count({ where: { user: { email } } })).toBe(1);
});
