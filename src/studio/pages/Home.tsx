import { useMemo } from "react";
import { Building2, ChartNoAxesCombined, ChevronLeft, FileSearch, Gavel, Map as MapIcon, MessagesSquare, PenTool, Ruler, Stamp } from "lucide-react";
import { landTitle, num, resolveLand, type Hit, type Village } from "@/studio/land";
import { SERVICES } from "@/studio/flow";
import { setDraft } from "@/studio/store";
import { Checks, Facts, PlanBars, Plot, SearchBox, useAnalysis } from "@/studio/components/land";
import { cn } from "@/studio/lib/utils";
import { Logo } from "@/studio/components/nav";
import { Fabric, LayerStack, STEP_ART } from "@/studio/components/art";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/studio/components/ui/accordion";
import { Badge } from "@/studio/components/ui/badge";
import { Button } from "@/studio/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/studio/components/ui/tabs";

const STEPS = [
  ["زمین را پیدا کنید", "با شماره‌ی قطعه، نام خیابان، مختصات یا رسم محدوده."],
  ["بررسی رایگان", "محدوده، کاربری طرح، مسیل، خط برق و گذر، همان لحظه."],
  ["خدمت و مدارک", "هر مدرکی را ندارید، تهیه‌اش را به زمینا بسپارید."],
  ["تأیید قیمت", "اول قیمت را می‌بینید، بعد پرداخت می‌کنید."],
  ["تحویل گزارش", "با تأیید کارشناس ارشد و کد رهگیری."],
] as const;
/** One icon per service group, in the order of SERVICES. */
const ICONS = [FileSearch, Ruler, Stamp, Gavel, Building2, ChartNoAxesCombined, MessagesSquare];
const FAQ = [
  ["بررسی رایگان با گزارش کارشناسی چه فرقی دارد؟", "بررسی رایگان خودکار است و فقط از لایه‌های نقشه می‌آید. گزارش کارشناسی را یک کارشناس می‌نویسد، کارشناس ارشد تأیید می‌کند و کد رهگیری دارد."],
  ["اگر سند یا نقشه نداشته باشم؟", "در مرحله‌ی مدارک گزینه‌ی «زمینا تهیه کند» را بزنید. هزینه‌اش در اعلام قیمت می‌آید."],
  ["قیمت چطور مشخص می‌شود؟", "بعد از دیدن زمین و خدمت، زمینا قیمت را اعلام می‌کند. تا تأیید نکنید پرداختی در کار نیست."],
  ["گزارش جای استعلام رسمی را می‌گیرد؟", "نه. هر جا پاسخ اداره لازم باشد، در مراحل اداری پیگیری و در گزارش ثبت می‌شود."],
];
const wrap = "mx-auto w-full max-w-6xl px-4 md:px-6 2xl:max-w-[88rem]";
const FOOT: [string, [string, string][]][] = [
  ["زمین", [["نقشه", "map"], ["رسم محدوده", "map-draw"], ["ثبت زمین", "order"]]],
  ["حساب", [["زمینای من", "account"], ["پرونده‌ها", "cases"], ["گزارش‌ها", "account-reports"]]],
  ["گزارش", [["استعلام گزارش", "verify"]]],
];

/** A section on the column lines, opened by an orange square and its title. */
const Part = ({ title, text, className, children }: { title: string; text?: React.ReactNode; className?: string; children: React.ReactNode }) => (
  <section className={cn("bg-background", className)}><div className={wrap}><div className="guides grid gap-8 py-12 md:py-20">
    <div className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2"><span aria-hidden className="mt-3 size-3 bg-brand md:mt-4" /><h2 className="text-[1.75rem] leading-9 font-bold md:text-[2.075rem] md:leading-11">{title}</h2>{text && <p className="col-start-2 max-w-2xl leading-7 font-medium text-muted-foreground">{text}</p>}</div>
    {children}
  </div></div></section>
);

