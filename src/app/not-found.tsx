import Link from "next/link";
import { SoloPage } from "@/components/solo-page";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return <SoloPage className="grid justify-items-center gap-[22px] text-center"><h1>ไม่มีหน้านี้</h1><Link className={buttonVariants()} href="/">กลับหน้าแรก</Link></SoloPage>;
}
