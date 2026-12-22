import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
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
      <header className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-5 py-5">
        <Image src="/logo-light.svg" alt="زمینا" width={121} height={44} className="h-11 w-auto" priority />
        <Link href="/login" className="btn bg-navy text-white">
          ورود با موبایل
        </Link>
      </header>
      <main>
        <section className="bg-sand">
          <div className="mx-auto max-w-5xl px-5 py-20">
            <h1 className="max-w-2xl text-4xl leading-snug font-extrabold md:text-5xl md:leading-snug">قبل از خرید، زمین را چکاپ کنید</h1>
            <p className="mt-4 max-w-2xl text-lg">
              زمینا سامانه‌ی ارزیابی و کارشناسی زمین است. کاربری، سند، حریم و ارزش زمین را پیش از خرید یا ساخت بررسی می‌کند و نتیجه را
              در گزارش مکتوب کارشناس تحویل می‌دهد.
            </p>
          </div>
        </section>
        <section className="mx-auto max-w-5xl px-5 py-16">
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
