import { fa, type LandRef } from "./land";
import type { Pro } from "./pro";

/** The shared order flow from Zamina's workflow documents. */
export type Status =
  | "insufficient" | "free" | "quote" | "quoted" | "cancelled" | "pay" | "assign" | "review" | "docs" | "work" | "senior" | "offices" | "report" | "done";
export type Role = "customer" | "admin" | "expert" | "senior";
/** `id` finds the stored file; samples have a name only. */
export type DocState = { have: "yes" | "zamina"; file?: string; id?: string };
export type Event = { at: number; text: string; sms?: boolean; internal?: boolean };
export type Case = {
  id: string; service: string; land: LandRef; phone: string; docs: Record<string, DocState>; note: string; status: Status; log: Event[];
  price?: number; parts?: string[]; expert?: string; ask?: string; opinion?: string; returned?: string; track?: string; payFailed?: boolean; sample?: boolean;
  /** The customer's name, once written in their profile. */ client?: string; /** The signed-in person ordered it. */ mine?: boolean; expertId?: string;
  /** Buyer or owner, as the customer said. */ role?: string; /** What the expert wrote in the pro report. */ pro?: Partial<Pro>;
};

export type Service = { id: string; group: string; name: string; sla: string; must: string[]; may: string[]; offices: string[]; free?: boolean; parts?: string[] };

const ID = "مدارک هویتی (تصویر کارت ملی)";
const DEED = "سند مالکیت یا مدرک جایگزین";
const AGENT = "وکالت‌نامه، اگر نماینده هستید";
const UTM = "کروکی یا نقشه‌ی UTM (KML، DWG یا PDF)";
const REG = "مشخصات ثبتی: پلاک، بخش و ناحیه";
const PHOTO = "عکس از ملک و محدوده";
const TAX = "گواهی عدم بدهی عوارض";
const PAST = "مکاتبات و شکایت‌های قبلی";
const SPLIT = "نقشه‌ی تفکیکی و صورت‌جلسه‌های قبلی";
const NEIGHBOUR = "مدارک ملک مجاور";
const FULL_ID = "مدارک هویتی (کارت ملی و تمام صفحات شناسنامه)";
const PLANS = "نقشه‌های مصوب و نقشه‌ی چون‌ساخت";
const BUILT = "پروانه‌ی ساختمانی و گواهی پایان کار";
const VERDICT = "رأی کمیسیون و ابلاغیه، اگر صادر شده";
const FINE = "رسید پرداخت جریمه، اگر رأی صادر شده";
const PARTS = ["درخواست وکیل دادگستری", "لایحه‌ی دفاعیه برای دیوان عدالت اداری", "تأمین دلیل توسط کارشناس رسمی"];
const OFFICIAL = "زمان تابع مراجع (هفته تا ماه)";

