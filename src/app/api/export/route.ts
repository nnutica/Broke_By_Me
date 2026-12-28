import { todayBangkok } from "@/domain/cycle";
import { exportCsv } from "@/server/export";
import { requireUserId } from "@/server/session";

export async function GET() {
  const csv = await exportCsv(await requireUserId());
  return new Response(csv, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="broke-by-me-${todayBangkok()}.csv"`, "Cache-Control": "private, no-store" },
  });
}
