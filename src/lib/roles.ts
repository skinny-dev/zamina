export const ROLES = ["CUSTOMER", "EXPERT", "SENIOR_EXPERT", "SUPPORT", "ADMIN"] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABEL: Record<Role, string> = {
  CUSTOMER: "مشتری",
  EXPERT: "کارشناس",
  SENIOR_EXPERT: "کارشناس ارشد",
  SUPPORT: "پشتیبانی",
  ADMIN: "مدیر",
};

/** Zamina's own team: these see the desk. */
export const isStaff = (role: Role) => role !== "CUSTOMER";
