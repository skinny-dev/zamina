import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { LandMap } from "@/components/land-map";
import { NewDot } from "@/components/new-dot";
import { siteUrl } from "@/lib/site";

export const metadata: Metadata = { alternates: { canonical: "/" } };

const CHECKS = [
  ["شهری", "کاربری زمین در طرح مصوب، محدوده و عرض معبر"],
  ["اقتصادی", "ارزش زمین در مقایسه با زمین‌های مشابه"],
  ["محیطی", "فاصله تا مسیل، خط برق و حریم‌ها"],
  ["حقوقی", "وضع سند و استعلام‌های لازم"],
  ["سرمایه‌گذاری", "جمع‌بندی کارشناس درباره‌ی خرید"],
] as const;

export default function Home() {
  const url = siteUrl();
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "Organization", "@id": `${url}/#org`, name: "زمینا", url, logo: `${url}/logo-light.svg` },
      { "@type": "WebSite", name: "زمینا", url, inLanguage: "fa", publisher: { "@id": `${url}/#org` } },
    ],
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <main>
        <section aria-label="پیدا کردن زمین" className="relative isolate h-[calc(100dvh-3rem)] min-h-[38rem] overflow-hidden side:min-h-[42rem] short:min-h-[24rem] bg-sand-soft">
          <LandMap
            heading={
              <>
                <h1 className="text-xl leading-snug font-extrabold text-white md:text-3xl md:leading-snug short:sr-only">قبل از خرید، زمین را چکاپ کنید</h1>
                <p className="mt-2 hidden md:block short:hidden">کاربری، سند، حریم و ارزش زمین را پیش از خرید یا ساخت بررسی می‌کنیم.</p>
              </>
            }
            searchDot={<NewDot feature="mapSearch" />}
            hereDot={<NewDot feature="mapHere" />}
          />
          <header className="absolute inset-x-3 top-3 z-20 flex items-center justify-between gap-3 rounded-2xl bg-white py-1.5 ps-4 pe-1.5 shadow-lg md:inset-x-6 md:top-6 short:inset-x-3 short:top-3">
            <Link href="/" className="flex min-h-11 items-center">
              <Image src="/logo-light.svg" alt="زمینا" width={121} height={44} className="h-9 w-auto md:h-11" priority />
            </Link>
            <nav aria-label="اصلی" className="flex items-center gap-1 text-sm font-semibold md:text-base">
              <a href="#checks" className="hidden min-h-11 items-center rounded-lg px-3 hover:bg-sand-soft md:flex">
                چه چیزی بررسی می‌شود؟
              </a>
              <Link href="/account" className="flex min-h-11 items-center rounded-lg px-2 hover:bg-sand-soft md:px-3">
                پرونده‌های من
              </Link>
              <Link href="/login" className="flex min-h-11 items-center rounded-lg bg-navy px-3 text-white md:px-5">
                ورود
              </Link>
            </nav>
          </header>
        </section>
        <section id="checks" className="mx-auto max-w-5xl px-5 py-16">
          <h2 className="text-2xl font-bold">پیش از خرید چه چیزی بررسی می‌شود؟</h2>
          <dl className="mt-6">
            {CHECKS.map(([name, text]) => (
              <div key={name} className="grid gap-1 border-t border-line py-4 md:grid-cols-[12rem_1fr]">
                <dt className="font-bold">{name}</dt>
                <dd>{text}</dd>
              </div>
            ))}
          </dl>
        </section>
      </main>
    </>
  );
}
