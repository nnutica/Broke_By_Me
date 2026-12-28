import Image from "next/image";
import Link from "next/link";
import { UserAvatar } from "@/components/user-avatar";
import { thaiDay, thaiMonth, todayBangkok } from "@/domain/cycle";
import { requireProfile } from "@/server/session";

export async function PageTop({ title }: { title: string }) {
  const { displayName, avatarId } = await requireProfile();
  const today = todayBangkok();
  return (
    <div className="flex min-h-[46px] flex-wrap items-center justify-between gap-3 px-1.5">
      <div className="flex items-center gap-3">
        <Image src="/icon.png" alt="" width={40} height={40} className="rounded-[11px] ring-1 ring-white/35 lg:hidden" />
        <h1 className="text-[28px] font-semibold tracking-tight text-shadow-[0_2px_14px_rgba(0,0,0,.5)]">{title}</h1>
      </div>
      <div className="flex items-center gap-3">
        <span className="text-sm text-shadow-[0_1px_8px_rgba(0,0,0,.7)]">{thaiDay(today)} {thaiMonth(today).split(" ")[1]}</span>
        <Link href="/settings" className="flex min-h-11 max-w-52 items-center gap-2.5 rounded-full bg-[#0e111e]/55 pr-4 pl-1.5 inset-ring inset-ring-white/28 hover:bg-white/20">
          <UserAvatar name={displayName} version={avatarId} />
          <span className="truncate">{displayName}</span>
        </Link>
      </div>
    </div>
  );
}
