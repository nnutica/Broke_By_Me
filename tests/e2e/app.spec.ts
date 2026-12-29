import { expect, test, type Page } from "@playwright/test";
import { deleteUser, joinToken, signIn, sql } from "./session";

let userId = "";
const errors: string[] = [];
test.beforeEach(async ({ context, page }) => {
  errors.length = 0;
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  userId = await signIn(context);
});
test.afterEach(async () => {
  await deleteUser(userId);
  expect(errors).toEqual([]);
});

const available = (page: Page) => page.getByTestId("available");
const nav = (page: Page, name: string) => page.getByRole("navigation").getByRole("link", { name, exact: true }).click();

const pick = async (page: Page, label: string, option: string) => {
  await page.getByRole("combobox", { name: label }).click();
  await page.getByRole("option", { name: option, exact: true }).click();
};

async function start(page: Page, bank = "20000", card = "3000") {
  await page.goto("/");
  await expect(page).toHaveURL(/welcome/);
  await page.getByLabel("ให้เรียกว่าอะไร").fill("นัท");
  await page.getByLabel("เงินเดือนก่อนหัก").fill("30000");
  await page.getByLabel("ยอดเงิน", { exact: true }).fill(bank);
  await page.getByLabel("ยอดค้าง").fill(card);
  await page.getByRole("button", { name: "เริ่มใช้งาน" }).click();
  await expect(available(page)).toBeVisible();
}

test("ไม่มี session ถูกพาไป login และ API ไม่ให้ข้อมูล", async ({ context, page, request }) => {
  await context.clearCookies();
  for (const path of ["/", "/transactions", "/tax", "/settings", "/welcome"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/login/);
  }
  const res = await request.get("/api/export", { maxRedirects: 0 });
  expect([302, 303, 307]).toContain(res.status());
  await page.goto("/login?error=unable_to_create_user");
  await expect(page.getByText("เข้าใช้งานไม่สำเร็จ")).toBeVisible();
});

test("ตั้งรหัสจากลิงก์ เข้าด้วยรหัส เปลี่ยนรหัส และออกจากระบบ", async ({ context, page }) => {
  await context.clearCookies();
  const { email, token } = await joinToken();
  try {
    await page.goto("/join?token=ไม่มีจริง");
    await expect(page.getByText("ลิงก์นี้ใช้ไม่ได้แล้ว")).toBeVisible();
    await page.goto(`/join?token=${token}`);
    await expect(page.getByLabel("อีเมล")).toHaveValue(email);
    await page.getByLabel(/^รหัสผ่าน/).fill("สั้น");
    await page.getByRole("button", { name: "ตั้งรหัสผ่านและเข้าใช้งาน" }).click();
    await expect(page.locator("form").getByRole("alert")).toContainText("อย่างน้อย 10");
    await page.getByLabel(/^รหัสผ่าน/).fill("wallet-cry-2569");
    await page.getByRole("button", { name: "ตั้งรหัสผ่านและเข้าใช้งาน" }).click();
    await expect(page).toHaveURL(/welcome/);
    await start(page);
    await sql(`insert into "Session" (id, token, "userId", "expiresAt", "updatedAt") select 'other-' || id, 'other-' || id, id, now() + interval '1 day', now() from "User" where email = $1`, [email]); // เครื่องอื่น

    await page.goto("/settings");
    await page.getByRole("button", { name: "เปลี่ยน", exact: true }).click();
    await page.getByLabel("รหัสผ่านปัจจุบัน").fill("wrong-password");
    await page.getByLabel(/^รหัสผ่านใหม่/).fill("wallet-cry-2570");
    await page.getByRole("button", { name: "บันทึกรหัสผ่าน" }).click();
    await expect(page.getByText("รหัสผ่านปัจจุบันไม่ถูกต้อง")).toBeVisible();
    await page.getByLabel("รหัสผ่านปัจจุบัน").fill("wallet-cry-2569");
    await page.getByRole("button", { name: "บันทึกรหัสผ่าน" }).click();
    await expect(page.getByText("บันทึกรหัสผ่านแล้ว")).toBeVisible();
    await page.reload();
    await expect(page).toHaveURL(/settings/); // เครื่องนี้ยังอยู่ในระบบ
    expect(await sql(`select 1 from "Session" s join "User" u on u.id = s."userId" where u.email = $1`, [email])).toHaveLength(1);
    await page.getByRole("button", { name: "ออกจากระบบ" }).click();
    await expect(page).toHaveURL(/login/);

    await page.getByLabel("อีเมล").fill(email);
    await page.getByLabel("รหัสผ่าน").fill("wallet-cry-2569");
    await page.getByRole("button", { name: "เข้าใช้งาน" }).click();
    await expect(page.getByText("อีเมลหรือรหัสผ่านไม่ถูกต้อง")).toBeVisible();
    await page.getByLabel("รหัสผ่าน").fill("wallet-cry-2570");
    await page.getByRole("button", { name: "เข้าใช้งาน" }).click();
    await expect(available(page)).toHaveText("17,000");
    errors.splice(0, errors.length, ...errors.filter((e) => !e.includes("401"))); // 401 จากรหัสผิดที่ตั้งใจลอง
  } finally {
    await sql(`delete from "User" where email = $1`, [email]);
    await sql(`delete from "Invite" where email = $1`, [email]);
  }
});