export const SERVICES: Service[] = [
  { id: "buy", group: "ارزیابی و کارشناسی", name: "ارزیابی پیش از خرید", sla: "۳ تا ۷ روز کاری", must: [DEED], may: [UTM, REG, PHOTO], offices: [], free: true },
  { id: "deed", group: "خدمات ثبتی و نقشه‌برداری", name: "صدور سند", sla: OFFICIAL, must: [ID, DEED, "مدارک انشعابات ملک"], may: [AGENT, REG, UTM, "پروانه و پایان کار", TAX, SPLIT], offices: ["اداره ثبت اسناد و املاک", "منابع طبیعی", "شهرداری", "بنیاد مسکن", "جهاد کشاورزی"] },
  { id: "split", group: "خدمات ثبتی و نقشه‌برداری", name: "تفکیک زمین", sla: "طرح ۳ تا ۵ روز، تأیید تابع مراجع", must: [ID, DEED], may: [AGENT, UTM, SPLIT], offices: ["شهرداری"] },
  { id: "survey", group: "خدمات ثبتی و نقشه‌برداری", name: "نقشه‌برداری و کروکی ثبتی", sla: "۵ تا ۱۰ روز کاری از برداشت", must: [ID, DEED], may: [AGENT, REG, SPLIT], offices: [] },
  { id: "permit", group: "مجوزها و ضوابط شهری", name: "پروانه‌ی ساختمانی", sla: OFFICIAL, must: [ID, DEED, "نقشه‌های مصوب", "گزارش فنی و ژئوتکنیک"], may: [AGENT, REG, UTM, "برگ ضوابط", TAX], offices: ["شهرداری", "نظام مهندسی", "بنیاد مسکن"] },
  { id: "use", group: "مجوزها و ضوابط شهری", name: "استعلام کاربری", sla: "۳ تا ۱۵ روز کاری", must: [ID, DEED, "نقشه‌ی UTM"], may: [AGENT, REG, TAX], offices: ["شهرداری", "دهیاری", "بنیاد مسکن"] },
  { id: "setback", group: "مجوزها و ضوابط شهری", name: "استعلام حرایم", sla: "۳ تا ۲۰ روز کاری", must: [ID, DEED, PHOTO], may: [AGENT, REG, UTM, TAX], offices: ["آب منطقه‌ای", "اداره برق", "اداره گاز", "راه و شهرسازی", "منابع طبیعی", "میراث فرهنگی"] },
  { id: "change", group: "مجوزها و ضوابط شهری", name: "تغییر کاربری اراضی", sla: OFFICIAL, must: [FULL_ID, DEED, PHOTO], may: [AGENT, REG, UTM, "برگ ضوابط یا پاسخ استعلام شهرداری", "استعلام‌های بخشی از اداره‌ها", "شرح پروژه یا طرح توجیهی", "پروانه و پایان کار یا عدم خلاف قبلی"], offices: ["شهرداری", "دهیاری", "بنیاد مسکن", "جهاد کشاورزی", "امور اراضی کشور", "حفاظت محیط زیست", "امور اقتصادی و دارایی"] },
  { id: "c100", group: "تخلفات و کمیسیون‌ها", name: "کمیسیون ماده ۱۰۰", sla: OFFICIAL, parts: PARTS, must: [FULL_ID, DEED, REG, UTM, TAX, "گزارش تخلف شهرداری", "اخطار توقف عملیات", "صورت‌جلسه یا گزارش مأمور شهرداری", "گزارش مهندس ناظر", BUILT, PLANS, PHOTO], may: [AGENT, VERDICT, FINE], offices: ["کمیسیون ماده ۱۰۰"] },
  { id: "c99", group: "تخلفات و کمیسیون‌ها", name: "کمیسیون ماده ۹۹", sla: OFFICIAL, parts: PARTS, must: [FULL_ID, DEED, REG, UTM, "گزارش تخلف", "اخطار توقف عملیات", "صورت‌جلسه یا گزارش مأمور دهیاری، بخشداری یا فرمانداری", "گزارش مهندس ناظر", BUILT, PLANS, PHOTO, "استعلام‌های اداره‌های مرتبط"], may: [AGENT, VERDICT, FINE], offices: ["کمیسیون ماده ۹۹"] },
  { id: "shade", group: "ساختمان و املاک مجاور", name: "اشرافیت و سایه‌اندازی", sla: "۵ تا ۱۰ روز کاری", must: [ID, DEED, PHOTO, PAST], may: [AGENT, UTM, NEIGHBOUR], offices: ["شهرداری", "نظام مهندسی", "دادگستری"] },
  { id: "nuisance", group: "ساختمان و املاک مجاور", name: "مزاحمت ساخت‌وساز مجاور", sla: "۵ تا ۱۰ روز کاری", must: [ID, DEED, PHOTO], may: [AGENT, PAST, NEIGHBOUR], offices: ["شهرداری"] },
  { id: "damage", group: "ساختمان و املاک مجاور", name: "آسیب واردشده به ملک", sla: "۵ تا ۱۰ روز کاری", must: [ID, DEED, PHOTO, "شناسنامه‌ی فنی بنا"], may: [AGENT, UTM, PAST, NEIGHBOUR], offices: ["شهرداری", "نظام مهندسی", "دادگستری"] },
  { id: "invest", group: "سرمایه‌گذاری", name: "تحلیل سرمایه‌گذاری زمین", sla: "پس از بررسی اعلام می‌شود", must: [ID, "اطلاعات مالی: بودجه و سقف ریسک", PHOTO], may: [AGENT, DEED, REG, UTM, "برگ ضوابط"], offices: [] },
  { id: "advice", group: "مشاوره‌ی تخصصی", name: "مشاوره‌ی شهرسازی، حقوقی یا فنی", sla: "پس از بررسی اعلام می‌شود", must: [], may: [DEED, UTM, PAST], offices: [] },
];
export const serviceOf = (id: string) => SERVICES.find((s) => s.id === id) ?? SERVICES[0];

