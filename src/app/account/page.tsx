import type { Metadata } from "next";
import { Panel } from "@/components/panel";
import { requireArea } from "@/lib/auth";

export const metadata: Metadata = { title: "پرونده‌های من", robots: { index: false } };

export default async function Page() {
  const user = await requireArea("/account");
  return (
    <Panel user={user} current="/account" title="پرونده‌های من">
      <p className="mt-4">هنوز پرونده‌ای ندارید.</p>
    </Panel>
  );
}