test("จด แก้ ลบ เลิกทำ แล้วตัวเลขตรงทุกครั้ง", async ({ page }) => {
  await start(page);
  await expect(available(page)).toHaveText("17,000");

  await page.getByLabel("จำนวนเงิน").fill("120.50");
  await page.getByLabel("ชื่อรายการ").fill("ก๋วยเตี๋ยว");
  await page.keyboard.press("Enter");
  await expect(available(page)).toHaveText("16,879.50");
  await expect(page.getByLabel("จำนวนเงิน")).toHaveValue("");
  await expect(page.getByLabel("จำนวนเงิน")).toBeFocused();

  await page.getByRole("button", { name: "จดรายจ่าย" }).click();
  await expect(page.getByText("ใส่ยอดเงินก่อน")).toBeVisible();

  await page.getByRole("button", { name: "ลบ ก๋วยเตี๋ยว" }).click();
  await expect(available(page)).toHaveText("17,000");
  await page.getByRole("button", { name: "เลิกทำ" }).click();
  await expect(available(page)).toHaveText("16,879.50");

  await page.getByRole("button", { name: "แก้ไข ก๋วยเตี๋ยว" }).click();
  await page.getByRole("dialog").getByLabel("จำนวนเงิน").fill("100");
  const today = new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
  await page.getByRole("dialog").getByRole("button", { name: "วันที่" }).click();
  await page.locator(`[data-day="${today}"] button, button[data-day="${today}"]`).first().click();
  await page.getByRole("button", { name: "บันทึก", exact: true }).click();
  await expect(available(page)).toHaveText("16,900");

  await page.getByRole("radio", { name: "รายรับ" }).click();
  await page.getByLabel("จำนวนเงิน").fill("1,100");
  await page.getByRole("button", { name: "จดรายรับ" }).click();
  await expect(available(page)).toHaveText("18,000");

  await nav(page, "รายการ");
  await page.getByLabel("ค้นหารายการ").fill("ก๋วยเตี๋ยว");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/q=/);
  await expect(page.locator("[data-slot=row]")).toHaveCount(1);
});

