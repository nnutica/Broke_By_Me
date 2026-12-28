import { readAvatar } from "@/server/avatar";
import { requireUserId } from "@/server/session";

export async function GET() {
  const file = await readAvatar(await requireUserId());
  if (!file) return new Response(null, { status: 404 });
  return new Response(file.body, {
    headers: { "Content-Type": file.headers.get("content-type") ?? "application/octet-stream", "Cache-Control": "private, max-age=31536000, immutable", "Content-Security-Policy": "default-src 'none'; sandbox" },
  });
}
