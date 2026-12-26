import type { Role } from "@/lib/roles";

/** Accounts that `pnpm local` makes on a developer's own machine. No operator uses the 0970 prefix. */
export const TESTERS: { phone: string; name: string; role: Role }[] = [
  { phone: "09700000000", name: "مشتری آزمایشی", role: "CUSTOMER" },
  { phone: "09700000001", name: "مدیر آزمایشی", role: "ADMIN" },
  { phone: "09700000002", name: "کارشناس آزمایشی", role: "EXPERT" },
  { phone: "09700000003", name: "کارشناس ارشد آزمایشی", role: "SENIOR_EXPERT" },
];
