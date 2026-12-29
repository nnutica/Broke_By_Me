import type { Metadata, Viewport } from "next";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Broke By Me", template: "%s | Broke By Me" },
  description: "Zero Balance Wallet Cry ทนอีกนิด เงินจะออกแล้ว",
  manifest: "/app.webmanifest",
  appleWebApp: { title: "Broke By Me", statusBarStyle: "black" },
  robots: { index: false, follow: false },
};
export const viewport: Viewport = { themeColor: "#10131f" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="th" className="dark">
      {/* ส่วนขยายอย่าง ColorZilla เติม attribute ที่ body ก่อน React ทำงาน */}
      <body suppressHydrationWarning>
        {children}
        <Toaster />
      </body>
    </html>
  );
}
