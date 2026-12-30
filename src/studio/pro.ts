import { analyse, fa, num, type Land, type Village } from "./land";
import type { Case } from "./flow";

/** The pro report, section by section as in Zamina's own form («گزارش پرو زمینا»). */
export type Verdict = "clear" | "if" | "risky";
export const VERDICT: Record<Verdict, string> = { clear: "مانعی دیده نشد", if: "با شرط قابل خرید", risky: "پرریسک" };
export const KINDS = ["زمین", "باغ", "شالیزار", "ساختمان"];
export const BASIS = ["معاملات مشابه", "نظر کارشناس", "استعلام محلی"];
export const LEVELS = ["کم", "متوسط", "زیاد"];
export const CLIENTS = ["خریدار", "صاحب ملک"];

export type Finding = { r: string; src: string };
export type Risk = { risk: string; level: string; fix: string; cost: string };
export type Gap = { why: string; how: string };
export type Pro = {
  visit: string; verdict: Verdict | ""; summary: string; points: string[]; before: string;
  address: string; kind: string; plate: string; deedArea: string; surveyArea: string; hold: string;
  rows: Record<string, Finding>; means: Record<string, string>;
  from: string; to: string; ask: string; basis: string[]; up: string; down: string;
  risks: Risk[]; advice: string; gaps: Record<string, Gap>; tech: string; legal: string; final: string;
};

/** The four checklists. Every line gets a result and the source it came from. */
export const LISTS: { id: string; n: number; title: string; rows: [id: string, name: string][] }[] = [
  { id: "deed", n: 3, title: "وضعیت ثبتی", rows: [["deedType", "نوع سند (تک‌برگ، دفترچه‌ای، مشاع، قولنامه‌ای)"], ["seller", "تطبیق فروشنده با مالک"], ["lien", "رهن، بازداشت یا دعوای ثبت‌شده"], ["bounds", "تطبیق حدود سند با زمین"], ["single", "امکان صدور سند تک‌برگ"]] },
  { id: "use", n: 4, title: "کاربری و حرایم", rows: [["useNow", "کاربری فعلی"], ["limit", "موقعیت نسبت به بافت و محدوده‌ی شهر یا روستا"], ["forest", "اراضی ملی و جنگلی"], ["farm", "اراضی زراعی و باغ"], ["sea", "حریم دریا"], ["river", "حریم رودخانه و نهر"], ["road", "حریم راه"], ["power", "حریم برق و گاز"], ["public", "طرح‌های عمومی و مسیر تعریض"]] },
  { id: "build", n: 5, title: "امکان ساخت", rows: [["permit", "امکان دریافت پروانه و مرجع صدور"], ["density", "سطح اشغال، تراکم و تعداد طبقات مجاز"], ["setback", "عقب‌نشینی و مساحت باقی‌مانده"], ["access", "راه دسترسی قانونی"], ["utility", "آب، برق، گاز و تلفن"], ["soil", "وضعیت خاک، شیب و آب‌گرفتگی"], ["shade", "اشراف و سایه‌اندازی"]] },
  { id: "dispute", n: 6, title: "تخلف و اختلاف", rows: [["c100", "سابقه در کمیسیون ماده ۱۰۰"], ["c99", "سابقه در کمیسیون ماده ۹۹"], ["illegal", "بنای بدون پروانه یا مغایر با آن"], ["border", "اختلاف مرزی یا مشکل با همسایه"], ["debt", "بدهی و عوارض پرداخت‌نشده"]] },
];
const ROWS = LISTS.flatMap((l) => l.rows);
export const emptyRisk: Risk = { risk: "", level: "", fix: "", cost: "" };

