"use client";

import { Glass } from "@/components/glass";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return <Glass className="card stack"><h2>เปิดหน้านี้ไม่สำเร็จ</h2><p className="sub">ต่อฐานข้อมูลไม่ได้ชั่วคราว ข้อมูลที่จดไว้ยังอยู่ครบ</p><button className="pill go" onClick={reset}>ลองอีกครั้ง</button></Glass>;
}
