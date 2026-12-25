import { useMemo } from "react";
import { ArrowLeft, ClipboardList, FileCheck, Map as MapIcon, MapPin, PenTool, ShieldCheck, Wallet } from "lucide-react";
import { landTitle, num, resolveLand, type Hit, type Village } from "@/land";
import { SERVICES } from "@/flow";
import { setDraft } from "@/store";
import { Checks, Facts, PlanBars, Plot, SearchBox, useAnalysis } from "@/components/land";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const STEPS = [
  [MapPin, "زمین را پیدا کنید", "با شماره‌ی قطعه، نام خیابان، مختصات یا رسم محدوده."],
  [ShieldCheck, "بررسی رایگان", "محدوده، کاربری طرح، مسیل، خط برق و گذر، همان لحظه."],
  [ClipboardList, "خدمت و مدارک", "هر مدرکی را ندارید، تهیه‌اش را به زمینا بسپارید."],
  [Wallet, "تأیید قیمت", "اول قیمت را می‌بینید، بعد پرداخت می‌کنید."],
  [FileCheck, "تحویل گزارش", "با تأیید کارشناس ارشد و کد رهگیری."],
] as const;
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
      <section className={`${wrap} grid items-center gap-10 py-12 md:py-16 lg:grid-cols-2 lg:gap-16 lg:py-20`}>
        <div className="grid gap-6">
          <h1 className="text-3xl leading-tight font-bold tracking-tight text-balance md:text-4xl md:leading-tight lg:text-5xl lg:leading-tight">پیش از معامله، زمین را بررسی کنید</h1>
          <p className="max-w-lg text-base leading-8 text-muted-foreground md:text-lg md:leading-8">زمین را روی نقشه پیدا کنید، بررسی اولیه را رایگان ببینید و اگر لازم بود گزارش کارشناسی سفارش دهید.</p>
          <SearchBox v={v} id="home-search" onPick={go} hint="شماره‌ی قطعه، خیابان یا مختصات" className="max-w-lg" />
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline"><a href="#map"><MapIcon />انتخاب از روی نقشه</a></Button>
            <Button asChild variant="ghost"><a href="#map-draw"><PenTool />رسم محدوده</a></Button>
          </div>
        </div>
        <Card className="gap-0 overflow-hidden py-0">
          <Plot v={v} land={land} wide={1.7} pad={35} className="rounded-none" />
          <CardHeader className="pt-5"><CardTitle>{landTitle(land)}</CardTitle><CardDescription>{num(land.area)} متر مربع، {v.name}</CardDescription></CardHeader>
          <CardContent className="py-5">
            <Tabs defaultValue="checks">
              <TabsList className="w-full"><TabsTrigger value="checks">بررسی اولیه</TabsTrigger><TabsTrigger value="plan">طرح هادی</TabsTrigger><TabsTrigger value="facts">مشخصات</TabsTrigger></TabsList>
              <div className="min-h-44 pt-3"><TabsContent value="checks"><Checks a={a} brief /></TabsContent><TabsContent value="plan"><PlanBars a={a} /></TabsContent><TabsContent value="facts"><Facts l={land} /></TabsContent></div>
            </Tabs>
          </CardContent>
          <CardFooter className="border-t py-3! text-sm"><span className="text-muted-foreground">نمونه از نقشه‌های طرح هادی</span><Button asChild variant="link" size="sm" className="ms-auto px-0"><a href={`#p-${land.code}`}>باز کردن روی نقشه<ArrowLeft /></a></Button></CardFooter>
        </Card>
      </section>

      <section className="border-y bg-muted/50">
        <div className={`${wrap} grid gap-8 py-12 md:py-16`}>
          <h2 className="text-2xl font-bold tracking-tight">از پیدا کردن زمین تا گزارش</h2>
          <ol className="grid gap-6 sm:grid-cols-2 lg:grid-cols-5">
            {STEPS.map(([Icon, t, d]) => (
              <li key={t} className="flex gap-4 lg:flex-col lg:gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-md border bg-background"><Icon className="size-5" /></span><div className="grid gap-1"><h3 className="font-semibold">{t}</h3><p className="text-sm leading-6 text-muted-foreground">{d}</p></div></li>
            ))}
          </ol>
        </div>
      </section>

      <section className={`${wrap} grid gap-8 py-12 md:py-16`}>
        <div className="grid gap-1.5"><h2 className="text-2xl font-bold tracking-tight">خدمات</h2><p className="text-muted-foreground">{num(SERVICES.length)} خدمت در {num(groups.length)} دسته. برای شروع یکی را انتخاب کنید.</p></div>
        <div className="gap-4 md:columns-2 lg:columns-3">
          {groups.map((g) => (
            <Card key={g} className="mb-4 break-inside-avoid gap-2 py-5">
              <CardHeader className="px-5"><CardTitle className="text-base">{g}</CardTitle></CardHeader>
              <CardContent className="grid px-2">
                {SERVICES.filter((s) => s.group === g).map((s) => (
                  <Button key={s.id} variant="ghost" className="h-auto justify-between gap-3 px-3 py-2.5 whitespace-normal" onClick={() => order(s.id)}>
                    <span className="grid gap-0.5 text-start"><span>{s.name}</span><span className="text-xs font-normal text-muted-foreground">{s.sla}</span></span>
                    {s.free ? <Badge variant="secondary">بررسی رایگان</Badge> : <ArrowLeft className="text-muted-foreground" />}
                  </Button>
                ))}
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      <section className="border-t">
        <div className={`${wrap} grid gap-8 py-12 md:py-16 lg:grid-cols-[1fr_2fr]`}>
          <div className="grid content-start gap-4"><h2 className="text-2xl font-bold tracking-tight">پرسش‌های پرتکرار</h2><Button asChild className="w-fit"><a href="#order">ثبت زمین</a></Button></div>
          <Accordion type="single" collapsible defaultValue="0">{FAQ.map(([q, t], i) => <AccordionItem key={q} value={String(i)}><AccordionTrigger>{q}</AccordionTrigger><AccordionContent className="leading-7 text-muted-foreground">{t}</AccordionContent></AccordionItem>)}</Accordion>
        </div>
      </section>
      <footer className="border-t bg-muted/50"><p className={`${wrap} py-6 text-sm text-muted-foreground`}>زمینا، ارزیابی و کارشناسی زمین. قیمت‌ها و پرونده‌های این نسخه نمونه است{v.sample ? " و داده‌ی زمین‌ها ساختگی است" : ""}.</p></footer>
    </>
  );
}
