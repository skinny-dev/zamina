import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-xl px-5 py-24">
      <h1 className="text-3xl font-extrabold">این صفحه پیدا نشد</h1>
      <Link href="/" className="mt-6 inline-flex min-h-11 items-center rounded-md bg-primary px-5 text-primary-foreground">صفحه‌ی اول</Link>
    </main>
  );
}