/** What the map already knows. The expert checks it and fills in the rest. */
function fromMap(v: Village, l: Land): Pro {
  const a = analyse(v, l);
  const src = "لایه‌های طرح هادی روستا";
  const top = a.plan[0];
  const where = l.ll[0] ? `، ${fa(l.ll[0].toFixed(5))} و ${fa(l.ll[1].toFixed(5))}` : "";
  const rows: Record<string, Finding> = !l.known ? {} : {
    useNow: { r: `${l.lu || "نامشخص"} در وضع موجود${top ? `؛ ${num(top.share * 100)}٪ ${top.u} در طرح` : ""}`, src },
    limit: { r: a.inside ? "داخل محدوده‌ی پیشنهادی روستا" : "بیرون از محدوده‌ی پیشنهادی روستا", src },
    river: { r: l.lu === "مسیل" ? "خود زمین مسیل ثبت شده است" : `${num(a.stream)} متر تا نزدیک‌ترین مسیل در نقشه`, src },
    power: { r: `${num(a.power)} متر تا خط برق در نقشه؛ گاز بررسی نشده`, src },
  };
  if (/باغ|زراع/.test(l.lu)) rows.farm = { r: `در نقشه «${l.lu}» ثبت شده است`, src };
  if (l.rw) rows.access = { r: `گذر ${num(l.rw, 1)} متری${l.rc ? `، ${l.rc}` : ""}`, src };
  return {
    visit: "", verdict: "", summary: "", points: ["", "", ""], before: "",
    address: [l.known ? v.name : "", l.nb, l.road === "فاقد نام" ? "" : l.road].filter(Boolean).join("، ") + where, kind: /باغ/.test(l.lu) ? "باغ" : "زمین", plate: "", deedArea: "", surveyArea: "", hold: "",
    rows, means: {}, from: "", to: "", ask: "", basis: [], up: "", down: "", risks: [emptyRisk], advice: "", gaps: {}, tech: "", legal: "", final: "",
  };
}
/** The map's answers with the expert's own on top. Only what the expert wrote is stored. */
export function proOf(c: Case, v: Village, l: Land): Pro {
  const map = fromMap(v, l);
  return { ...map, ...c.pro, rows: { ...map.rows, ...c.pro?.rows } };
}
/** Lines nobody could answer. They go to section 9 by themselves, so nothing is left out in silence. */
export const openRows = (p: Pro) => ROWS.filter(([id]) => !p.rows[id]?.r.trim());
export const isPro = (c: Case) => c.service === "buy" && (!!c.pro || c.status !== "done");

/** What must be written before the report can go to the senior expert. */
export const missing = (p: Pro) => ([
  ["نتیجه‌ی کلی", p.verdict], ["نظر در دو جمله", p.summary.trim()], ["دست‌کم یک نکته", p.points.some((x) => x.trim())], ["پیش از امضا", p.before.trim()], ["تاریخ بازدید", p.visit.trim()],
  ["پیشنهاد زمینا", p.advice.trim()], ["کارشناس فنی", p.tech.trim()], ["کارشناس حقوقی", p.legal.trim()],
] as [string, unknown][]).filter(([, x]) => !x).map(([n]) => n);