export function Home({ v }: { v: Village }) {
  const land = useMemo(() => resolveLand(v, { code: "000116" }) ?? resolveLand(v, { code: v.parcels[0].code })!, [v]);
  const a = useAnalysis(v, land)!;
  const go = (h: Hit) => { location.hash = h.code ? `p-${h.code}` : `map-${Math.round(h.x)}x${Math.round(h.y)}`; };
  const order = (service: string) => { setDraft({ service, stage: 1 }); location.hash = "order"; };
  const groups = [...new Set(SERVICES.map((s) => s.group))];

  return (
    <div className="site">
      <section className="band relative overflow-hidden">
        <Fabric v={v} className="absolute inset-0 size-full text-white/10" />
        <div className={`${wrap} relative grid items-center gap-8 py-10 md:py-16 lg:grid-cols-2 lg:gap-12 lg:py-20`}>
          <div className="grid gap-6">
            <h1 className="text-[2.075rem] leading-12 font-bold text-balance md:text-[2.875rem] md:leading-16">پیش از معامله، زمین را بررسی کنید</h1>
            <p className="max-w-lg text-lg leading-8 font-medium text-muted-foreground md:text-[1.3rem] md:leading-9">زمین را روی نقشه پیدا کنید، بررسی اولیه را رایگان ببینید و اگر لازم بود گزارش کارشناسی سفارش دهید.</p>
            <div className="on-light z-10 max-w-lg"><SearchBox v={v} id="home-search" onPick={go} hint="شماره‌ی قطعه، خیابان یا مختصات" /></div>
            <div className="flex flex-wrap gap-2">
              <Button asChild variant="outline"><a href="#map"><MapIcon />انتخاب از روی نقشه</a></Button>
              <Button asChild variant="ghost"><a href="#map-draw"><PenTool />رسم محدوده</a></Button>
            </div>
          </div>
          <LayerStack v={v} land={land} />
        </div>
      </section>

      <Part title="بررسی رایگان یک زمین واقعی" text={`${landTitle(land)}، ${num(land.area)} متر مربع، ${v.name}`}>
        <div className="grid border bg-card md:grid-cols-[1.6fr_1fr]">
          <Plot v={v} land={land} wide={1.5} pad={40} className="h-full max-md:aspect-[1.4]!" />
          <div className="flex flex-col p-5 max-md:border-t md:border-s">
            <Tabs defaultValue="checks" className="grow">
              <TabsList className="w-full"><TabsTrigger value="checks">بررسی</TabsTrigger><TabsTrigger value="plan">طرح هادی</TabsTrigger><TabsTrigger value="facts">مشخصات</TabsTrigger></TabsList>
              <TabsContent value="checks" className="pt-3"><Checks a={a} /></TabsContent>
              <TabsContent value="plan" className="pt-3"><PlanBars a={a} /></TabsContent>
              <TabsContent value="facts" className="pt-3"><Facts l={land} /></TabsContent>
            </Tabs>
            <Button asChild className="mt-5 justify-between"><a href={`#p-${land.code}`}>باز کردن روی نقشه<ChevronLeft /></a></Button>
          </div>
        </div>
      </Part>

      <Part title="از پیدا کردن زمین تا گزارش" className="border-t">
        <ol className="grid gap-px border bg-border sm:grid-cols-2 lg:grid-cols-5">
          {STEPS.map(([t, d], i) => (
            <li key={t} className="flex items-center gap-4 bg-card p-5 max-lg:last:odd:col-span-full lg:flex-col lg:items-start"><span className="shrink-0 lg:-ms-2">{STEP_ART[i]}</span><div className="grid gap-1"><h3 className="flex items-baseline gap-2 text-lg font-bold"><span className="text-muted-foreground">{num(i + 1)}</span>{t}</h3><p className="text-sm leading-6 font-medium text-muted-foreground">{d}</p></div></li>
          ))}
        </ol>
      </Part>

      <Part title="خدمات" text={`${num(SERVICES.length)} خدمت در ${num(groups.length)} دسته. برای شروع یکی را انتخاب کنید.`} className="border-t">
        <div className="grid gap-px border bg-border md:grid-cols-2 lg:grid-cols-3">
          {groups.map((g, i) => { const Icon = ICONS[i]; return (
            <section key={g} className="grid content-start gap-4 bg-card p-5">
              <h3 className="flex items-center gap-3 text-lg font-bold"><span className="grid size-10 shrink-0 place-items-center bg-tile"><Icon className="size-5" /></span>{g}</h3>
              <ul className="-mx-3 grid">
                {SERVICES.filter((s) => s.group === g).map((s) => (
                  <li key={s.id}><Button variant="ghost" className="h-auto w-full justify-between gap-3 px-3 py-2.5 whitespace-normal" onClick={() => order(s.id)}>
                    <span className="grid gap-0.5 text-start"><span>{s.name}</span><span className="text-xs font-normal text-muted-foreground">{s.sla}</span></span>
                    <span className="flex items-center gap-2">{s.free && <Badge variant="outline">بررسی رایگان</Badge>}<ChevronLeft className="text-muted-foreground" /></span>
                  </Button></li>
                ))}
              </ul>
            </section>
          ); })}
          <div className="band flex flex-col items-start justify-between gap-6 p-5 lg:col-span-2"><div className="grid gap-1"><h3 className="text-xl font-bold">نمی‌دانید کدام خدمت؟</h3><p className="max-w-md text-sm leading-7 font-medium text-muted-foreground">اول زمین را روی نقشه باز کنید. کنار هر هشدار، خدمتی که جوابش را می‌دهد نوشته شده است.</p></div><Button asChild variant="cta"><a href="#map">باز کردن نقشه<ChevronLeft /></a></Button></div>
        </div>
      </Part>

      <Part title="پرسش‌های پرتکرار" className="border-t">
        <Accordion type="single" collapsible defaultValue="0" className="border bg-card px-5">{FAQ.map(([q, t], i) => <AccordionItem key={q} value={String(i)}><AccordionTrigger className="text-base font-bold">{q}</AccordionTrigger><AccordionContent className="max-w-3xl leading-7 font-medium text-muted-foreground">{t}</AccordionContent></AccordionItem>)}</Accordion>
      </Part>

      <footer className="bg-[light-dark(#e6e1d7,#0d1b25)]">
        <div className={`${wrap} grid gap-8 py-12 sm:grid-cols-[1.5fr_repeat(3,1fr)]`}>
          <div className="grid content-start gap-3"><Logo /><p className="max-w-64 text-sm leading-7">زمینا، ارزیابی و کارشناسی زمین. {v.sample ? "داده‌ی زمین‌های این نسخه ساختگی است." : `نقشه‌ی این نسخه فقط ${v.name} را دارد.`}</p></div>
          {FOOT.map(([t, links]) => <nav key={t} aria-label={t} className="grid content-start gap-1"><h2 className="mb-1 font-bold">{t}</h2>{links.map(([l, h]) => <a key={h} href={`#${h}`} className="flex w-fit items-center py-1 text-sm underline-offset-4 hover:underline pointer-coarse:min-h-11">{l}</a>)}</nav>)}
        </div>
      </footer>
    </div>
  );
}
