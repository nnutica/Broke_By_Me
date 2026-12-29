import type { LocalDate } from "@/domain/cycle";

interface Announcement { id: string; image: string; width: number; height: number; alt: string; button: string; until: LocalDate }

/**
 * ประกาศที่เด้งเมื่อเข้าแอพ ไม่มีประกาศให้ใส่ null
 * เปลี่ยนรูป: วางไฟล์ใน public/announcements แล้วเปลี่ยน id ด้วย คนที่ปิดอันเก่าไปแล้วจะได้เห็นอันใหม่
 * until คือวันสุดท้ายที่ยังขึ้น
 */
export const ANNOUNCEMENT: Announcement | null = {
  id: "beta-2026-12-30",
  image: "/announcements/beta.webp",
  width: 1200,
  height: 1600,
  alt: "Broke By Me Close Beta Tester มาร่วมด้วย ช่วยกันแตก ในหลายๆ ความหมาย เปิดตัว 30 ธันวาคม",
  button: "พร้อมแตกแล้ว!!!",
  until: "2027-01-05",
};
