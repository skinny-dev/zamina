import type { Metadata } from "next";
import { Panel } from "@/components/panel";
import { db } from "@/db/client";
import { requireArea } from "@/lib/auth";
import { ROLE_LABEL } from "@/lib/roles";
import { listStaff } from "@/lib/staff";
import { setActiveAction } from "./actions";
import { StaffForm } from "./form";

export const metadata: Metadata = { title: "کاربران و نقش‌ها", robots: { index: false } };

export default async function UsersPage() {
  const user = await requireArea("/admin/users");
  const staff = await listStaff(db());
  return (
    <Panel user={user} current="/admin/users" title="کاربران و نقش‌ها">
      <div className="mt-8 grid items-start gap-10 xl:grid-cols-[1fr_22rem]">
        <div className="overflow-x-auto">
          <table className="w-full min-w-lg text-start">
            <thead>
              <tr className="border-b-2 border-navy text-sm">
                {["نام", "موبایل", "نقش", "وضعیت"].map((h) => (
                  <th key={h} scope="col" className="py-2 text-start font-semibold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {staff.map((person) => (
                <tr key={person.id} className="border-b border-line">
                  <th scope="row" className="py-3 text-start">
                    {person.name ?? "بدون نام"}
                  </th>
                  <td>
                    <bdi dir="ltr">{person.phone}</bdi>
                  </td>
                  <td>{ROLE_LABEL[person.role]}</td>
                  <td>
                    {person.active ? "فعال" : "غیرفعال"}
                    {person.id !== user.id && (
                      <form action={setActiveAction} className="ms-3 inline">
                        <input type="hidden" name="id" value={person.id} />
                        <input type="hidden" name="active" value={person.active ? "0" : "1"} />
                        <button className="min-h-11 cursor-pointer underline underline-offset-4">
                          {person.active ? "غیرفعال کردن" : "فعال کردن"}
                        </button>
                      </form>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <StaffForm />
      </div>
    </Panel>
  );
}
