import type { Metadata } from "next";
import { PageTop } from "@/components/page-top";
import { PocketsView } from "@/components/pockets-view";
import { listAccounts } from "@/server/accounts";
import { currentCycle } from "@/server/cycles";
import { listPockets } from "@/server/pockets";
import { requireProfile } from "@/server/session";
import { todayBangkok } from "@/domain/cycle";

export const metadata: Metadata = { title: "กระเป๋า" };

export default async function PocketsPage() {
  const { userId } = await requireProfile();
  const cycle = await currentCycle(userId);
  const [pockets, accounts] = await Promise.all([listPockets(userId, cycle.startDate), listAccounts(userId)]);
  return <><PageTop title="กระเป๋า" /><PocketsView pockets={pockets} accounts={accounts} today={todayBangkok()} /></>;
}
