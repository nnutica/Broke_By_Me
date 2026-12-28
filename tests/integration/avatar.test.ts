import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, expect, test } from "vitest";
import { imageType, readAvatar, removeAvatar, saveAvatar } from "@/server/avatar";
import { deleteUser } from "@/server/export";
import { fakeS3 } from "../fake-s3";
import { setup, withTestUser } from "./helpers";

const { files, server } = fakeS3();
const png = (extra = 1) => new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, extra]);

beforeAll(async () => {
  await new Promise<void>((r) => server.listen(0, r));
  Object.assign(process.env, { AWS_ENDPOINT_URL_S3: `http://localhost:${(server.address() as AddressInfo).port}`, AWS_ACCESS_KEY_ID: "test-key", AWS_SECRET_ACCESS_KEY: "test-secret" });
});
afterAll(() => void server.close());

test("ดูชนิดรูปจากเนื้อไฟล์", () => {
  expect(imageType(png())).toBe("image/png");
  expect(imageType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg");
  expect(imageType(new TextEncoder().encode("RIFF0000WEBPVP8 "))).toBe("image/webp");
  expect(imageType(new TextEncoder().encode("<svg onload=alert(1)>"))).toBeNull();
  expect(imageType(new Uint8Array())).toBeNull();
});

test("ใส่ เปลี่ยน ลบ และลบบัญชี ไม่เหลือไฟล์ค้าง และเห็นเฉพาะของตัวเอง", () => withTestUser(async (a) => {
  await setup(a);
  await withTestUser(async (b) => {
    await setup(b);
    await saveAvatar(a, png(1));
    await saveAvatar(a, png(2));
    expect(files.size).toBe(1); // รูปเก่าถูกลบ
    expect(new Uint8Array(await (await readAvatar(a))!.arrayBuffer())).toEqual(png(2));
    expect(await readAvatar(b)).toBeNull();
    await expect(saveAvatar(a, new TextEncoder().encode("<svg/>"))).rejects.toThrow("JPG");
    await expect(saveAvatar(a, new Uint8Array([...png(), ...new Uint8Array(300_000)]))).rejects.toThrow("ใหญ่");
    await removeAvatar(a);
    expect(files.size).toBe(0);
    await saveAvatar(b, png(3));
    await deleteUser(b);
    expect(files.size).toBe(0);
  });
}));
