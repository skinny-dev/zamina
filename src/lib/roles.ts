export const ROLES = ["CUSTOMER", "EXPERT", "SENIOR_EXPERT", "SUPPORT", "ADMIN"] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABEL: Record<Role, string> = {
  CUSTOMER: "مشتری",
  EXPERT: "کارشناس",
  SENIOR_EXPERT: "کارشناس ارشد",
  SUPPORT: "پشتیبانی",
  ADMIN: "مدیر",
};

export const AREAS = {
  "/account": ["CUSTOMER", "EXPERT", "SENIOR_EXPERT", "SUPPORT", "ADMIN"],
  "/expert": ["EXPERT", "SENIOR_EXPERT", "ADMIN"],
  "/admin": ["SUPPORT", "ADMIN"],
  "/admin/users": ["ADMIN"],
} as const satisfies Record<string, readonly Role[]>;
export type Area = keyof typeof AREAS;

export const canOpen = (role: Role, area: Area) => (AREAS[area] as readonly Role[]).includes(role);

export const homeOf = (role: Role): Area =>
  role === "ADMIN" || role === "SUPPORT" ? "/admin" : role === "CUSTOMER" ? "/account" : "/expert";
