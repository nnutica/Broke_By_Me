export const ACCOUNT_TYPES = { BANK: "บัญชีธนาคาร", CASH: "เงินสด", CARD: "บัตรเครดิต" } as const;
export const MONTH_OPTIONS = ["มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน", "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"].map((label, i) => ({ value: i + 1, label }));
/** ยอดในช่องกรอก ไม่มี comma */
export const plain = (satang: number) => (satang % 100 ? (satang / 100).toFixed(2) : String(satang / 100));
export const PASSWORD_MIN = 10;
export const PASSWORD_MAX = 128;
