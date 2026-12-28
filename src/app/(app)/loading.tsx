import { Glass } from "@/components/glass";

const Bar = ({ className }: { className: string }) => <div className={`animate-pulse rounded-full bg-white/12 ${className}`} />;

/** โครงหน้าที่ขึ้นทันทีเมื่อกดเมนู ระหว่างรอข้อมูลจาก server */
export default function Loading() {
  return (
    <>
      <div role="status" className="flex min-h-[46px] items-center px-1.5"><Bar className="h-8 w-36" /><span className="sr-only">กำลังโหลด</span></div>
      <div className="grid gap-[18px] md:grid-cols-2" aria-hidden="true">
        {[0, 1, 2, 3].map((i) => (
          <Glass key={i} className="grid min-h-[260px] content-start gap-4 p-[22px]">
            <Bar className="h-5 w-1/3" /><Bar className="h-12 w-1/2" /><Bar className="h-4 w-full" /><Bar className="h-4 w-5/6" /><Bar className="h-4 w-2/3" />
          </Glass>
        ))}
      </div>
    </>
  );
}