/** An invented report for the sample case, so the whole form can be seen filled in. */
export const samplePro: Partial<Pro> = {
  visit: "۲۸ آذر ۱۴۰۵", verdict: "if",
  summary: "این باغ برای خرید مناسب است، به شرط آن‌که کاربری و حریم خط برق پیش از معامله رسمی استعلام شود. برای ساخت، تنها به بخش داخل پهنه‌ی مسکونی تکیه کنید.",
  points: ["سند مشاع است و سهم فروشنده باید در دفترخانه تأیید شود.", "کاربری فعلی باغ است و ساخت به مجوز تغییر کاربری نیاز دارد.", "مساحت برداشت‌شده کمی کمتر از سند است."],
  before: "استعلام ثبتی به‌روز بگیرید و حدود چهارگانه را با همسایه‌ها صورت‌جلسه کنید.",
  plate: "نمونه: ۱۲ فرعی از ۳۴ اصلی", deedArea: "۷۲۰۰", surveyArea: "۷۱۷۱", hold: "در تصرف فروشنده، بدون مستأجر",
  rows: {
    deedType: { r: "دفترچه‌ای، مشاع", src: "تصویر سند، ۲۶ آذر" }, seller: { r: "نام فروشنده با سند یکی است", src: "سند و کارت ملی، ۲۶ آذر" }, lien: { r: "موردی اعلام نشد", src: "استعلام ثبت، ۲۹ آذر" },
    bounds: { r: "ضلع شمالی حدود یک متر اختلاف دارد", src: "برداشت زمین، ۲۸ آذر" }, single: { r: "پس از تفکیک سهم ممکن است", src: "نظر کارشناس حقوقی" },
    forest: { r: "خارج از اراضی ملی", src: "استعلام منابع طبیعی، ۳۰ آذر" }, sea: { r: "مشمول نیست", src: "نقشه‌ی موقعیت" }, road: { r: "از لبه‌ی گذر عقب‌نشینی لازم است", src: "دهیاری، ۲۹ آذر" },
    permit: { r: "با تغییر کاربری ممکن است؛ مرجع: بنیاد مسکن", src: "دهیاری، ۲۹ آذر" }, density: { r: "پس از تغییر کاربری تعیین می‌شود", src: "بنیاد مسکن، ۳۰ آذر" },
    utility: { r: "برق و آب در گذر هست؛ گاز ندارد", src: "بازدید، ۲۸ آذر" }, soil: { r: "شیب کم؛ آب‌گرفتگی در گوشه‌ی جنوبی", src: "بازدید، ۲۸ آذر" }, shade: { r: "ساختمان مشرف ندارد", src: "بازدید، ۲۸ آذر" },
    c99: { r: "سابقه‌ای دیده نشد", src: "بخشداری، ۳۰ آذر" }, c100: { r: "مشمول نیست؛ بیرون از شهر", src: "نقشه‌ی موقعیت" }, illegal: { r: "بنایی در زمین نیست", src: "بازدید، ۲۸ آذر" }, border: { r: "همسایه‌ی شمالی به حد زمین اعتراض دارد", src: "گفت‌وگو در محل، ۲۸ آذر" },
  },
  means: {
    deed: "سند رسمی است، ولی چون مشاع است فقط سهم فروشنده را می‌خرید، نه تکه‌ی مشخصی از زمین را.", use: "نگه‌داشتن باغ مانعی ندارد. برای ساخت، اول باید کاربری عوض شود.",
    build: "ساخت ممکن است، ولی فوری نیست. زمان و هزینه‌ی تغییر کاربری را در قیمت حساب کنید.", dispute: "پرونده‌ی تخلفی نیست. تنها اختلاف، حد شمالی است و با صورت‌جلسه حل می‌شود.",
  },
  from: "7000000000", to: "9000000000", ask: "9500000000", basis: ["معاملات مشابه", "استعلام محلی"], up: "گذر آسفالته و نزدیکی به بافت", down: "مشاع بودن سند و کاربری باغ",
  risks: [{ risk: "اختلاف حد شمالی", level: "متوسط", fix: "صورت‌جلسه‌ی حدود با همسایه", cost: "۲ هفته، هزینه‌ی نقشه‌بردار" }, { risk: "رد تغییر کاربری", level: "زیاد", fix: "استعلام کاربری پیش از امضا", cost: "۳ تا ۱۵ روز کاری" }, { risk: "آب‌گرفتگی گوشه‌ی جنوبی", level: "کم", fix: "زهکشی", cost: "پس از بازدید فصل بارش" }],
  advice: "قرارداد را مشروط به پاسخ استعلام کاربری ببندید و بخشی از مبلغ را تا امضای صورت‌جلسه‌ی حدود نگه دارید.",
  gaps: { setback: { why: "پس از تغییر کاربری روشن می‌شود", how: "استعلام از بنیاد مسکن" }, public: { why: "پاسخ دهیاری هنوز نرسیده", how: "پیگیری نامه تا یک هفته" }, debt: { why: "مفاصاحساب ارائه نشد", how: "دریافت از فروشنده پیش از امضا" } },
  tech: "کارشناس نمونه، نقشه‌برداری", legal: "کارشناس نمونه، حقوق ثبتی", final: "کارشناس ارشد نمونه",
};
