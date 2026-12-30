import type { Case } from "./flow";
import { samplePro } from "./pro";

const day = 86_400_000;
type Sample = Pick<Case, "land" | "status" | "log" | "docs"> & Partial<Pick<Case, "track" | "opinion" | "pro">> & { price: number; expert: boolean };
/** Three invented cases for the test customer, oldest first. */
export function samples(now: number): Sample[] {
  const sms = /^(قیمت اعلام|پرداخت موفق|پرونده به|گزارش نهایی)/;
  const log = (...t: string[]) => t.map((text, i) => ({ at: now - (t.length - i) * day, text, sms: sms.test(text) }));
  const price = 4_500_000;
  return [
    { land: { code: "000100" }, status: "done", price, expert: true, docs: {}, track: "ZM-1405-NEMOONE", opinion: samplePro.summary, pro: samplePro, log: log("درخواست ثبت شد", "پرداخت موفق؛ پرونده و فاکتور صادر شد", "گزارش برای کارشناس ارشد فرستاده شد", "کارشناس ارشد تأیید کرد", "گزارش نهایی تحویل شد") },
    { land: { code: "000120" }, status: "work", price, expert: true, docs: { "سند مالکیت یا مدرک جایگزین": { have: "yes", file: "sanad.pdf" }, "مشخصات ثبتی: پلاک، بخش و ناحیه": { have: "zamina" } }, log: log("درخواست ثبت شد", "قیمت اعلام شد", "پرداخت موفق؛ پرونده و فاکتور صادر شد", "پرونده به کارشناس آزمایشی ارجاع شد", "مدارک کافی است؛ کارشناسی شروع شد") },
    { land: { code: "000116" }, status: "quoted", price, expert: false, docs: {}, log: log("درخواست ثبت شد", "گزارش کارشناسی درخواست شد", "قیمت اعلام شد") },
  ];
}