/** The files people may send, as src/lib/uploads.ts accepts them. */
export const ACCEPT = ".pdf,.jpg,.jpeg,.png,.webp,.heic,.dwg,.dxf,.kml,.kmz,.zip,.doc,.docx,.xlsx";

/** The service that answers a warning of the first check officially. */
export const INQUIRY: Record<string, string> = { limit: "use", plan: "use", stream: "setback", power: "setback", road: "setback" };

export const STATUS: Record<Status, { label: string; turn: Role | null; hint: string }> = {
  insufficient: { label: "داده ناکافی", turn: "customer", hint: "زمین با لایه‌های نقشه تطبیق نداشت. زمین را دوباره مشخص کنید." },
  free: { label: "گزارش رایگان آماده است", turn: "customer", hint: "گزارش رایگان در پنل می‌ماند. برای گزارش کارشناسی ادامه دهید." },
  quote: { label: "در انتظار اعلام قیمت", turn: "admin", hint: "زمینا قیمت را اعلام می‌کند و به شما پیامک می‌دهد." },
  quoted: { label: "قیمت اعلام شد", turn: "customer", hint: "قیمت را ببینید و تأیید یا انصراف را بزنید." },
  cancelled: { label: "انصراف", turn: null, hint: "کارشناس زمینا برای پرسیدن دلیل انصراف تماس می‌گیرد." },
  pay: { label: "در انتظار پرداخت", turn: "customer", hint: "با پرداخت، پرونده تشکیل می‌شود." },
  assign: { label: "پرونده تشکیل شد", turn: "admin", hint: "زمینا کارشناس پرونده را تعیین می‌کند." },
  review: { label: "بررسی مدارک", turn: "expert", hint: "کارشناس کامل بودن مدارک را بررسی می‌کند." },
  docs: { label: "نیاز به مدرک تکمیلی", turn: "customer", hint: "تا رسیدن مدرک، مهلت پرونده متوقف است." },
  work: { label: "در حال کارشناسی", turn: "expert", hint: "کارشناس نظر خود را می‌نویسد." },
  senior: { label: "بررسی کارشناس ارشد", turn: "senior", hint: "کارشناس ارشد گزارش را تأیید یا برای اصلاح برمی‌گرداند." },
  offices: { label: "مراحل اداری", turn: "expert", hint: "پاسخ اداره‌های مرتبط پیگیری می‌شود." },
  report: { label: "آماده‌ی صدور گزارش", turn: "admin", hint: "گزارش نهایی شماره و کد رهگیری می‌گیرد." },
  done: { label: "گزارش تحویل شد", turn: null, hint: "گزارش با کد رهگیری قابل اعتبارسنجی است." },
};
export const ROLE: Record<Role, string> = { customer: "مشتری", admin: "ادمین", expert: "کارشناس", senior: "کارشناس ارشد" };

