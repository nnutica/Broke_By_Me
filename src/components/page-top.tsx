import Image from "next/image";
import Link from "next/link";
import { thaiDay, thaiMonth, todayBangkok } from "@/domain/cycle";
import { requireProfile } from "@/server/session";

export async function PageTop({ title }: { title: string }) {
  const { displayName } = await requireProfile();
  const today = todayBangkok();
  return (
    <div className="top">
      <div><Image src="/icon.png" alt="" width={40} height={40} /><h1>{title}</h1></div>
      <div>
        <span className="sub">{thaiDay(today)} {thaiMonth(today).split(" ")[1]}</span>
        <Link className="who" href="/settings"><span className="ava">{[...displayName][0]}</span><span>{displayName}</span></Link>
      </div>
    </div>
  );
}
