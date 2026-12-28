import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { Glass } from "@/components/glass";
import { PageTop } from "@/components/page-top";
import { TransactionList } from "@/components/transactions";
import { CATEGORIES } from "@/domain/categories";
import { todayBangkok } from "@/domain/cycle";
import { listAccounts } from "@/server/accounts";
import { requireProfile } from "@/server/session";
import { listTransactions } from "@/server/transactions";

export const metadata: Metadata = { title: "รายการ" };

const FILTERS = [{ key: "", name: "ทั้งหมด" }, ...CATEGORIES, { key: "income", name: "รายรับ" }, { key: "transfer", name: "โอน" }];

export default async function TransactionsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { userId } = await requireProfile();
  const params = await searchParams;
  const one = (k: string) => (typeof params[k] === "string" ? params[k].slice(0, 80) : "");
  const q = one("q"), category = one("category"), account = one("account");
  const take = Math.min(1000, Math.max(50, Number(one("show")) || 50));
  const [{ items, nextCursor }, accounts] = await Promise.all([listTransactions(userId, { q, categoryKey: category, accountId: account, take }), listAccounts(userId)]);
  const link = (patch: Record<string, string>) => {
    const s = new URLSearchParams(Object.entries({ q, category, account, ...patch }).filter(([, v]) => v));
    return "/transactions" + (s.size ? "?" + s : "");
  };
  return (
    <>
      <PageTop title="รายการ" />
      <Glass className="card stack">
        <Form action="/transactions" className="wrap">
          {category && <input type="hidden" name="category" value={category} />}
          <input key={"q-" + q} className="field" style={{ flex: "1 1 220px", width: "auto" }} name="q" defaultValue={q} placeholder="ค้นหารายการ" aria-label="ค้นหารายการ" autoComplete="off" />
          <select key={"account-" + account} className="field" style={{ flex: "0 1 200px", width: "auto" }} name="account" defaultValue={account} aria-label="บัญชี"><option value="">ทุกบัญชี</option>{accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
          <button className="pill">ค้นหา</button>
        </Form>
        <div className="wrap">{FILTERS.map((c) => <Link key={c.key} className="pill" href={link({ category: c.key })} aria-current={category === c.key ? "true" : undefined}>{c.name}</Link>)}</div>
        <div><TransactionList items={items} accounts={accounts} today={todayBangkok()} empty="ไม่เจอรายการ ลองเปลี่ยนคำค้นหรือหมวด" /></div>
        {nextCursor && <Link className="pill" scroll={false} href={link({ show: String(take + 50) })}>ดูเพิ่ม</Link>}
      </Glass>
    </>
  );
}
