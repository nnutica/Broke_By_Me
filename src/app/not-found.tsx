import Link from "next/link";
import { Background } from "@/components/background";
import { Glass } from "@/components/glass";

export default function NotFound() {
  return <div className="solo login"><Background /><Glass><h1>ไม่มีหน้านี้</h1><Link className="pill go" href="/">กลับหน้าแรก</Link></Glass></div>;
}
