import type { Metadata } from "next";
import { BadgeImage } from "@/components/badges";
import { Card } from "@/components/glass";
import { CardHead } from "@/components/layout";
import { PageTop } from "@/components/page-top";
import { thaiDay } from "@/domain/cycle";
import { BADGES, isSecret } from "@/lib/badges";
import { listEarned } from "@/server/achievements";
import { requireProfile } from "@/server/session";

export const metadata: Metadata = { title: "Achievement" };

export default async function AchievementsPage() {
  const { userId } = await requireProfile();
  const earned = await listEarned(userId);
  const groups = Map.groupBy(BADGES, (b) => b.group);
  return (
    <>
      <PageTop title="Achievement" />
      <p className="px-1.5 text-lg font-semibold text-shadow-[0_1px_8px_rgba(0,0,0,.7)]">ได้แล้ว {BADGES.filter((b) => earned.has(b.id)).length} จาก {BADGES.length}</p>
      {[...groups].map(([group, badges]) => (
        <Card key={group}>
          <CardHead title={group} />
          <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 xl:grid-cols-5">
            {badges.map((b) => {
              const on = earned.get(b.id);
              return (
                <li key={b.id} className="grid content-start justify-items-center gap-1.5 text-center">
                  <BadgeImage badge={b} locked={!on} className="max-w-[196px]" />
                  <b className={on ? undefined : "font-medium text-soft"}>{!on && isSecret(b) ? "??????" : b.name}</b>
                  <small className={on ? "text-sm text-soft" : "sr-only"}>{on ? `ได้เมื่อ ${thaiDay(on)}` : "ยังไม่ได้"}</small>
                </li>
              );
            })}
          </ul>
        </Card>
      ))}
    </>
  );
}
