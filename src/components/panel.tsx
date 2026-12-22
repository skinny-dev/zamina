import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { signOutAction } from "@/app/actions";
import { NewDot } from "@/components/new-dot";
import type { User } from "@/db/schema";
import { canOpen, ROLE_LABEL, type Area } from "@/lib/roles";
import type { Feature } from "@/lib/releases";

const LINKS: { href: Area; label: string; feature?: Feature }[] = [
  { href: "/admin", label: "سفارش‌ها" },
  { href: "/admin/users", label: "کاربران و نقش‌ها", feature: "staff" },
  { href: "/expert", label: "پرونده‌های کارشناسی" },
  { href: "/account", label: "پرونده‌های من" },
];

export function Panel({ user, current, title, children }: { user: User; current: Area; title: string; children: ReactNode }) {
  return (
    <div className="min-h-dvh md:flex">
      <header className="bg-navy text-sand md:flex md:w-60 md:shrink-0 md:flex-col md:justify-between">
        <div className="p-5">
          <Link href="/" className="inline-block">
            <Image src="/logo-dark.svg" alt="زمینا" width={110} height={40} className="h-10 w-auto" priority />
          </Link>
          <nav aria-label="پنل" className="mt-5 flex flex-wrap gap-1 md:flex-col">
            {LINKS.filter((link) => canOpen(user.role, link.href)).map(({ href, label, feature }) => (
              <Link
                key={href}
                href={href}
                aria-current={href === current ? "page" : undefined}
                className="flex min-h-11 items-center rounded-lg px-3 aria-[current=page]:bg-sand aria-[current=page]:font-bold aria-[current=page]:text-navy"
              >
                {label}
                {feature && <NewDot feature={feature} />}
              </Link>
            ))}
          </nav>
        </div>
        <div className="flex items-center justify-between gap-3 px-5 pb-5 md:block">
          <p>
            <span className="font-bold">{user.name ?? <bdi dir="ltr">{user.phone}</bdi>}</span>
            <span className="block text-sm">{ROLE_LABEL[user.role]}</span>
          </p>
          <form action={signOutAction}>
            <button className="min-h-11 cursor-pointer underline underline-offset-4">خروج</button>
          </form>
        </div>
      </header>
      <main className="min-w-0 flex-1 p-5 md:p-10">
        <h1 className="text-3xl font-extrabold">{title}</h1>
        {children}
      </main>
    </div>
  );
}
