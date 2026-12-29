/** เรียงตามลำดับที่ต้องใส่กลับ แม่มาก่อนลูก ไม่รวม Session กับ Verification เพราะใช้เข้าระบบแทนกันได้ */
export const TABLES = ["user", "account", "invite", "profile", "salaryHistory", "payCycle", "earnedBadge", "moneyAccount", "category", "merchant", "transaction", "pocket", "bill", "billPayment", "pocketMovement", "necessityRule", "taxYear", "incomeSource", "deductionEntry"] as const;

type Row = Record<string, unknown>;
export interface Delegate { findMany(): Promise<Row[]>; count(): Promise<number>; createMany(a: { data: Row[] }): Promise<{ count: number }> }
export const table = (client: object, name: (typeof TABLES)[number]) => (client as Record<string, Delegate>)[name];
