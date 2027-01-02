import { createHash } from "node:crypto";
import { AwsClient } from "aws4fetch";

/** Object Storage ของ Neon พูดภาษา S3 bucket เป็น private ทุกไฟล์ต้องผ่าน server ของเรา */
const BUCKET = "broke-by-me";

const config = () => {
  const { AWS_ENDPOINT_URL_S3: endpoint, AWS_ACCESS_KEY_ID: accessKeyId, AWS_SECRET_ACCESS_KEY: secretAccessKey } = process.env;
  return endpoint && accessKeyId && secretAccessKey ? { endpoint, accessKeyId, secretAccessKey } : null;
};

/** ไม่บังคับ ถ้ายังไม่ใส่ค่า ปุ่มเปลี่ยนรูปโปรไฟล์จะไม่ขึ้น */
export const storageReady = () => config() !== null;

async function send(method: "GET" | "PUT" | "DELETE", key: string, body?: Uint8Array<ArrayBuffer>, type?: string): Promise<Response> {
  const c = config();
  if (!c) throw new Error("ยังไม่ได้ตั้งค่า Object Storage ใน .env");
  // region อยู่ในชื่อ host อยู่แล้ว ไม่ใช้ AWS_REGION เพราะ Vercel ตั้งค่านั้นเป็นของตัวเอง
  const region = new URL(c.endpoint).hostname.match(/\.([a-z]+-[a-z]+-\d)\.aws\./)?.[1] ?? "ap-southeast-1";
  const client = new AwsClient({ accessKeyId: c.accessKeyId, secretAccessKey: c.secretAccessKey, service: "s3", region });
  const url = `${c.endpoint.replace(/\/$/, "")}/${BUCKET}/${key}`;
  const headers = { "x-amz-content-sha256": createHash("sha256").update(body ?? "").digest("hex"), ...(type ? { "content-type": type } : {}) };
  const once = async () => {
    const signed = await client.sign(url, { method, body, headers });
    // ส่ง body ตรงๆ ห้ามส่ง Request ทั้งก้อน (client.fetch ทำแบบนั้น) เพราะ Next แปลงเป็น stream
    // แล้วขนาดไฟล์หายไป Neon ตอบ 501
    return fetch(url, { method, body, headers: signed.headers, signal: AbortSignal.timeout(15_000) });
  };
  const r = await once();
  return r.status >= 500 ? once() : r;
}

export async function putObject(key: string, body: Uint8Array<ArrayBuffer>, type: string) {
  const r = await send("PUT", key, body, type);
  if (!r.ok) throw new Error(`เก็บไฟล์ไม่สำเร็จ (${r.status})${r.status === 404 ? ` ยังไม่มี bucket ${BUCKET} ใน Neon branch นี้` : ""}`);
}
export async function getObject(key: string): Promise<Response | null> {
  const r = await send("GET", key);
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`อ่านไฟล์ไม่สำเร็จ (${r.status})`);
  return r;
}
export async function deleteObject(key: string) {
  const r = await send("DELETE", key);
  if (!r.ok && r.status !== 404) throw new Error(`ลบไฟล์ไม่สำเร็จ (${r.status})`);
}
