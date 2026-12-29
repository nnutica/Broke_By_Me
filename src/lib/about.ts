/** เนื้อหาที่เปลี่ยนบ่อยของหน้า /about แก้ที่นี่ที่เดียว เลข Version อยู่ใน package.json */

// เปลี่ยนรูป: วางรูปใหม่ทับ public/nut.jpg
export const DEV = {
  photo: "/nut.jpg",
  name: "Nitinat Loruthai (Nut)",
  title: "จักรพรรดิผู้พิทักษ์เมฆาแห่งเพื่อนหมูแดงแฟมิลี่",
};

/** เรียงตามลำดับที่จะทำ done = ขีดฆ่า เก็บไว้แค่ 3-5 อันล่าสุด */
export const ROADMAP: { text: string; done?: boolean }[] = [
  { text: "แก้ไขบิลได้", done: true },
  { text: "สีบอกอาการกระเป๋า", done: true },
  { text: "ตั้งบัญชีหลัก", done: true },
  { text: "จดด่วนบนมือถือ", done: true },
  { text: "บิลเงินต่างประเทศ", done: true },
  { text: "Noti" },
  { text: "เลือกธีมได้" },
  { text: "ผ่อน 0%" },
  { text: "Achievement Collection" },
  { text: "ใบชันสูตรกระเป๋าตัง" },
  { text: "กระเป๋าร่วม" },
  { text: "พอร์ตหุ้น" },
  { text: "AI ช่วยดูการใช้เงิน" },
];
