"use client";

import { useState } from "react";
import { addPocket, importSalary, removeIncome, saveDeduction, saveIncome } from "@/app/actions";
import { formatBaht, parseBahtOrZero } from "@/domain/money";
import { thaiDay, thaiMonth } from "@/domain/cycle";
import { computeTax, whatIf } from "@/domain/tax/engine";
import { rulesFor } from "@/domain/tax/rules";
import type { Section, TaxRules } from "@/domain/tax/types";
import { plain } from "@/lib/labels";
import type { IncomeRow } from "@/server/tax";
import { ActionForm, Field, Glass, Modal, Money, Select, useAction } from "./glass";
import { Icon } from "./icons";
import type { AccountOption } from "./transactions";

const SECTIONS: Record<Section, string> = {
  1: "เงินเดือน โบนัส (40(1))",
  2: "รับจ้างทั่วไป ฟรีแลนซ์ (40(2))",
  3: "ค่าลิขสิทธิ์ (40(3))",
  4: "ดอกเบี้ย เงินปันผล (40(4))",
  5: "ค่าเช่า (40(5))",
  6: "วิชาชีพอิสระ (40(6))",
  7: "รับเหมา (40(7))",
  8: "ค้าขาย อื่นๆ (40(8))",
};
/** ช่องที่คนส่วนใหญ่ใช้ ที่เหลืออยู่ในรายการพับ */
const COMMON = ["social_security", "provident", "parents", "life_insurance", "health_insurance", "rmf", "thai_esg", "donation"];
const baht = (s: number) => formatBaht(Math.round(s / 100) * 100);

