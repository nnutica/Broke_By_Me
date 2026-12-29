import { z } from "zod";
import { findBadge } from "@/lib/badges";
import { checkBadges, markSeen, unseenBadges } from "@/server/achievements";
import { getUser } from "@/server/session";

const input = z.object({ seen: z.array(z.string().max(40)).max(50).default([]) });

/** ใช้ route ไม่ใช้ server action เพราะ action ต่อคิวกัน จะทำให้ปุ่มถัดไปของผู้ใช้ช้า */
export async function POST(req: Request) {
  const user = await getUser();
  if (!user) return new Response(null, { status: 401 });
  const body = input.safeParse(await req.json().catch(() => null));
  if (!body.success) return new Response(null, { status: 400 });
  if (body.data.seen.length) await markSeen(user.id, body.data.seen);
  else await checkBadges(user.id);
  return Response.json({ badges: (await unseenBadges(user.id)).filter(findBadge) }, { headers: { "Cache-Control": "private, no-store" } });
}
