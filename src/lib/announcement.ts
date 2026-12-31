import type { LocalDate } from "@/domain/cycle";

interface Announcement { id: string; image: string; width: number; height: number; alt: string; button: string; until: LocalDate }

/**
 * ประกาศที่เด้งเมื่อเข้าแอพ ไม่มีประกาศให้ใส่ null
 * เปลี่ยนรูป: วางไฟล์ใน public/announcements แล้วเปลี่ยน id ด้วย คนที่ปิดอันเก่าไปแล้วจะได้เห็นอันใหม่
 * until คือวันสุดท้ายที่ยังขึ้น
 */
export const ANNOUNCEMENT: Announcement | null = {
  id: "new-year-2027",
  image: "/announcements/new-year-2027.webp",
  width: 864,
  height: 1152,
  alt: "Broke By Me Happy New Year 2027 ปีใหม่ เขาให้กลับบ้าน ไม่ใช่กลับไปหาคนเก่า",
  button: "กลับบ้านแล้ว ไม่ทักแน่นอน",
  until: "2027-01-05",
};