export function TaxView({ year, incomes, deductions, accounts }: { year: number; incomes: IncomeRow[]; deductions: Record<string, number>; accounts: AccountOption[] }) {
  const rules = rulesFor(year);
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [editing, setEditing] = useState<IncomeRow | "new" | null>(null);
  const [saving, setSaving] = useState(false);
  const [buy, setBuy] = useState("rmf");
  const [extra, setExtra] = useState(0);
  const [run, pending] = useAction();

  const current = { ...deductions };
  for (const [id, text] of Object.entries(typed)) current[id] = parseBahtOrZero(text) ?? deductions[id] ?? 0;
  const input = { incomes, deductions: current };
  const r = computeTax(input, rules);
  const sim = whatIf(input, rules, buy, extra);
  const owes = r.balance > 0;

  const save = (id: string) => {
    const text = typed[id];
    if (text === undefined || parseBahtOrZero(text) === (deductions[id] ?? 0)) return;
    run(saveDeduction, { year, ruleId: id, amount: text });
  };
  const row = (d: TaxRules["deductions"][number]) => {
    const line = r.deductions.find((x) => x.id === d.id)!;
    const limit = d.max === null ? null : d.pctOfIncome === undefined ? d.max : Math.min(d.max, Math.round((r.gross * d.pctOfIncome) / 100));
    const invalid = typed[d.id] !== undefined && parseBahtOrZero(typed[d.id]) === null;
    const over = line.asked * (d.donation ?? 1) > line.used;
    return (
      <div className="f" key={d.id}>
        <label htmlFor={"d-" + d.id}>{d.label}<br /><small className={invalid ? "error" : "sub"}>{invalid ? "กรอกเป็นตัวเลข" : over ? `ใช้สิทธิ์ได้ ${baht(line.used)}` : (d.note ?? (limit === null ? "" : `ไม่เกิน ${baht(limit)}`))}</small></label>
        <input id={"d-" + d.id} className="field" inputMode="decimal" autoComplete="off" placeholder="0" value={typed[d.id] ?? (deductions[d.id] ? plain(deductions[d.id]) : "")} onChange={(e) => setTyped((t) => ({ ...t, [d.id]: e.target.value }))} onBlur={() => save(d.id)} aria-invalid={invalid} />
      </div>
    );
  };

  return (
    <div className="split even">
      <div className="stack" style={{ gap: 18 }}>
        <Glass className="card">
          <div className="head"><h2>รายได้ปี {year}</h2><div className="wrap"><button className="pill" disabled={pending} onClick={() => run(importSalary, { year }, { toast: "ดึงเงินเดือนล่าสุดมาแล้ว" })}>ดึงเงินเดือนใหม่</button><button className="pill go" onClick={() => setEditing("new")}>เพิ่มรายได้</button></div></div>
          <div>
            {!incomes.length && <p className="sub" style={{ padding: "14px 0" }}>ยังไม่มีรายได้ของปีนี้ ใส่เงินเดือนแต่ละช่วงในหน้าตั้งค่า แล้วกดดึงเงินเดือนใหม่</p>}
            {incomes.map((i) => (
              <div className="row" key={i.id}>
                <div className="n"><span>{i.payer}</span><small>{SECTIONS[i.section]}{i.withheld > 0 && `, ถูกหักไว้ ${baht(i.withheld)}`}</small></div>
                <b>{baht(i.gross)}</b>
                <button className="x" aria-label={`แก้ไข ${i.payer}`} onClick={() => setEditing(i)}><Icon name="edit" /></button>
                <button className="x" aria-label={`ลบ ${i.payer}`} disabled={pending} onClick={() => run(removeIncome, { year, id: i.id }, { toast: `ลบ ${i.payer} แล้ว` })}><Icon name="x" /></button>
              </div>
            ))}
          </div>
        </Glass>
        <Glass className="card stack">
          <h2>ลดหย่อน</h2>
          <div className="f"><span>ส่วนตัว<br /><small className="sub">ได้ทุกคน</small></span><b style={{ textAlign: "right", paddingRight: 16, fontWeight: 600 }}>{baht(rules.personal)}</b></div>
          {rules.deductions.filter((d) => COMMON.includes(d.id)).map(row)}
          <details>
            <summary className="link" style={{ cursor: "pointer" }}>ลดหย่อนอื่นๆ</summary>
            <div className="stack" style={{ marginTop: 10 }}>{rules.deductions.filter((d) => !COMMON.includes(d.id)).map(row)}</div>
          </details>
        </Glass>
      </div>

      <div className="stack" style={{ gap: 18 }}>
        <Glass lens className="card res">
          <p>{r.balance === 0 ? "พอดีกับที่ถูกหักไว้" : owes ? "น่าจะต้องจ่ายเพิ่ม" : "น่าจะได้เงินคืน"}</p>
          <div className="m" data-testid="tax-balance">{baht(Math.abs(r.balance))}</div>
          <p className="sub">ภาษีทั้งปี {baht(r.tax)} บาท จากเงินได้สุทธิ {baht(r.net)} บาท{r.method === "half-percent" && " คิดแบบ 0.5% ของเงินได้เพราะสูงกว่าแบบขั้นบันได"}</p>
          <div className="br" role="img" aria-label="ขั้นภาษีที่ใช้ไปแล้ว">
            {r.brackets.map((b, i) => <div key={b.pct}><i style={{ height: 24 + i * 11, "--p": (b.size === null ? (b.filled ? 100 : 0) : (b.filled / b.size) * 100) + "%" } as React.CSSProperties} />{b.pct}%</div>)}
          </div>
          {owes && <button className="pill go" style={{ marginTop: 18, width: "100%" }} onClick={() => setSaving(true)}>กันเงินค่าภาษี</button>}
        </Glass>
        <Glass className="card stack">
          <h2>ถ้าซื้อเพิ่ม จะลดภาษีเท่าไหร่</h2>
          <Select label="ซื้ออะไร" value={buy} onChange={(e) => setBuy(e.target.value)} options={rules.deductions.filter((d) => d.buyable).map((d) => ({ value: d.id, label: d.label }))} />
          <input type="range" min={0} max={200000} step={1000} value={extra / 100} onChange={(e) => setExtra(Number(e.target.value) * 100)} aria-label="จำนวนเงินที่จะซื้อ" aria-valuetext={`${baht(extra)} บาท`} />
          <p>{extra ? <>จ่าย <b>{baht(extra)}</b> บาท ลดภาษีได้ <b style={{ color: "var(--lime)" }}>{baht(sim.taxSaved)}</b> บาท{sim.usable < extra && ` ใช้สิทธิ์ได้แค่ ${baht(sim.usable)}`}</> : "เลื่อนเพื่อดูว่าลดภาษีได้เท่าไหร่"}</p>
        </Glass>
        <Glass className="card">
          <div className="head"><h2>คิดยังไง</h2></div>
          <div>
            {([["รายได้ทั้งปี", r.gross], ["หักค่าใช้จ่าย", -r.expense], ["หักลดหย่อน", -r.totalDeductions], ["เงินได้สุทธิ", r.net], ["ภาษีทั้งปี", r.tax], ["ถูกหักไว้แล้ว", -r.withheld]] as const).map(([label, v]) => <div className="row" key={label}><span className="n">{label}</span><b>{baht(v)}</b></div>)}
          </div>
          <p className="sub">ตัวเลขประมาณการ ยื่นจริงถึง {thaiDay(rules.filingDeadline)} {thaiMonth(rules.filingDeadline).split(" ")[1]} ตรวจกับกรมสรรพากรอีกครั้งก่อนยื่น</p>
        </Glass>
      </div>

      {editing && <Modal title={editing === "new" ? "เพิ่มรายได้" : "แก้ไขรายได้"} onClose={() => setEditing(null)}><IncomeForm year={year} rules={rules} income={editing === "new" ? null : editing} onClose={() => setEditing(null)} /></Modal>}
      {saving && (
        <Modal title="กันเงินค่าภาษี" onClose={() => setSaving(false)}>
          <ActionForm action={addPocket} extra={{ name: `ค่าภาษีปี ${year}`, kind: "LOCKED" }} submit="สร้างกระเป๋า" cancel={() => setSaving(false)} toast="สร้างกระเป๋าค่าภาษีแล้ว ไปเติมเงินได้ในหน้ากระเป๋า" onDone={() => setSaving(false)}>
            <Money label="ต้องมีให้ครบ" name="target" defaultValue={plain(Math.ceil(r.balance / 100) * 100)} />
            <Money label="ตั้งใจเก็บรอบละ" name="planPerCycle" placeholder="0" />
            <Select label="เก็บไว้ในบัญชี" name="accountId" options={accounts.map((a) => ({ value: a.id, label: a.name }))} />
          </ActionForm>
        </Modal>
      )}
    </div>
  );
}

