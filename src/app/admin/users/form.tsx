"use client";

import { useActionState } from "react";
import { ROLE_LABEL, ROLES } from "@/lib/roles";
import { saveStaffAction } from "./actions";

export function StaffForm() {
  const [state, action, pending] = useActionState(saveStaffAction, {});
  return (
    <form action={action} className="rounded-2xl bg-sand-soft p-6">
      <h2 className="text-xl font-bold">افزودن همکار یا تغییر نقش</h2>
      <label className="mt-4 block font-bold">
        نام و نام خانوادگی
        <input name="name" required minLength={2} maxLength={80} className="field mt-1 font-normal" />
      </label>
      <label className="mt-4 block font-bold">
        موبایل
        <input name="phone" type="tel" dir="ltr" required className="field mt-1 font-normal" />
      </label>
      <label className="mt-4 block font-bold">
        نقش
        <select name="role" defaultValue="EXPERT" className="field mt-1 font-normal">
          {ROLES.map((role) => (
            <option key={role} value={role}>
              {ROLE_LABEL[role]}
            </option>
          ))}
        </select>
      </label>
      {state.error && (
        <p role="alert" className="mt-3 font-bold text-danger">
          {state.error}
        </p>
      )}
      {state.saved && (
        <p role="status" className="mt-3 font-bold">
          {state.saved}
        </p>
      )}
      <button disabled={pending} className="btn btn-main mt-5 w-full">
        ذخیره
      </button>
    </form>
  );
}
