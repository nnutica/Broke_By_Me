import type { Satang } from "./money";

/** ต้องเก็บรอบละเท่าไหร่ถึงจะทันเป้า ปัดขึ้นเป็นบาทเต็ม */
export function suggestedPlan(target: Satang, held: Satang, cyclesLeft: number): Satang {
  const need = Math.max(0, target - held);
  return Math.ceil(need / Math.max(1, cyclesLeft) / 100) * 100;
}
