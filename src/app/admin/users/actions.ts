"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db/client";
import { requireArea } from "@/lib/auth";
import { normalizePhone } from "@/lib/phone";
import { ROLES } from "@/lib/roles";
import { setActive, setStaff } from "@/lib/staff";

export type StaffState = { error?: string; saved?: string };

const SELF = "نقش و وضعیت خودتان را مدیر دیگری باید تغییر دهد.";
const staffForm = z.object({ name: z.string().trim().min(2).max(80), role: z.enum(ROLES) });

export async function saveStaffAction(_: StaffState, form: FormData): Promise<StaffState> {
  const actor = await requireArea("/admin/users");
  const phone = normalizePhone(String(form.get("phone") ?? ""));
  if (!phone) return { error: "شماره‌ی موبایل درست نیست." };
  const input = staffForm.safeParse(Object.fromEntries(form));
  if (!input.success) return { error: "نام و نقش را کامل کنید." };
  if ((await setStaff(db(), actor, { phone, ...input.data })) === "self") return { error: SELF };
  revalidatePath("/admin/users");
  return { saved: `${input.data.name} ذخیره شد. با همین شماره وارد می‌شود.` };
}

export async function setActiveAction(form: FormData): Promise<void> {
  const actor = await requireArea("/admin/users");
  const id = z.uuid().parse(form.get("id"));
  await setActive(db(), actor, id, form.get("active") === "1");
  revalidatePath("/admin/users");
}
