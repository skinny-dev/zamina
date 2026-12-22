import type { Metadata } from "next";
import { Panel } from "@/components/panel";
import { requireArea } from "@/lib/auth";

export const metadata: Metadata = { title: "پرونده‌های کارشناسی", robots: { index: false } };

export default async function Page() {
  const user = await requireArea("/expert");
  return (
    <Panel user={user} current="/expert" title="پرونده‌های کارشناسی">
      <p className="mt-4">هنوز پرونده‌ای به شما ارجاع نشده است.</p>
    </Panel>
  );
}
