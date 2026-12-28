/** กันไม่ให้ผู้ใช้เผลอใส่เลขบัญชีหรือเลขบัตรลงในชื่อ */
export const looksLikeAccountNumber = (name: string) => /[\d๐-๙](?:[\s-]*[\d๐-๙]){6,}/.test(name);
export const NAME_NUMBER_MESSAGE = "ใส่แค่ชื่อเล่น ไม่ต้องใส่เลขบัญชีหรือเลขบัตร";
export const merchantKey = (name: string) => name.trim().replace(/\s+/g, " ").toLowerCase();
