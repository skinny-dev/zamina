import type { Metadata } from "next";
import type { ReactNode } from "react";
import { siteUrl } from "@/lib/site";
import "@/studio/styles.css";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: "ارزیابی زمین پیش از خرید | زمینا", template: "%s | زمینا" },
  description: "کاربری، سند، حریم و ارزش زمین را پیش از خرید بررسی کنید و نتیجه را در گزارش مکتوب کارشناس بگیرید.",
  openGraph: { siteName: "زمینا", locale: "fa_IR", type: "website" },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fa" dir="rtl">
      <body>{children}</body>
    </html>
  );
}
