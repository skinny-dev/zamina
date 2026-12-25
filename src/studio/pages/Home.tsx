import { useMemo } from "react";
import { ArrowLeft, Building2, ChartNoAxesCombined, FileSearch, Gavel, Map as MapIcon, MessagesSquare, PenTool, Ruler, Stamp } from "lucide-react";
import { landTitle, num, resolveLand, type Hit, type Village } from "@/studio/land";
import { SERVICES } from "@/studio/flow";
import { setDraft } from "@/studio/store";
import { Checks, Facts, PlanBars, Plot, SearchBox, useAnalysis } from "@/studio/components/land";
import { Fabric, LayerStack, STEP_ART } from "@/studio/components/art";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/studio/components/ui/accordion";
import { Badge } from "@/studio/components/ui/badge";
import { Button } from "@/studio/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/studio/components/ui/card";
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
const wrap = "mx-auto w-full max-w-6xl px-4 md:px-6";

export function Home({ v }: { v: Village }) {
  const land = useMemo(() => resolveLand(v, { code: "000116" }) ?? resolveLand(v, { code: v.parcels[0].code })!, [v]);
  const a = useAnalysis(v, land)!;
  const go = (h: Hit) => { location.hash = h.code ? `p-${h.code}` : `map-${Math.round(h.x)}x${Math.round(h.y)}`; };
  const order = (service: string) => { setDraft({ service, stage: 1 }); location.hash = "order"; };
  const groups = [...new Set(SERVICES.map((s) => s.group))];

  return (
    <>
      <section className="overflow-hidden border-b bg-linear-to-b from-muted to-background">
        <div className={`${wrap} grid items-center gap-8 py-10 md:py-14 lg:grid-cols-2 lg:gap-12`}>
          <div className="grid gap-6">
            <h1 className="text-3xl leading-tight font-bold tracking-tight text-balance md:text-4xl md:leading-tight lg:text-5xl lg:leading-tight">پیش از معامله، زمین را بررسی کنید</h1>
            <p className="max-w-lg text-base leading-8 text-muted-foreground md:text-lg md:leading-8">زمین را روی نقشه پیدا کنید، بررسی اولیه را رایگان ببینید و اگر لازم بود گزارش کارشناسی سفارش دهید.</p>
            <SearchBox v={v} id="home-search" onPick={go} hint="شماره‌ی قطعه، خیابان یا مختصات" className="z-10 max-w-lg" />
            <div className="flex flex-wrap gap-2">
              <Button asChild variant="outline"><a href="#map"><MapIcon />انتخاب از روی نقشه</a></Button>
              <Button asChild variant="ghost"><a href="#map-draw"><PenTool />رسم محدوده</a></Button>
            </div>
          </div>
          <LayerStack v={v} land={land} />
        </div>
      </section>

      <section className={`${wrap} grid gap-8 py-12 md:py-16`}>
        <h2 className="text-2xl font-bold tracking-tight">از پیدا کردن زمین تا گزارش</h2>
        <ol className="grid gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-5">
          {STEPS.map(([t, d], i) => (
            <li key={t} className="flex items-center gap-4 lg:flex-col lg:items-start lg:gap-3"><span className="shrink-0 rounded-lg bg-muted px-2 py-3 lg:w-full lg:*:mx-auto">{STEP_ART[i]}</span><div className="grid gap-1"><h3 className="font-semibold">{t}</h3><p className="text-sm leading-6 text-muted-foreground">{d}</p></div></li>
          ))}
        </ol>
      </section>

      <section className="border-y bg-muted/50">
        <div className={`${wrap} grid gap-8 py-12 md:py-16`}>
          <div className="grid gap-1.5"><h2 className="text-2xl font-bold tracking-tight">بررسی رایگان یک زمین واقعی</h2><p className="text-muted-foreground">{landTitle(land)}، {num(land.area)} متر مربع، {v.name}</p></div>
          <Card className="grid gap-0 overflow-hidden py-0 md:grid-cols-[1.25fr_1fr]">
            <Plot v={v} land={land} wide={1.25} pad={35} className="h-full rounded-none max-md:aspect-[1.4]!" />
            <div className="flex flex-col p-5 lg:p-6">
              <Tabs defaultValue="checks" className="flex-1">
                <TabsList className="w-full"><TabsTrigger value="checks">بررسی</TabsTrigger><TabsTrigger value="plan">طرح هادی</TabsTrigger><TabsTrigger value="facts">مشخصات</TabsTrigger></TabsList>
                <div className="pt-4 md:min-h-80"><TabsContent value="checks"><Checks a={a} /></TabsContent><TabsContent value="plan"><PlanBars a={a} /></TabsContent><TabsContent value="facts"><Facts l={land} /></TabsContent></div>
              </Tabs>
              <Button asChild variant="outline" className="mt-5"><a href={`#p-${land.code}`}>باز کردن روی نقشه<ArrowLeft /></a></Button>
            </div>
          </Card>
        </div>
      </section>

      <section className={`${wrap} grid gap-8 py-12 md:py-16`}>
        <div className="grid gap-1.5"><h2 className="text-2xl font-bold tracking-tight">خدمات</h2><p className="text-muted-foreground">{num(SERVICES.length)} خدمت در {num(groups.length)} دسته. برای شروع یکی را انتخاب کنید.</p></div>
        <div className="gap-4 md:columns-2 lg:columns-3">
          {groups.map((g, i) => { const Icon = ICONS[i]; return (
            <Card key={g} className="mb-4 break-inside-avoid gap-2 py-5">
              <CardHeader className="px-5"><CardTitle className="flex items-center gap-3 text-base"><span className="grid size-9 shrink-0 place-items-center rounded-md bg-primary text-primary-foreground"><Icon className="size-4.5" /></span>{g}</CardTitle></CardHeader>
              <CardContent className="grid px-2">
                {SERVICES.filter((s) => s.group === g).map((s) => (
                  <Button key={s.id} variant="ghost" className="h-auto justify-between gap-3 px-3 py-2.5 whitespace-normal" onClick={() => order(s.id)}>
                    <span className="grid gap-0.5 text-start"><span>{s.name}</span><span className="text-xs font-normal text-muted-foreground">{s.sla}</span></span>
                    {s.free ? <Badge variant="secondary">بررسی رایگان</Badge> : <ArrowLeft className="text-muted-foreground" />}
                  </Button>
                ))}
              </CardContent>
            </Card>
          ); })}
        </div>
      </section>

      <section className="border-t">
        <div className={`${wrap} grid gap-8 py-12 md:py-16 lg:grid-cols-[1fr_2fr]`}>
          <div className="grid content-start gap-4"><h2 className="text-2xl font-bold tracking-tight">پرسش‌های پرتکرار</h2></div>
          <Accordion type="single" collapsible defaultValue="0">{FAQ.map(([q, t], i) => <AccordionItem key={q} value={String(i)}><AccordionTrigger>{q}</AccordionTrigger><AccordionContent className="leading-7 text-muted-foreground">{t}</AccordionContent></AccordionItem>)}</Accordion>
        </div>
      </section>
      <section className="relative overflow-hidden bg-[#0f324b] text-white">
        <Fabric v={v} className="absolute inset-0 size-full text-white/15" />
        <div className={`${wrap} relative flex flex-wrap items-center justify-between gap-6 py-12 md:py-16`}><h2 className="text-2xl font-bold tracking-tight md:text-3xl">زمین شما کجای نقشه است؟</h2><Button asChild size="lg" className="bg-white text-[#0f324b] hover:bg-white/90"><a href="#map">پیدا کردن زمین<ArrowLeft /></a></Button></div>
      </section>
      <footer className="border-t bg-muted/50"><p className={`${wrap} py-6 text-sm text-muted-foreground`}>زمینا، ارزیابی و کارشناسی زمین. {v.sample ? "داده‌ی زمین‌های این نسخه ساختگی است." : `نقشه‌ی این نسخه فقط ${v.name} را دارد.`}</p></footer>
    </>
  );
}
