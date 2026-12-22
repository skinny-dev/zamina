import type { Metadata } from "next";
import { Panel } from "@/components/panel";
import { requireArea } from "@/lib/auth";

export const metadata: Metadata = { title: "سفارش‌ها", robots: { index: false } };

export default async function Page() {
  const user = await requireArea("/admin");
  return (
    <Panel user={user} current="/admin" title="سفارش‌ها">
      <p className="mt-4">هنوز سفارشی ثبت نشده است.</p>
    </Panel>
  );
}
