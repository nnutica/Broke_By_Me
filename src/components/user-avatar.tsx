import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

/** version เปลี่ยนทุกครั้งที่เปลี่ยนรูป เบราว์เซอร์จึงไม่ใช้รูปเก่าที่ค้างไว้ */
export function UserAvatar({ name, version, className }: { name: string; version: string | null; className?: string }) {
  return (
    <Avatar className={cn("size-[34px]", className)}>
      {version && <AvatarImage src={`/api/avatar?v=${version}`} alt="" className="object-cover" />}
      <AvatarFallback className="bg-lime text-base font-bold text-ink">{[...name][0]}</AvatarFallback>
    </Avatar>
  );
}
