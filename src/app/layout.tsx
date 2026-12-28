import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Broke By Me", template: "%s | Broke By Me" },
  description: "Zero Balance Wallet Cry ทนอีกนิด เงินจะออกแล้ว",
  robots: { index: false, follow: false },
};
export const viewport: Viewport = { themeColor: "#10131f" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="th">
      <body>{children}</body>
    </html>
  );
}
