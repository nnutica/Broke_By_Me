import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { Card, SelectField } from "@/components/glass";
import { PageTop } from "@/components/page-top";
import { TransactionList } from "@/components/transactions";
import { LinkSpinner, SearchButton } from "@/components/pending";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CATEGORIES } from "@/domain/categories";
import { todayBangkok } from "@/domain/cycle";
import { cn } from "@/lib/utils";
import { listAccounts } from "@/server/accounts";
import { requireProfile } from "@/server/session";
import { listTransactions } from "@/server/transactions";

export const metadata: Metadata = { title: "รายการ" };

const FILTERS = [{ key: "", name: "ทั้งหมด" }, ...CATEGORIES, { key: "income", name: "รายรับ" }, { key: "transfer", name: "โอน" }];

export default async function TransactionsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { userId } = await requireProfile();
  const params = await searchParams;
  const one = (k: string) => (typeof params[k] === "string" ? params[k].slice(0, 80) : "");
  const q = one("q"), category = one("category"), account = one("account") === "all" ? "" : one("account");
  const take = Math.min(1000, Math.max(50, Number(one("show")) || 50));
  const [{ items, nextCursor }, accounts] = await Promise.all([listTransactions(userId, { q, categoryKey: category, accountId: account, take }), listAccounts(userId)]);
  const link = (patch: Record<string, string>) => {
    const s = new URLSearchParams(Object.entries({ q, category, account, ...patch }).filter(([, v]) => v));
    return "/transactions" + (s.size ? "?" + s : "");
  };
  return (
    <>
      <PageTop title="รายการ" />
      <Card className="grid gap-3.5">
        <Form action="/transactions" className="flex flex-wrap gap-2">
          {category && <input type="hidden" name="category" value={category} />}
          <Input key={"q-" + q} className="w-auto flex-[1_1_220px]" name="q" defaultValue={q} placeholder="ค้นหารายการ" aria-label="ค้นหารายการ" autoComplete="off" />
          <SelectField key={"account-" + account} name="account" aria-label="บัญชี" defaultValue={account || "all"} options={[{ value: "all", label: "ทุกบัญชี" }, ...accounts.map((a) => ({ value: a.id, label: a.name }))]} className="w-auto flex-[0_1_200px]" />
          <SearchButton />
        </Form>
        <div className="flex flex-wrap gap-2">{FILTERS.map((c) => <Link key={c.key} className={cn(buttonVariants({ variant: "secondary" }), "relative px-[15px] text-[15px]", category === c.key && "bg-white/90 font-semibold text-[#11131c] hover:bg-white")} href={link({ category: c.key })} aria-current={category === c.key ? "true" : undefined}>{c.name}<LinkSpinner className="absolute right-0.5 size-3" /></Link>)}</div>
        <div><TransactionList items={items} accounts={accounts} today={todayBangkok()} empty="ไม่เจอรายการ ลองเปลี่ยนคำค้นหรือหมวด" /></div>
        {nextCursor && <Link className={buttonVariants({ variant: "secondary" })} scroll={false} href={link({ show: String(take + 50) })}>ดูเพิ่ม<LinkSpinner /></Link>}
      </Card>
    </>
  );
}