test("บิล กระเป๋า บัญชี และจ่ายบัตร", async ({ page }) => {
  await start(page);
  await nav(page, "บิล");
  await page.getByLabel("ชื่อบิล").fill("ค่าเน็ต");
  await page.getByLabel("ยอดเงิน").fill("600");
  await pick(page, "ครบกำหนดวันที่", String(new Date(Date.now() + 7 * 3600_000).getUTCDate())); // วันนี้ตามเวลาไทย จะได้อยู่ในรอบเสมอ
  await page.getByRole("button", { name: "เพิ่มบิล" }).click();
  await expect(page.getByRole("button", { name: "เลิกบิล ค่าเน็ต" })).toBeVisible();
  await page.getByRole("button", { name: "จ่าย ค่าเน็ต แล้ว" }).first().click();
  await expect(page.getByRole("button", { name: "จ่าย ค่าเน็ต แล้ว" }).first()).toHaveAttribute("aria-pressed", "true");
  await nav(page, "หน้าแรก");
  await expect(available(page)).toHaveText("16,400");

  await nav(page, "บิล");
  await page.getByRole("button", { name: "แก้ไขบิล ค่าเน็ต" }).click();
  const edit = page.getByRole("dialog");
  await expect(edit.getByLabel("ยอดเงิน")).toHaveValue("600");
  await edit.getByLabel("ชื่อบิล").fill("เน็ตบ้าน");
  await edit.getByLabel("ยอดเงิน").fill("700");
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/edit.png` });
  await edit.getByRole("button", { name: "บันทึก" }).click();
  await expect(edit).toHaveCount(0);
  await expect(page.getByRole("button", { name: "เลิกบิล เน็ตบ้าน" })).toBeVisible();
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/bills.png` });
  await nav(page, "หน้าแรก");
  await expect(available(page)).toHaveText("16,400"); // งวดที่จ่ายแล้วไม่เปลี่ยน

  await nav(page, "กระเป๋า");
  await page.getByRole("button", { name: "สร้างกระเป๋าใหม่" }).click();
  await page.getByLabel("ชื่อกระเป๋า").fill("เที่ยว");
  await page.getByLabel("เป้าหมาย (บาท)").fill("12000");
  await page.getByLabel("ตั้งใจเก็บรอบละ").fill("2000");
  await page.getByRole("button", { name: "สร้างกระเป๋า", exact: true }).click();
  await page.getByRole("button", { name: "เก็บเพิ่ม" }).click();
  await page.getByLabel("จะเก็บเท่าไหร่").fill("500");
  await page.getByRole("button", { name: "เก็บเงิน" }).click();
  await expect(page.getByText("รอบนี้ตั้งใจเก็บอีก 1,500")).toBeVisible();
  await nav(page, "หน้าแรก");
  await expect(available(page)).toHaveText("14,400");

  await nav(page, "บัญชี");
  await page.getByRole("button", { name: "จ่ายบัตรใบนี้" }).click();
  await page.getByRole("button", { name: "จ่ายบัตร", exact: true }).click();
  await expect(page.getByRole("button", { name: "จ่ายบัตรใบนี้" })).toHaveCount(0);
  await nav(page, "หน้าแรก");
  await expect(available(page)).toHaveText("14,400"); // จ่ายบัตรไม่ใช่รายจ่ายใหม่
  await page.getByRole("button", { name: "ปรับยอดให้ตรง" }).click();
  await page.getByLabel("ยอดเงินตอนนี้").fill("16000");
  await page.getByRole("button", { name: "ปรับยอด", exact: true }).click();
  await expect(available(page)).toHaveText("14,000");
});

test("ตั้งบัญชีหลักครั้งเดียว บิลใช้บัญชีนั้น เว้นแต่เลือกบัตร", async ({ page }) => {
  await start(page);
  await nav(page, "บัญชี");
  await page.getByRole("button", { name: "เพิ่มบัญชีหรือบัตร" }).click();
  await page.getByLabel("ชื่อเล่น ไม่ต้องใส่เลขบัญชี").fill("บัญชีจ่ายบิล");
  await page.getByLabel("ยอดเงินตอนนี้").fill("5000");
  await page.getByRole("button", { name: "เพิ่มบัญชี", exact: true }).click();
  await page.getByRole("button", { name: "ตั้ง บัญชีจ่ายบิล เป็นบัญชีหลัก" }).click();
  await expect(page.getByRole("button", { name: "ตั้ง บัญชีจ่ายบิล เป็นบัญชีหลัก" })).toHaveCount(0);
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/primary.png` });
  await nav(page, "บิล");
  await expect(page.getByText("จ่ายจากบัญชีหลัก (บัญชีจ่ายบิล)")).toBeVisible();
  await page.getByLabel("ชื่อบิล").fill("ค่าน้ำ");
  await page.getByLabel("ยอดเงิน").fill("200");
  await page.getByRole("button", { name: "เพิ่มบิล" }).click();
  await expect(page.getByRole("button", { name: "เลิกบิล ค่าน้ำ" })).toBeVisible();
  await expect(page.getByText("ทุกเดือน วันที่ 1, บัญชีจ่ายบิล")).toBeVisible();
  await page.getByRole("button", { name: "แก้ไขบิล ค่าน้ำ" }).click();
  const edit = page.getByRole("dialog");
  await edit.getByLabel("จ่ายด้วยบัตรหรือบัญชีอื่น").click();
  await expect(edit.getByText("จ่ายจากบัญชีหลัก")).toHaveCount(0);
  const card = await edit.getByRole("combobox", { name: "จ่ายด้วย" }).innerText();
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/primary-bill.png` });
  await edit.getByRole("button", { name: "บันทึก" }).click();
  await expect(page.getByText(`ทุกเดือน วันที่ 1, ${card}`)).toBeVisible();
  expect(card).toContain("บัตร");

  await page.goto("/settings");
  const primary = page.getByRole("combobox", { name: "บัญชีหลัก" });
  await expect(primary).toHaveText("บัญชีจ่ายบิล");
  await pick(page, "บัญชีหลัก", "บัญชีเงินเดือน");
  await expect(primary).toHaveText("บัญชีเงินเดือน");
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/primary-settings.png`, fullPage: true });
  await page.reload();
  await expect(primary).toHaveText("บัญชีเงินเดือน");
});

test("หน้า About อ่านได้โดยไม่ต้อง login", async ({ context, page }) => {
  await context.clearCookies();
  await page.goto("/login");
  await page.getByRole("link", { name: /About This App v\d/ }).click();
  await expect(page.getByRole("heading", { name: "About This App" })).toBeVisible();
  await expect(page.getByRole("img", { name: /Nitinat/ })).toBeVisible();
  await expect(page.getByText("จดด่วนบนมือถือ")).toBeVisible();
  await page.getByRole("button", { name: "Issue Feedback" }).click();
  await page.getByRole("button", { name: "แจ้งเลย กูไม่แก้" }).click();
  await expect(page.getByText("ก็บอกแล้วไงว่าไม่แก้")).toBeVisible();
  if (process.env.SHOTS) {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: `${process.env.SHOTS}/about-top.png` });
    await page.mouse.wheel(0, 760);
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${process.env.SHOTS}/about-scroll.png` });
  }
  await page.goto("/about");
  await page.getByRole("link", { name: "กลับไปเข้าใช้งาน" }).click();
  await expect(page).toHaveURL(/login/);
});