function IncomeForm({ year, rules, income, onClose }: { year: number; rules: TaxRules; income: IncomeRow | null; onClose: () => void }) {
  const [section, setSection] = useState<Section>(income?.section ?? 2);
  const rule = rules.expense[section];
  const [subtype, setSubtype] = useState(income ? (income.actualExpense !== null && income.actualExpense !== undefined ? "actual" : (income.subtype ?? "")) : "");
  const options = [...rule.options.map((o) => ({ value: o.id, label: o.label })), ...(rule.actualAllowed ? [{ value: "actual", label: "หักตามจริง (ต้องมีหลักฐาน)" }] : [])];
  const picked = options.some((o) => o.value === subtype) ? subtype : options[0].value;
  return (
    <ActionForm action={saveIncome} extra={{ year, id: income?.id, section, subtype: picked }} submit={income ? "บันทึก" : "เพิ่มรายได้"} cancel={onClose} toast={income ? "บันทึกแล้ว" : "เพิ่มรายได้แล้ว"} onDone={onClose}>
      <Select label="ประเภท" value={section} onChange={(e) => setSection(Number(e.target.value) as Section)} options={Object.entries(SECTIONS).map(([value, label]) => ({ value, label }))} />
      <Field label="ใครจ่าย" name="payer" maxLength={40} defaultValue={income?.payer} />
      <div className="two"><Money label="รายได้ทั้งปีก่อนหัก" name="gross" defaultValue={income ? plain(income.gross) : ""} /><Money label="ภาษีที่ถูกหักไว้" name="withheld" placeholder="0" defaultValue={income?.withheld ? plain(income.withheld) : ""} /></div>
      {options.length > 1 && <Select label="หักค่าใช้จ่าย" value={picked} onChange={(e) => setSubtype(e.target.value)} options={options} />}
      {picked === "actual" && <Money label="ค่าใช้จ่ายจริงทั้งปี" name="actualExpense" defaultValue={income?.actualExpense ? plain(income.actualExpense) : ""} />}
      {section === 1 && <p className="sub">โบนัสใส่เพิ่มเป็นอีกแถวได้ แต่กด “ดึงเงินเดือนใหม่” แล้วแถวเงินเดือนและโบนัสจะถูกแทนที่</p>}
    </ActionForm>
  );
}
