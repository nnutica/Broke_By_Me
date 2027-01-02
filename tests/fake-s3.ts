import { createHash } from "node:crypto";
import { createServer } from "node:http";

/** แทน Object Storage ของ Neon ตอนรัน test ตรวจว่าคำขอเซ็นมา และเนื้อไฟล์ตรงกับที่เซ็น */
export function fakeS3() {
  const files = new Map<string, { body: Buffer; type: string }>();
  const server = createServer(async (req, res) => {
    const chunks: Buffer[] = [];
    for await (const c of req) chunks.push(c as Buffer);
    const body = Buffer.concat(chunks);
    const signed = /^AWS4-HMAC-SHA256 Credential=test-key\/\d{8}\/ap-southeast-1\/s3\/aws4_request/.test(req.headers.authorization ?? "") && req.headers["x-amz-content-sha256"] === createHash("sha256").update(body).digest("hex");
    const key = decodeURIComponent(req.url ?? "");
    if (!signed) return res.writeHead(403).end();
    // ของจริงไม่รับไฟล์ที่ไม่บอกขนาดมา (Transfer-Encoding: chunked)
    if (req.method === "PUT" && !req.headers["content-length"]) return res.writeHead(501).end();
    if (req.method === "PUT") { files.set(key, { body, type: req.headers["content-type"] ?? "" }); return res.writeHead(200).end(); }
    if (req.method === "DELETE") { files.delete(key); return res.writeHead(204).end(); }
    const f = files.get(key);
    if (!f) return res.writeHead(404).end();
    res.writeHead(200, { "content-type": f.type }).end(f.body);
  });
  return { files, server };
}

if (process.argv[1]?.endsWith("fake-s3.ts")) fakeS3().server.listen(Number(process.argv[2] ?? 3199));
