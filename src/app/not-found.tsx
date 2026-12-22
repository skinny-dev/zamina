import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-xl px-5 py-24">
      <h1 className="text-3xl font-extrabold">این صفحه پیدا نشد</h1>
      <Link href="/" className="btn btn-main mt-6">
        صفحه‌ی اول
      </Link>
    </main>
  );
}