test("สีและคำบอกระดับเงิน เปลี่ยนตามที่เหลือ", async ({ page }) => {
  await start(page, "1000", "");
  const level = page.getByTestId("level");
  await expect(level).toContainText("เหลือเกินครึ่ง");
  for (const [amount, text, left] of [["550", "เริ่มน้อยแล้ว", "45%"], ["300", "ใกล้หมดแล้ว", "15%"], ["150", "หมดแล้ว", ""]]) {
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/level-${left || "0"}-before.png` });
    await page.getByLabel("จำนวนเงิน").fill(amount);
    await page.keyboard.press("Enter");
    await expect(level).toContainText(text);
    await expect(level).toContainText(left);
  }
  if (process.env.SHOTS) { await page.waitForTimeout(5000); await page.screenshot({ path: `${process.env.SHOTS}/level-end.png` }); }
});

test("เงินหมดเปลี่ยนทั้งจอ และเงินเดือนเข้าเริ่มรอบใหม่", async ({ page }) => {
  await start(page, "1000", "");
  await page.getByLabel("จำนวนเงิน").fill("1500");
  await page.keyboard.press("Enter");
  await expect(page.getByText("ใช้เกินไปแล้ว")).toBeVisible();
  await expect(page.locator("body")).toHaveClass(/broke/);
  await sql(`update "PayCycle" set "nextPayDate" = (now() at time zone 'Asia/Bangkok')::date, "startDate" = (now() at time zone 'Asia/Bangkok')::date - 30 where "userId" = $1`, [userId]);
  await page.reload();
  await expect(page.getByText("เงินเดือนเข้าแล้วหรือยัง")).toBeVisible();
  await expect(page.getByLabel("ยอดที่เข้าจริง")).toHaveValue("30000");
  await page.getByRole("button", { name: "เข้าแล้ว เริ่มรอบใหม่" }).click();
  await expect(available(page)).toHaveText("29,500");
  await expect(page.locator("body")).not.toHaveClass(/broke/);
});

test("ภาษีคำนวณสดและตั้งค่าได้", async ({ page }) => {
  await start(page);
  await nav(page, "ภาษี");
  await page.getByRole("button", { name: "เพิ่มรายได้" }).click();
  await page.getByLabel("ใครจ่าย").fill("ลูกค้า ก");
  await page.getByLabel("รายได้ทั้งปีก่อนหัก").fill("600000");
  await page.getByRole("dialog").getByRole("button", { name: "เพิ่มรายได้" }).click();
  await expect(page.getByRole("button", { name: "แก้ไข ลูกค้า ก" })).toBeVisible();
  // รายได้ 630,000 - ค่าใช้จ่าย 100,000 - ส่วนตัว 60,000 = 470,000 ภาษี 7,500 + 17,000
  await expect(page.getByTestId("tax-balance")).toHaveText("24,500");
  await page.getByLabel(/^RMF/).fill("50000");
  await expect(page.getByTestId("tax-balance")).toHaveText("19,500");
  await page.getByLabel(/^RMF/).blur();
  await expect.poll(async () => (await sql(`select "amountSatang" from "DeductionEntry" d join "TaxYear" t on t.id = d."taxYearId" where t."userId" = $1 and "ruleId" = 'rmf'`, [userId]))[0]?.amountSatang).toBe("5000000");
  await page.reload();
  await expect(page.getByTestId("tax-balance")).toHaveText("19,500");

  await page.goto("/settings");
  await page.getByLabel("ชื่อที่ให้เรียก").fill("พี่นัท");
  await page.getByRole("button", { name: "บันทึกชื่อ" }).click();
  await expect(page.getByRole("link", { name: "พี่นัท" })).toContainText("พี่นัท");
  await page.getByLabel("เลือกรูปพื้นหลังของตัวเอง").setInputFiles("public/icon.png");
  await expect(page.locator(".scene")).toHaveAttribute("style", /blob:/);
  await page.reload();
  await expect(page.locator(".scene")).toHaveAttribute("style", /blob:/);

  const avatar = page.getByRole("main").locator("[data-slot=avatar-image]").last();
  // หลัง reload ช่องเลือกไฟล์ขึ้นมาก่อนที่ React จะต่อปุ่มเสร็จ รอให้พร้อมก่อน ไม่งั้นไฟล์ที่ใส่เร็วเกินคนจริงจะหาย
  await expect.poll(() => page.getByLabel("เลือกรูปโปรไฟล์").evaluate((el) => Object.keys(el).some((k) => k.startsWith("__reactProps")))).toBe(true);
  await page.getByLabel("เลือกรูปโปรไฟล์").setInputFiles("public/nut.jpg");
  const crop = page.getByRole("dialog", { name: "เลือกส่วนที่จะแสดง" });
  const area = crop.getByRole("img");
  const look = () => area.evaluate((c: HTMLCanvasElement) => c.toDataURL());
  const centered = await look();
  await area.hover();
  await page.mouse.wheel(0, -350);
  await expect.poll(look).not.toBe(centered);
  const zoomed = await look();
  const box = (await area.boundingBox())!;
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 10, box.y + box.height / 2 + 60, { steps: 4 });
  await page.mouse.up();
  await expect.poll(look).not.toBe(zoomed);
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/crop.png` });
  await crop.getByRole("button", { name: "ใช้รูปนี้" }).click();
  await expect(page.getByText("เปลี่ยนรูปโปรไฟล์แล้ว")).toBeVisible();
  await expect(crop).toHaveCount(0);
  await expect(avatar).toBeVisible();
  expect(await avatar.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBe(256);
  await page.getByRole("button", { name: "ลบรูป" }).click();
  await expect(avatar).toHaveCount(0);
  await page.getByLabel("เลือกรูปโปรไฟล์").setInputFiles({ name: "x.png", mimeType: "image/png", buffer: Buffer.from("ไม่ใช่รูป") });
  await expect(page.getByText("เปิดรูปนี้ไม่ได้")).toBeVisible();

  await page.getByRole("button", { name: "ลบบัญชีและข้อมูลทั้งหมด" }).click();
  await page.getByLabel(/พิมพ์คำว่า ลบ/).fill("ไม่");
  await page.getByRole("button", { name: "ลบถาวร" }).click();
  await expect(page.getByRole("dialog").getByRole("alert")).toBeVisible();
  await page.getByLabel(/พิมพ์คำว่า ลบ/).fill("ลบ");
  await page.getByRole("button", { name: "ลบถาวร" }).click();
  await expect(page).toHaveURL(/login/);
  expect(await sql(`select id from "User" where id = $1`, [userId])).toHaveLength(0);
});

test("กดเมนูแล้วเห็นว่ากำลังโหลดทันที แม้ server ช้า", async ({ page }) => {
  await start(page);
  await page.waitForLoadState("networkidle");
  await page.route("**/*", async (route) => {
    const h = route.request().headers();
    if (h.rsc && !h["next-router-prefetch"]) await new Promise((r) => setTimeout(r, 2500));
    await route.continue();
  });
  await page.getByRole("navigation").getByRole("link", { name: "บัญชี", exact: true }).click();
  await expect(page.getByText("กำลังโหลด")).toBeAttached({ timeout: 700 });
  await expect(page.getByRole("navigation").getByRole("link", { name: "บัญชี", exact: true })).toHaveAttribute("aria-current", "page", { timeout: 700 });
  await expect(page.getByRole("button", { name: "เพิ่มบัญชีหรือบัตร" })).toBeVisible();
  await nav(page, "รายการ");
  await expect(page.getByLabel("ค้นหารายการ")).toBeVisible();
  await page.getByRole("link", { name: "อาหาร" }).click();
  await expect(page.locator("a [data-pending]").first()).toBeVisible({ timeout: 700 });
});
