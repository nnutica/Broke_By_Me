"use client";

import { Pencil, X } from "lucide-react";
import { useState } from "react";
import { addPocket, importSalary, removeIncome, saveDeduction, saveIncome } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";
import { formatBaht, parseBahtOrZero } from "@/domain/money";
import { thaiDay, thaiMonth } from "@/domain/cycle";
import { computeTax, whatIf } from "@/domain/tax/engine";
import { rulesFor } from "@/domain/tax/rules";
import type { Section, TaxRules } from "@/domain/tax/types";
import { plain } from "@/lib/labels";
import { cn } from "@/lib/utils";
import type { IncomeRow } from "@/server/tax";
import { ActionForm, Card, Field, Modal, Money, SelectField, useAction } from "./glass";
import { CardHead, Empty, Row, RowText, Rows } from "./layout";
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
const line2 = "grid grid-cols-[minmax(0,1fr)_150px] items-center gap-3";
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
    const invalid = typed[d.id] !== undefined && parseBahtOrZero(typed[d.id]) === null;
    const over = line.asked * (d.donation ?? 1) > line.used;
    return (
      <div className={line2} key={d.id}>
        <label htmlFor={"d-" + d.id}>{d.label}<br /><small className={cn("text-sm", invalid ? "text-destructive" : "text-soft")}>{invalid ? "กรอกเป็นตัวเลข" : over ? `ใช้สิทธิ์ได้ ${baht(line.used)}` : (d.note ?? (line.limit === null || d.donation ? "" : `ไม่เกิน ${baht(line.limit)}`))}</small></label>
        <Input id={"d-" + d.id} className="text-right" inputMode="decimal" autoComplete="off" placeholder="0" value={typed[d.id] ?? (deductions[d.id] ? plain(deductions[d.id]) : "")} onChange={(e) => setTyped((t) => ({ ...t, [d.id]: e.target.value }))} onBlur={() => save(d.id)} aria-invalid={invalid} />
      </div>
    );
  };

  return (
    <div className="grid items-start gap-[18px] min-[801px]:grid-cols-2">
      <div className="grid gap-[18px]">
        <Card>
          <CardHead title={`รายได้ปี ${year}`}><div className="flex flex-wrap gap-2"><Button variant="secondary" disabled={pending} onClick={() => run(importSalary, { year }, { toast: "ดึงเงินเดือนล่าสุดมาแล้ว" })}>ดึงเงินเดือนใหม่</Button><Button onClick={() => setEditing("new")}>เพิ่มรายได้</Button></div></CardHead>
          <Rows>
            {!incomes.length && <Empty>ยังไม่มีรายได้ของปีนี้ ใส่เงินเดือนแต่ละช่วงในหน้าตั้งค่า แล้วกดดึงเงินเดือนใหม่</Empty>}
            {incomes.map((i) => (
              <Row key={i.id}>
                <RowText title={i.payer}>{SECTIONS[i.section]}{i.withheld > 0 && `, ถูกหักไว้ ${baht(i.withheld)}`}</RowText>
                <b>{baht(i.gross)}</b>
                <div className="-mr-2.5 flex">
                  <Button variant="ghost" size="icon" aria-label={`แก้ไข ${i.payer}`} onClick={() => setEditing(i)}><Pencil className="size-[18px]" /></Button>
                  <Button variant="ghost" size="icon" aria-label={`ลบ ${i.payer}`} disabled={pending} onClick={() => run(removeIncome, { year, id: i.id }, { toast: `ลบ ${i.payer} แล้ว` })}><X /></Button>
                </div>
              </Row>
            ))}
          </Rows>
        </Card>
        <Card className="grid gap-3.5">
          <h2>ลดหย่อน</h2>
          <div className={line2}><span>ส่วนตัว<br /><small className="text-sm text-soft">ได้ทุกคน</small></span><b className="pr-4 text-right">{baht(rules.personal)}</b></div>
          {rules.deductions.filter((d) => COMMON.includes(d.id)).map(row)}
          <details>
            <summary className="cursor-pointer py-2 underline underline-offset-4">ลดหย่อนอื่นๆ</summary>
            <div className="mt-2.5 grid gap-3.5">{rules.deductions.filter((d) => !COMMON.includes(d.id)).map(row)}</div>
          </details>
        </Card>
      </div>

      <div className="grid gap-[18px]">
        <Card lens>
          <p>{r.balance === 0 ? "พอดีกับที่ถูกหักไว้" : owes ? "น่าจะต้องจ่ายเพิ่ม" : "น่าจะได้เงินคืน"}</p>
          <div className="text-[clamp(52px,6vw,84px)] leading-tight font-semibold tracking-tighter" data-testid="tax-balance">{baht(Math.abs(r.balance))}</div>
          <p className="text-sm text-soft">ภาษีทั้งปี {baht(r.tax)} บาท จากเงินได้สุทธิ {baht(r.net)} บาท{r.method === "half-percent" && " คิดแบบ 0.5% ของเงินได้เพราะสูงกว่าแบบขั้นบันได"}</p>
          <div className="mt-5 grid h-[130px] grid-cols-8 items-end gap-1.5 text-center text-[13px]" role="img" aria-label="ขั้นภาษีที่ใช้ไปแล้ว">
            {r.brackets.map((b, i) => (
              <div key={b.pct}>
                <div className="mb-1 flex items-end overflow-hidden rounded-[8px] bg-white/17" style={{ height: 24 + i * 11 }}><div className="w-full bg-lime" style={{ height: (b.size === null ? (b.filled ? 100 : 0) : (b.filled / b.size) * 100) + "%" }} /></div>
                {b.pct}%
              </div>
            ))}
          </div>
          {owes && <Button className="mt-[18px] w-full" onClick={() => setSaving(true)}>กันเงินค่าภาษี</Button>}
        </Card>
        <Card className="grid gap-3.5">
          <h2>ถ้าซื้อเพิ่ม จะลดภาษีเท่าไหร่</h2>
          <SelectField label="ซื้ออะไร" value={buy} onChange={setBuy} options={rules.deductions.filter((d) => d.buyable).map((d) => ({ value: d.id, label: d.label }))} />
          <Slider min={0} max={200000} step={1000} value={[extra / 100]} onValueChange={([v]) => setExtra(v * 100)} aria-label="จำนวนเงินที่จะซื้อ" aria-valuetext={`${baht(extra)} บาท`} />
          <p>{extra ? <>จ่าย <b>{baht(extra)}</b> บาท ลดภาษีได้ <b className="text-lime">{baht(sim.taxSaved)}</b> บาท{sim.usable < extra && ` ใช้สิทธิ์ได้แค่ ${baht(sim.usable)}`}</> : "เลื่อนเพื่อดูว่าลดภาษีได้เท่าไหร่"}</p>
        </Card>
        <Card>
          <CardHead title="คิดยังไง" />
          <Rows>
            {([["รายได้ทั้งปี", r.gross], ["หักค่าใช้จ่าย", -r.expense], ["หักลดหย่อน", -r.totalDeductions], ["เงินได้สุทธิ", r.net], ["ภาษีทั้งปี", r.tax], ["ถูกหักไว้แล้ว", -r.withheld]] as const).map(([label, v]) => <Row key={label}><RowText title={label} /><b>{baht(v)}</b></Row>)}
          </Rows>
          <p className="text-sm text-soft">ตัวเลขประมาณการ ยื่นจริงถึง {thaiDay(rules.filingDeadline)} {thaiMonth(rules.filingDeadline).split(" ")[1]} ตรวจกับกรมสรรพากรอีกครั้งก่อนยื่น</p>
        </Card>
      </div>

      {editing && <Modal title={editing === "new" ? "เพิ่มรายได้" : "แก้ไขรายได้"} onClose={() => setEditing(null)}><IncomeForm year={year} rules={rules} income={editing === "new" ? null : editing} onClose={() => setEditing(null)} /></Modal>}
      {saving && (
        <Modal title="กันเงินค่าภาษี" onClose={() => setSaving(false)}>
          <ActionForm action={addPocket} extra={{ name: `ค่าภาษีปี ${year}`, kind: "LOCKED" }} submit="สร้างกระเป๋า" cancel={() => setSaving(false)} toast="สร้างกระเป๋าค่าภาษีแล้ว ไปเติมเงินได้ในหน้ากระเป๋า" onDone={() => setSaving(false)}>
            <Money label="ต้องมีให้ครบ" name="target" defaultValue={plain(Math.ceil(r.balance / 100) * 100)} />
            <Money label="ตั้งใจเก็บรอบละ" name="planPerCycle" placeholder="0" />
            <SelectField label="เก็บไว้ในบัญชี" name="accountId" options={accounts.map((a) => ({ value: a.id, label: a.name }))} />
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
      <SelectField label="ประเภท" value={section} onChange={(v) => setSection(Number(v) as Section)} options={Object.entries(SECTIONS).map(([value, label]) => ({ value, label }))} />
      <Field label="ใครจ่าย" name="payer" maxLength={40} defaultValue={income?.payer} />
      <div className="grid grid-cols-2 items-end gap-2.5"><Money label="รายได้ทั้งปีก่อนหัก" name="gross" defaultValue={income ? plain(income.gross) : ""} /><Money label="ภาษีที่ถูกหักไว้" name="withheld" placeholder="0" defaultValue={income?.withheld ? plain(income.withheld) : ""} /></div>
      {options.length > 1 && <SelectField label="หักค่าใช้จ่าย" value={picked} onChange={setSubtype} options={options} />}
      {picked === "actual" && <Money label="ค่าใช้จ่ายจริงทั้งปี" name="actualExpense" defaultValue={income?.actualExpense ? plain(income.actualExpense) : ""} />}
      {section === 4 && <p className="text-sm text-soft">ดอกเบี้ยและเงินปันผลที่ถูกหักภาษีไว้แล้ว เลือกไม่นำมารวมได้ ถ้าไม่รวมก็ไม่ต้องใส่ตรงนี้</p>}
      {section === 1 && <p className="text-sm text-soft">โบนัสใส่เพิ่มเป็นอีกแถวได้ แต่กด “ดึงเงินเดือนใหม่” แล้วแถวเงินเดือนและโบนัสจะถูกแทนที่</p>}
    </ActionForm>
  );
}
