import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";
import { Background } from "./background";
import { Glass } from "./glass";

/** หน้าเดี่ยวที่ไม่มีเมนู: login ตั้งรหัสผ่าน เข้าครั้งแรก */
export function SoloPage({ className, ...props }: ComponentProps<typeof Glass>) {
  return (
    <div className="grid min-h-dvh place-items-center px-4 py-6">
      <Background />
      <Glass className={cn("w-[min(620px,100%)] p-[clamp(24px,5vw,44px)] [&_h1]:text-[clamp(30px,5vw,42px)] [&_h1]:leading-tight [&_h1]:font-semibold [&_h1]:tracking-tight", className)} {...props} />
    </div>
  );
}
