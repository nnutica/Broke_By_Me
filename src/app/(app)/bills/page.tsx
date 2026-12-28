import type { Metadata } from "next";
import { BillsView } from "@/components/bills-view";
import { PageTop } from "@/components/page-top";
import { todayBangkok } from "@/domain/cycle";
import { listAccounts } from "@/server/accounts";
import { billsUntil, listBills } from "@/server/bills";
import { currentCycle } from "@/server/cycles";
import { requireProfile } from "@/server/session";

export const metadata: Metadata = { title: "บิล" };

export default async function BillsPage() {
  const { userId } = await requireProfile();
  const cycle = await currentCycle(userId);
  const [due, bills, accounts] = await Promise.all([billsUntil(userId, cycle.nextPayDate, cycle.startDate), listBills(userId), listAccounts(userId)]);
  return <><PageTop title="บิล" /><BillsView due={due} bills={bills} accounts={accounts} today={todayBangkok()} /></>;
}
