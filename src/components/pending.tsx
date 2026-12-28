"use client";

import { LoaderCircle } from "lucide-react";
import { useLinkStatus } from "next/link";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** วางไว้ใน <Link> หมุนตั้งแต่กดจนหน้าใหม่ขึ้น จองที่ไว้ก่อน ปุ่มจึงไม่ขยับ */
export function LinkSpinner({ className }: { className?: string }) {
  const { pending } = useLinkStatus();
  return <LoaderCircle aria-hidden="true" data-pending={pending || undefined} className={cn("size-4 flex-none opacity-0 transition-opacity", pending && "animate-spin opacity-100 delay-75", className)} />;
}

export function SearchButton() {
  const { pending } = useFormStatus();
  return <Button variant="secondary" disabled={pending}>{pending ? "กำลังค้นหา" : "ค้นหา"}</Button>;
}
