import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { homeOf } from "@/lib/roles";
import { LoginForm } from "./form";

export const metadata: Metadata = { title: "ورود", robots: { index: false } };

export default async function LoginPage() {
  const user = await currentUser();
  if (user) redirect(homeOf(user.role));
  return (
    <main className="mx-auto max-w-md px-5 py-10">
      <Link href="/" className="mb-14 inline-block">
        <Image src="/logo-light.svg" alt="زمینا" width={121} height={44} className="h-11 w-auto" priority />
      </Link>
      <LoginForm />
    </main>
  );
}
