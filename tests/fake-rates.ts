import { createServer } from "node:http";

/** แทน Frankfurter ตอนรัน test รูปแบบคำตอบเหมือนของจริง */
export function fakeRates() {
  const state = { thb: 34.5, down: false, calls: 0, date: "2026-12-29" };
  const server = createServer((req, res) => {
    state.calls++;
    const url = new URL(req.url ?? "", "http://x");
    if (state.down || url.pathname !== "/v2/rates" || url.searchParams.get("base") !== "USD") return res.writeHead(500).end();
    const all: Record<string, number> = { THB: state.thb, EUR: 0.92, JPY: 150 };
    const rows = url.searchParams.get("quotes")!.split(",").filter((q) => q in all).map((quote) => ({ date: state.date, base: "USD", quote, rate: all[quote] }));
    res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(rows));
  });
  return { state, server };
}

if (process.argv[1]?.endsWith("fake-rates.ts")) fakeRates().server.listen(Number(process.argv[2] ?? 3198));
