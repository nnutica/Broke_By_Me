import Link from "next/link";
import { version } from "../../package.json";

export const AboutLink = () => (
  <p className="text-center text-sm text-soft">
    <Link href="/about" className="inline-flex min-h-11 items-center gap-2 px-3 underline-offset-4 hover:underline">About This App <span className="tabular-nums">v{version}</span></Link>
  </p>
);
