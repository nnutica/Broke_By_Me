import type { Metadata } from "next";
import { PageTop } from "@/components/page-top";
import { TaxView } from "@/components/tax-view";
import { TAX_YEARS } from "@/domain/tax/rules";
import { listAccounts } from "@/server/accounts";
import { requireProfile } from "@/server/session";
import { getTaxYear } from "@/server/tax";

export const metadata: Metadata = { title: "ภาษี" };

export default async function TaxPage() {
  const { userId } = await requireProfile();
  const year = TAX_YEARS[0];
  const [data, accounts] = await Promise.all([getTaxYear(userId, year), listAccounts(userId)]);
  return <><PageTop title="ภาษี" /><TaxView year={year} incomes={data.incomes} deductions={data.deductions} accounts={accounts.filter((a) => a.type !== "CARD")} /></>;
}
