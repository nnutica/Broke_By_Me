import type { Metadata } from "next";
import { AccountsView } from "@/components/accounts";
import { PageTop } from "@/components/page-top";
import { listAccounts } from "@/server/accounts";
import { requireProfile } from "@/server/session";

export const metadata: Metadata = { title: "บัญชี" };

export default async function AccountsPage() {
  const { userId } = await requireProfile();
  return <><PageTop title="บัญชี" /><AccountsView accounts={await listAccounts(userId)} /></>;
}
