/**
 * พื้นหลังที่มากับแอพ เพิ่มรูปใหม่: วางไฟล์ใน public/backgrounds แล้วเพิ่มหนึ่งบรรทัดตรงนี้
 * tint คือความเข้มกระจกที่อ่านออกบนรูปนั้น 15-90 รูปยิ่งสว่างยิ่งต้องใช้เลขสูง
 * dim คือความมืดที่ทับรูปทั้งใบ 0-1 ใช้กับรูปสว่างที่ตัวหนังสือนอกกระจกอ่านยาก
 */
export const BACKGROUNDS = [
  { key: "city", name: "เมืองกลางคืน", src: "/backgrounds/city.jpg", tint: 44, dim: 0 },
  { key: "shibuya", name: "ชิบูย่า", src: "/backgrounds/shibuya.webp", tint: 58, dim: 0.15 },
  { key: "hills", name: "ทุ่งหญ้า", src: "/backgrounds/hills.webp", tint: 64, dim: 0.22 },
] as const;

/** รูปที่ผู้ใช้ใส่เอง เก็บในเบราว์เซอร์ */
export const OWN = "own";
export const BACKGROUND_KEYS = [OWN, ...BACKGROUNDS.map((b) => b.key)] as const;
export const findBackground = (key: string) => BACKGROUNDS.find((b) => b.key === key) ?? BACKGROUNDS[0];
/** รูปย่อสำหรับช่องเลือก ไม่ต้องโหลดรูปเต็มทุกใบ */
export const thumbnail = (src: string) => `/_next/image?url=${encodeURIComponent(src)}&w=384&q=75`;