export type Action =
  | { type: "relocate"; land: LandRef; enough: boolean } | { type: "order" } | { type: "quote"; price: number } | { type: "accept" } | { type: "cancel" }
  | { type: "pay"; ok: boolean } | { type: "assign"; expert: string; expertId?: string } | { type: "askDocs"; ask: string } | { type: "docsOk" } | { type: "sendDocs"; file: string; id?: string }
  | { type: "submit"; opinion: string } | { type: "return"; reason: string } | { type: "approve"; final?: string } | { type: "officesDone" } | { type: "deliver"; track: string };

const FROM: Record<Action["type"], Status> = {
  relocate: "insufficient", order: "free", quote: "quote", accept: "quoted", cancel: "quoted", pay: "pay", assign: "assign", askDocs: "review",
  docsOk: "review", sendDocs: "docs", submit: "work", return: "senior", approve: "senior", officesDone: "offices", deliver: "report",
};

const PAID = "پرداخت موفق؛ پرونده و فاکتور صادر شد";
/** When the case was paid, or undefined. The invoice is read from this. */
export const paidAt = (c: Case) => c.log.find((e) => e.text === PAID)?.at;
/** Which report a case has: the free screening one, the final one, or none yet. */
export const reportOf = (c: Case): "final" | "free" | null => (c.status === "done" ? "final" : serviceOf(c.service).free && c.status !== "insufficient" ? "free" : null);

/** Status right after the automatic screening. Only the pre-purchase service has a free report. */
export const screened = (service: string, enough: boolean): Status => (!enough ? "insufficient" : serviceOf(service).free ? "free" : "quote");

export function step(c: Case, a: Action, at = Date.now()): Case {
  if (FROM[a.type] !== c.status) return c;
  const go = (status: Status, text: string, sms = false, more: Partial<Case> = {}, internal = false): Case => ({ ...c, ...more, status, log: [...c.log, { at, text, sms, internal }] });
  switch (a.type) {
    case "relocate": return go(screened(c.service, a.enough), a.enough ? "زمین اصلاح و غربالگری شد" : "غربالگری دوباره: داده ناکافی", false, { land: a.land });
    case "order": return go("quote", "گزارش کارشناسی درخواست شد");
    case "quote": return go("quoted", "قیمت اعلام شد", true, { price: a.price });
    case "accept": return go("pay", "قیمت تأیید شد");
    case "cancel": return go("cancelled", "مشتری انصراف داد؛ تماس زمینا برای پرسش دلیل");
    case "pay": return a.ok ? go("assign", PAID, true, { payFailed: false }) : go("pay", "پرداخت ناموفق بود", false, { payFailed: true });
    case "assign": return go("review", `پرونده به ${a.expert} ارجاع شد`, true, { expert: a.expert, expertId: a.expertId });
    case "askDocs": return go("docs", `مدرک تکمیلی خواسته شد: ${a.ask}`, true, { ask: a.ask });
    case "docsOk": return go("work", "مدارک کافی است؛ کارشناسی شروع شد");
    case "sendDocs": {
      // A second paper under the same name stands beside the first, not over it.
      let name = c.ask || "مدرک تکمیلی";
      for (let n = 2; c.docs[name]?.have === "yes"; n++) name = `${c.ask} (${fa(n)})`;
      return go("review", `مدرک رسید: ${a.file}`, false, { ask: undefined, docs: { ...c.docs, [name]: { have: "yes", file: a.file, id: a.id } } });
    }
    case "submit": return go("senior", "گزارش برای کارشناس ارشد فرستاده شد", false, { opinion: a.opinion, returned: undefined });
    case "return": return go("work", `برگشت برای اصلاح: ${a.reason}`, false, { returned: a.reason }, true);
    case "approve": return serviceOf(c.service).offices.length ? go("offices", "کارشناس ارشد تأیید کرد؛ مراحل اداری شروع شد") : go("report", "کارشناس ارشد تأیید کرد");
    case "officesDone": return go("report", "پاسخ اداره‌ها ثبت شد");
    case "deliver": return go("done", "گزارش نهایی تحویل شد", true, { track: a.track });
  }
}
