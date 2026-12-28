/**
 * พื้นหลังที่มากับแอพ เพิ่มรูปใหม่: วางไฟล์ใน public/backgrounds แล้วเพิ่มหนึ่งบรรทัดตรงนี้
 * tint คือความเข้มกระจกที่อ่านออกบนรูปนั้น 15-90 รูปยิ่งสว่างยิ่งต้องใช้เลขสูง
 */
export const BACKGROUNDS = [
  { key: "city", name: "เมืองกลางคืน", src: "/backgrounds/city.jpg", tint: 44 },
] as const;

/** รูปที่ผู้ใช้ใส่เอง เก็บในเบราว์เซอร์ */
export const OWN = "own";
export const BACKGROUND_KEYS = [OWN, ...BACKGROUNDS.map((b) => b.key)] as const;
export const backgroundSrc = (key: string) => (BACKGROUNDS.find((b) => b.key === key) ?? BACKGROUNDS[0]).src;
