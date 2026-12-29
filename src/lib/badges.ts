/** ชื่อ Badge ที่ผู้ใช้เห็นได้ เงื่อนไขอยู่ใน src/domain/achievements.ts ฝั่ง server เท่านั้น ห้าม import มาที่นี่ */
export const BADGES = [
  { id: "last-breath", name: "เฮือกสุดท้าย", group: "ทั่วไป" },
  { id: "rich-1", name: "รวยไม่ไหวแล้ว", group: "ทั่วไป" },
  { id: "rich-2", name: "รวยไม่ไหวแล้ว II", group: "ทั่วไป" },
  { id: "rich-3", name: "รวยไม่ไหวแล้ว III", group: "ทั่วไป" },
  { id: "same-food", name: "หัดแดกอย่างอื่นบ้าง", group: "ทั่วไป" },
  { id: "first-step", name: "ก้าวแรกสู่ความจน", group: "สายจน" },
  { id: "one-day-rich", name: "เศรษฐีหนึ่งวัน", group: "สายจน" },
  { id: "half-way", name: "ไปไม่ถึงฝัน", group: "สายจน" },
  { id: "broke-again", name: "ถังแตกซ้ำซาก", group: "สายจน" },
  { id: "swipe-first", name: "รูดก่อน ค่อยคิด", group: "สายจน" },
  { id: "self-loan", name: "ขอยืมตัวเองก่อน", group: "สายจน" },
  { id: "mama-michelin", name: "มาม่ามิชลิน", group: "สายจน" },
  { id: "gone-in-7-days", name: "เงินเดือนหรือเงินทอน", group: "สายจน" },
  { id: "exact-zero", name: "ตัวตึงสิ้นเดือน", group: "สายจน" },
  { id: "no-income", name: "ลืมรหัสรับเงิน", group: "สายจน" },
  { id: "3am", name: "ตีสามยังจะซื้อ", group: "สายนิสัย" },
  { id: "trigger-happy", name: "มือลั่น", group: "สายนิสัย" },
  { id: "caffeine", name: "คาเฟอีนแทนเลือด", group: "สายนิสัย" },
  { id: "subscriber", name: "ทาสรายเดือน", group: "สายนิสัย" },
  { id: "double-day", name: "เลขเบิ้ลไม่เคยพลาด", group: "สายนิสัย" },
  { id: "delivery-king", name: "เดลิเวอรี่คือชีวิต", group: "สายนิสัย" },
  { id: "procrastinator", name: "เดี๋ยวค่อยจด", group: "สายนิสัย" },
  { id: "sugar-broke", name: "สายเปย์ (ทั้งที่จน)", group: "สายนิสัย" },
  { id: "accountant", name: "นักบัญชีจำเป็น", group: "สายดี" },
  { id: "good-payer", name: "เจ้าหนี้รัก", group: "สายดี" },
  { id: "freedom", name: "ไถ่ตัว", group: "สายดี" },
  { id: "survivor", name: "ผู้รอดชีวิต", group: "สายดี" },
  { id: "no-spend-day", name: "วันแห่งความว่างเปล่า", group: "สายดี" },
  { id: "monk-mode", name: "บรรลุโสดาบัน", group: "สายดี" },
  { id: "ink-waruntorn", name: "หมูแดงมาแว้ว", group: "Side Quest" },
  { id: "mabelz-pixxie", name: "แพ้ทางมาเบล", group: "Side Quest" },
] as const;

export type BadgeId = (typeof BADGES)[number]["id"];
export type Badge = (typeof BADGES)[number];

/** โชว์บนหน้าแรกได้กี่อัน */
export const SHELF_MAX = 4;
/** ก่อนได้ ไม่บอกทั้งชื่อและรูป */
export const isSecret = (b: Badge) => b.group === "Side Quest";
/** รูปอยู่ที่ public/badges/<id>.webp */
export const badgeImage = (b: Badge) => `/badges/${b.id}.webp`;
export const findBadge = (id: string) => BADGES.find((b) => b.id === id);
