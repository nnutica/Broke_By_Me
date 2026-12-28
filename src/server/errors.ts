/** ไม่มีอยู่ หรือไม่ใช่ของผู้ใช้คนนี้ ห้ามแยกสองกรณีนี้ให้คนเรียกรู้ */
export class NotFoundError extends Error {
  constructor() {
    super("ไม่พบข้อมูลนี้");
  }
}

/** ผิดกติกา message เป็นข้อความที่แสดงให้ผู้ใช้เห็นได้เลย */
export class RuleError extends Error {}

export const isUniqueViolation = (e: unknown) => typeof e === "object" && e !== null && (e as { code?: string }).code === "P2002";
