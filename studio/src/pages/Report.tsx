import { useMemo, useState, type FormEvent } from "react";
import { BadgeCheck, CircleX, TriangleAlert } from "lucide-react";
import { en, fa, landTitle, resolveLand, type Village } from "@/land";
import { serviceOf } from "@/flow";
import { VERDICT } from "@/pro";
import { myCases, orderFor, useStore } from "@/store";
import { ProReport } from "@/pages/Pro";
import { Checks, date, Facts, Page, PlanBars, Plot, Rows, useAnalysis } from "@/components/land";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export function Report({ v, id }: { v: Village; id: string }) {
  const store = useStore();
  // A final report opens for anyone who verified its code; a free one stays with its owner.
  const c = store.cases.find((x) => x.id === id && (x.status === "done" || myCases(store).includes(x)));
  const land = useMemo(() => (c ? resolveLand(v, c.land) : null), [v, c?.land]);
  const a = useAnalysis(v, land);
  if (!c || !land || !a) return <Page title="این گزارش پیدا نشد"><Button asChild className="w-fit"><a href="#cases">همه‌ی پرونده‌ها</a></Button></Page>;
  const final = c.status === "done";
  if (final && c.pro) return <ProReport v={v} c={c} land={land} />;
  const flags = a.checks.filter((x) => x.tone !== "ok");
  const part = (title: string, body: React.ReactNode, note?: string) => <Card><CardHeader><CardTitle>{title}</CardTitle>{note && <CardDescription>{note}</CardDescription>}</CardHeader><CardContent>{body}</CardContent></Card>;
  return (
    <Page title={`${final ? "گزارش کارشناسی" : "گزارش رایگان"} ${landTitle(land)}`} text={`${serviceOf(c.service).name}، ${date(c.log.at(-1)!.at)}${c.sample ? "، نمونه" : ""}`}
      action={<div className="flex items-center gap-3">{final && <Badge variant="secondary" data-track className="h-8 gap-2 px-3 text-sm"><BadgeCheck className="size-4! text-ok" /><bdi>{c.track}</bdi></Badge>}<Button asChild variant="outline" size="sm"><a href={`#case-${c.id}`}>پرونده</a></Button></div>}>
      <Alert>{flags.length ? <TriangleAlert className="text-warn!" /> : <BadgeCheck className="text-ok!" />}<AlertTitle>{flags.length ? "پیش از تصمیم پیگیری کنید" : "هشداری دیده نشد"}</AlertTitle><AlertDescription>{flags.length ? `${flags.map((x) => x.title).join("؛ ")}.` : "در لایه‌های نقشه موردی برای پیگیری نبود."}</AlertDescription></Alert>
      <Card className="overflow-hidden py-0"><Plot v={v} land={land} wide={2.4} tint="plan" className="rounded-none max-md:aspect-[1.4]!" /></Card>
      {final && part("نظر کارشناس", <p className="leading-7">{c.opinion}</p>, `${c.expert}، با تأیید کارشناس ارشد`)}
      <div className="grid items-start gap-6 md:grid-cols-2">
        <div className="grid gap-6">{part("بررسی‌ها", <Checks a={a} onAsk={final ? undefined : (s) => orderFor(c.land, s)} />)}{Object.keys(land.fac).length > 0 && part("فاصله تا خدمات", <Rows rows={Object.entries(land.fac).map(([k, d]) => [k, `${fa(d)} متر`])} />)}</div>
        <div className="grid gap-6">
          {part("کاربری در طرح هادی", <PlanBars a={a} />)}
          {part("مشخصات", <Facts l={land} />)}
          {land.pr && part("ارزش در طرح", <p className="text-sm leading-6 text-muted-foreground">سطح {land.val}، بازه‌ی <bdi className="font-medium text-foreground">{fa(land.pr.replace(/\//g, "٬"))}</bdi> برای هر متر مربع. این عدد از فایل طرح آمده، قیمت روز نیست و واحد پولش در فایل نوشته نشده است.</p>)}
        </div>
      </div>
      <p className="text-sm text-muted-foreground">بررسی‌ها از لایه‌های مکانی {v.name} خوانده شده و جای پاسخ رسمی اداره‌ها را نمی‌گیرد.</p>
    </Page>
  );
}

export function Verify({ v }: { v: Village }) {
  const { cases } = useStore();
  const [text, setText] = useState("");
  const [asked, setAsked] = useState("");
  const c = cases.find((x) => x.track && x.track === asked);
  const land = c && resolveLand(v, c.land);
  const submit = (e: FormEvent) => { e.preventDefault(); setAsked(en(text).trim().toUpperCase()); };
  return (
    <Page title="استعلام گزارش" text="کد رهگیری روی گزارش را بنویسید تا اصالتش را ببینید." className="max-w-xl">
      <form className="flex gap-2" onSubmit={submit}><Input id="track" aria-label="کد رهگیری" dir="ltr" value={text} placeholder="ZM-1405-1001" onChange={(e) => setText(e.target.value)} /><Button type="submit">استعلام</Button></form>
      <div role="status">
        {asked && (c && land
          ? <Card><CardHeader><CardTitle className="flex items-center gap-2"><BadgeCheck className="size-5 text-ok" />گزارش معتبر است</CardTitle></CardHeader><CardContent className="grid gap-5"><Rows rows={[["خدمت", serviceOf(c.service).name], ["زمین", landTitle(land)], ["تاریخ صدور", date(c.log.at(-1)!.at)], ...(c.pro?.verdict ? [["نتیجه‌ی کلی", VERDICT[c.pro.verdict]] as [string, string]] : []), ...(c.sample ? [["نوع", "نمونه"] as [string, string]] : [])]} /><Button asChild variant="outline"><a href={`#report-${c.id}`}>دیدن گزارش</a></Button></CardContent></Card>
          : <Alert variant="destructive"><CircleX /><AlertTitle>گزارشی با این کد نیست</AlertTitle><AlertDescription>کد را دوباره از روی گزارش بنویسید.</AlertDescription></Alert>)}
      </div>
    </Page>
  );
}
