"use client";

import { Card } from "@/components/glass";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return <Card className="grid gap-3.5"><h2>เปิดหน้านี้ไม่สำเร็จ</h2><p className="text-sm text-soft">ต่อฐานข้อมูลไม่ได้ชั่วคราว ข้อมูลที่จดไว้ยังอยู่ครบ</p><Button onClick={reset}>ลองอีกครั้ง</Button></Card>;
}
