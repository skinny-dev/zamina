import { useMemo, useState } from "react";
import { BadgeCheck, CircleAlert, CircleCheck, Plus, Printer, Trash2, TriangleAlert } from "lucide-react";
import { en, fa, landTitle, num, resolveLand, type Land, type Village } from "@/studio/land";
import type { Case } from "@/studio/flow";
import { BASIS, CLIENTS, emptyRisk, isPro, KINDS, LEVELS, LISTS, missing, openRows, proOf, VERDICT, type Pro, type Risk, type Verdict } from "@/studio/pro";
import { act, isSaving, setPro, useStore } from "@/studio/store";
import { cn } from "@/studio/lib/utils";
import { date, Page, Plot, Rows, toman } from "@/studio/components/land";
import { Alert, AlertDescription, AlertTitle } from "@/studio/components/ui/alert";
import { Badge } from "@/studio/components/ui/badge";
import { Button } from "@/studio/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/studio/components/ui/card";
import { Field, FieldLabel } from "@/studio/components/ui/field";
import { Input } from "@/studio/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/studio/components/ui/tabs";
import { Textarea } from "@/studio/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/studio/components/ui/toggle-group";

const SECTIONS = ["نتیجه در یک نگاه", "مشخصات ملک", ...LISTS.map((l) => l.title), "ارزش ملک", "ریسک‌ها و قدم بعدی", "آنچه نتوانستیم بررسی کنیم", "تأیید گزارش"];
const TONE = { clear: [CircleCheck, "text-ok"], if: [TriangleAlert, "text-warn"], risky: [CircleAlert, "text-destructive"] } as const;
const digits = (s: string) => +en(s).replace(/\D/g, "");
const money = (s: string) => (digits(s) ? toman(digits(s)) : s);
const metres = (s: string) => (/^[\d,٬]+$/.test(en(s)) ? `${num(digits(s))} متر مربع` : s);
const NONE = <span className="font-normal text-muted-foreground">نوشته نشده</span>;
/** The hosted preview runs inside a frame that blocks printing. */
const canPrint = window.self === window.top;

/** The ten sections beside the page on wide screens. Plain buttons, because the address bar's # belongs to the pages. */
const Contents = ({ prefix }: { prefix: string }) => (
  <nav aria-label="بخش‌های گزارش" className="sticky top-20 hidden gap-0.5 self-start lg:grid print:hidden">
    {SECTIONS.map((s, i) => <Button key={s} size="sm" variant="ghost" className="justify-start text-muted-foreground" onClick={() => document.getElementById(`${prefix}-${i + 1}`)?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })}><span className="w-5 text-start">{fa(i + 1)}</span>{s}</Button>)}
  </nav>
);
const Section = ({ prefix, n, children, note }: { prefix: string; n: number; children: React.ReactNode; note?: string }) => (
  <Card id={`${prefix}-${n}`} className="scroll-mt-20 print:break-inside-avoid print:border-0 print:shadow-none">
    <CardHeader><CardTitle role="heading" aria-level={2} className="text-lg">{fa(n)}. {SECTIONS[n - 1]}</CardTitle>{note && <CardDescription>{note}</CardDescription>}</CardHeader>
    <CardContent className="grid grid-cols-[minmax(0,1fr)] gap-5">{children}</CardContent>
  </Card>
);
const Text = ({ title, children }: { title: string; children: React.ReactNode }) => <div className="grid gap-1.5"><h3 className="text-sm text-muted-foreground">{title}</h3><div className="leading-7">{children || NONE}</div></div>;
/** A table on wide screens; on phones each row stacks and carries its own column names. */
function Grid({ head, cols, rows }: { head: string[]; cols: string; rows: React.ReactNode[][] }) {
  return (
    <div role="table" className="text-sm">
      <div role="row" className={cn("hidden gap-4 border-b pb-2 text-muted-foreground md:grid", cols)}>{head.map((h) => <span role="columnheader" key={h}>{h}</span>)}</div>
      {rows.map((r, i) => (
        <div role="row" key={i} className={cn("grid gap-x-4 gap-y-1 border-b py-3 last:border-0 last:pb-0", cols)}>
          {r.map((x, j) => <div role="cell" key={j} className={cn("min-w-0", j === 1 && "font-medium")}>{j > 0 && <span className="me-1.5 font-normal text-muted-foreground md:hidden">{head[j]}:</span>}{x || <span className="text-muted-foreground">—</span>}</div>)}
        </div>
      ))}
    </div>
  );
}

export function ProReport({ v, c, land, draft = false }: { v: Village; c: Case; land: Land; draft?: boolean }) {
  const p = proOf(c, v, land);
  const open = openRows(p);
  const when = (start: string) => c.log.findLast((e) => e.text.startsWith(start))?.at;
  const approved = when("کارشناس ارشد تأیید کرد");
  const sent = when("گزارش برای کارشناس ارشد") ?? approved;
  const risks = p.risks.filter((r) => r.risk.trim());
  const [Icon, colour] = p.verdict ? TONE[p.verdict] : TONE.if;
  const sign = (name: string, at?: number) => [name, name && at ? `تأیید در پنل، ${date(at)}` : ""];
  const body = (
    <div className="grid items-start gap-6 lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-8 print:block">
      <Contents prefix="r" />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6" data-pro>
        {c.sample && <Alert><TriangleAlert /><AlertTitle>این گزارش نمونه است</AlertTitle><AlertDescription>نتیجه‌ها، قیمت‌ها، نام‌ها و تاریخ‌ها ساختگی‌اند و درباره‌ی مالک یا وضعیت واقعی این زمین نیستند.</AlertDescription></Alert>}
        <Card className="overflow-hidden pt-0 print:border-0">
          <div className="flex items-center gap-4 bg-[#0f324b] p-5 text-white [print-color-adjust:exact] md:p-7"><img src="/logo-dark.svg" alt="زمینا" className="h-8 md:h-10" /><div className="ms-auto text-end"><p className="text-lg font-bold md:text-xl">گزارش پرو زمینا</p><p className="text-xs text-white/75 md:text-sm">بررسی کامل زمین و ملک، پیش از امضا</p></div></div>
          <CardContent><Rows rows={[
            ["شماره‌ی گزارش", c.track ? <bdi>{c.track}</bdi> : "پس از صدور"], ["نام کارفرما", c.client || "ثبت نشده"], ["نقش کارفرما", c.role ?? CLIENTS[0]],
            ["تاریخ بازدید", p.visit || "ثبت نشده"], ["تاریخ صدور گزارش", c.status === "done" ? date(c.log.at(-1)!.at) : "پس از صدور"],
          ]} /></CardContent>
        </Card>
        <Section prefix="r" n={1}>
          <ul className="grid gap-2 sm:grid-cols-3" aria-label="نتیجه‌ی کلی">{(Object.keys(VERDICT) as Verdict[]).map((k) => {
            const on = p.verdict === k;
            return <li key={k} aria-current={on || undefined} className={cn("flex items-center gap-2 rounded-md border px-3 py-2.5 text-sm", on ? "border-foreground font-semibold" : "text-muted-foreground max-sm:hidden")}>{on ? <Icon className={cn("size-5", colour)} /> : <span className="size-4 rounded-full border" />}{VERDICT[k]}</li>;
          })}</ul>
          <p className="text-lg leading-8">{p.summary || NONE}</p>
          <Text title="سه نکته‌ای که باید بدانید"><ol className="grid list-inside list-[persian] gap-1.5">{p.points.filter((x) => x.trim()).map((x) => <li key={x}>{x}</li>)}</ol></Text>
          <Text title="پیش از امضا حتماً">{p.before}</Text>
        </Section>
        <Section prefix="r" n={2}>
          <Plot v={v} land={land} wide={2.2} className="max-md:aspect-[1.4]!" />
          <Rows rows={[["نشانی و مختصات", p.address], ["نوع ملک", p.kind], ["پلاک ثبتی", p.plate || NONE], ["مساحت در سند", metres(p.deedArea) || NONE], ["مساحت برداشت‌شده", metres(p.surveyArea) || NONE], ["وضعیت تصرف فعلی", p.hold || NONE]]} />
        </Section>
        {LISTS.map((l) => (
          <Section key={l.id} prefix="r" n={l.n}>
            <Grid head={["مورد بررسی", "نتیجه", "منبع و تاریخ"]} cols="md:grid-cols-[1.1fr_1.2fr_0.9fr]" rows={l.rows.map(([id, name]) => [name, p.rows[id]?.r.trim() || <span className="font-normal text-muted-foreground">بررسی نشد</span>, p.rows[id]?.src])} />
            <div className="rounded-md bg-muted p-4"><Text title="یعنی چه؟">{p.means[l.id]}</Text></div>
          </Section>
        ))}
        <Section prefix="r" n={7} note="این برآورد مربوط به تاریخ گزارش است و با تغییر بازار عوض می‌شود.">
          <Text title="محدوده‌ی ارزش">{p.from || p.to ? <span className="text-xl font-bold tracking-tight">از {money(p.from)} تا {money(p.to)}</span> : ""}</Text>
          <Rows rows={[["قیمت پیشنهادی فروشنده", money(p.ask) || NONE], ["مبنای برآورد", p.basis.join("، ") || NONE], ["عوامل افزایش ارزش", p.up || NONE], ["عوامل کاهش ارزش", p.down || NONE]]} />
        </Section>
        <Section prefix="r" n={8}>
          {risks.length ? <Grid head={["ریسک", "شدت", "راه‌حل", "هزینه و زمان تقریبی"]} cols="md:grid-cols-[1.2fr_0.5fr_1.2fr_1.1fr]" rows={risks.map((r) => [r.risk, r.level && <Badge variant={r.level === "زیاد" ? "destructive" : "secondary"}>{r.level}</Badge>, r.fix, r.cost])} /> : <p className="text-sm text-muted-foreground">ریسکی نوشته نشده است.</p>}
          <div className="rounded-md bg-muted p-4"><Text title="پیشنهاد زمینا">{p.advice}</Text></div>
        </Section>
        <Section prefix="r" n={9}>
          {open.length ? <Grid head={["مورد", "دلیل", "راه تکمیل"]} cols="md:grid-cols-3" rows={open.map(([id, name]) => [name, p.gaps[id]?.why, p.gaps[id]?.how])} /> : <p className="text-sm">همه‌ی موردهای فرم بررسی شده است.</p>}
          <p className="text-sm leading-6 text-muted-foreground">این گزارش بر اساس مدارک کارفرما، بازدید و استعلام‌های ذکرشده تا تاریخ صدور تهیه شده است. تصمیم نهایی درباره‌ی سند، پروانه و پرونده‌ها با مراجع قانونی است.</p>
        </Section>
        <Section prefix="r" n={10}>
          <Grid head={["حوزه", "نام و تخصص", "امضا و تاریخ"]} cols="md:grid-cols-3" rows={[["فنی و نقشه‌برداری", ...sign(p.tech, sent)], ["حقوقی و ثبتی", ...sign(p.legal, sent)], ["تأیید نهایی زمینا", ...sign(p.final, approved)]]} />
        </Section>
      </div>
    </div>
  );
  if (draft) return body;
  return (
    <Page title={`گزارش پرو ${landTitle(land)}`} text={`${date(c.log.at(-1)!.at)}${c.sample ? "، نمونه" : ""}`} className="print:p-0"
      action={<div className="flex flex-wrap items-center gap-2 print:hidden"><Badge variant="secondary" data-track className="h-8 gap-2 px-3 text-sm"><BadgeCheck className="size-4! text-ok" /><bdi>{c.track}</bdi></Badge>{canPrint && <Button size="sm" onClick={() => print()}><Printer />چاپ یا PDF</Button>}<Button asChild variant="outline" size="sm"><a href={`#case-${c.id}`}>پرونده</a></Button></div>}>
      {body}
    </Page>
  );
}

/** The expert's side: the form while the case is theirs, and the report as the customer will see it. */
export function ProPage({ v, id }: { v: Village; id: string }) {
  const { cases, me } = useStore();
  const c = cases.find((x) => x.id === id && !x.mine);
  const land = useMemo(() => (c ? resolveLand(v, c.land) : null), [v, c?.land]);
  const back = <Button asChild size="sm" variant="outline"><a href={`#desk-${id}`}>میز کار</a></Button>;
  if (!c || !land || !isPro(c)) return <Page title="برای این پرونده گزارش پرو نیست">{back}</Page>;
  const text = `${landTitle(land)}، پرونده‌ی ${fa(c.id)}${c.sample ? "، نمونه" : ""}`;
  if (c.status !== "work" || c.expertId !== me?.id) return <Page title="گزارش پرو" text={text} action={back}><ProReport v={v} c={c} land={land} draft /></Page>;
  return (
    <Page title="تکمیل گزارش پرو" text={`${text}. ${isSaving(c.id) ? "در حال ذخیره…" : "همه‌ی تغییرها ذخیره شده است."}`} action={back}>
      {c.returned && <Alert variant="destructive"><AlertTitle>برای اصلاح برگشته</AlertTitle><AlertDescription>{c.returned}</AlertDescription></Alert>}
      <Tabs defaultValue="form" className="gap-6">
        <TabsList className="max-sm:w-full"><TabsTrigger value="form" className="px-4">فرم</TabsTrigger><TabsTrigger value="view" className="px-4">پیش‌نمایش گزارش</TabsTrigger></TabsList>
        <TabsContent value="form"><Form p={proOf(c, v, land)} c={c} land={land} /></TabsContent>
        <TabsContent value="view"><ProReport v={v} c={c} land={land} draft /></TabsContent>
      </Tabs>
    </Page>
  );
}

const Choice = ({ label, options, value, onPick }: { label: string; options: [string, string][]; value: string; onPick: (x: string) => void }) => (
  <Field><span className="text-sm font-medium">{label}</span><ToggleGroup type="single" variant="outline" value={value} onValueChange={(x) => x && onPick(x)} aria-label={label} className="max-w-full max-sm:w-full">{options.map(([k, t]) => <ToggleGroupItem key={k} value={k} className="px-3 max-sm:flex-1 max-sm:px-1.5">{t}</ToggleGroupItem>)}</ToggleGroup></Field>
);

function Form({ p, c, land }: { p: Pro; c: Case; land: Land }) {
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const put = (x: Partial<Pro>) => setPro(c.id, x);
  const open = openRows(p);
  const left = missing(p);
  const line = (k: "visit" | "before" | "address" | "plate" | "deedArea" | "surveyArea" | "hold" | "from" | "to" | "ask" | "up" | "down" | "tech" | "legal", label: string, hint?: string, number = false) => (
    <Field><FieldLabel htmlFor={`f-${k}`}>{label}</FieldLabel><Input id={`f-${k}`} value={p[k]} placeholder={hint} inputMode={number ? "numeric" : undefined} onChange={(e) => put({ [k]: e.target.value })} /></Field>
  );
  const long = (k: "summary" | "advice", label: string) => <Field><FieldLabel htmlFor={`f-${k}`}>{label}</FieldLabel><Textarea id={`f-${k}`} rows={2} value={p[k]} onChange={(e) => put({ [k]: e.target.value })} /></Field>;
  const row = (id: string, x: Partial<Pro["rows"][string]>) => put({ rows: { ...c.pro?.rows, [id]: { ...(p.rows[id] ?? { r: "", src: "" }), ...x } } });
  const gap = (id: string, x: Partial<Pro["gaps"][string]>) => put({ gaps: { ...p.gaps, [id]: { ...(p.gaps[id] ?? { why: "", how: "" }), ...x } } });
  const risk = (i: number, x: Partial<Risk>) => put({ risks: p.risks.map((r, j) => (i === j ? { ...r, ...x } : r)) });
  const send = async () => {
    if (left.length) return setTried(true);
    setBusy(true);
    const ok = await act(c.id, { type: "submit", opinion: p.summary.trim() }, "گزارش برای کارشناس ارشد فرستاده شد");
    setBusy(false);
    if (ok) location.hash = "desk";
  };
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-8">
      <Contents prefix="f" />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
        <Section prefix="f" n={1}>
          {line("visit", "تاریخ بازدید", "۴ دی ۱۴۰۵")}
          <Choice label="نتیجه‌ی کلی" options={Object.entries(VERDICT)} value={p.verdict} onPick={(x) => put({ verdict: x as Verdict })} />
          {long("summary", "نظر ما در دو جمله")}
          <fieldset className="grid gap-2"><legend className="mb-2 text-sm font-medium">سه نکته‌ای که باید بدانید</legend>{p.points.map((x, i) => <Input key={i} aria-label={`نکته‌ی ${fa(i + 1)}`} value={x} onChange={(e) => put({ points: p.points.with(i, e.target.value) })} />)}</fieldset>
          {line("before", "پیش از امضا حتماً")}
        </Section>
        <Section prefix="f" n={2}>
          {line("address", "نشانی و مختصات")}
          <Choice label="نوع ملک" options={KINDS.map((k) => [k, k])} value={p.kind} onPick={(kind) => put({ kind })} />
          <div className="grid gap-5 sm:grid-cols-2">{line("plate", "پلاک ثبتی")}{line("hold", "وضعیت تصرف فعلی")}{line("deedArea", "مساحت در سند (متر مربع)", "", true)}{line("surveyArea", "مساحت برداشت‌شده (متر مربع)", `در نقشه ${num(land.area)}`, true)}</div>
        </Section>
        {LISTS.map((l) => (
          <Section key={l.id} prefix="f" n={l.n} note={l.n === 3 ? "هر خانه‌ای که خالی بماند، «بررسی نشد» می‌شود و به بخش ۹ می‌رود." : undefined}>
            <div className="grid gap-4 md:gap-3">{l.rows.map(([id, name]) => (
              <div key={id} role="group" aria-label={name} className="grid gap-2 md:grid-cols-[1fr_1.3fr_1fr] md:items-center md:gap-3 max-md:border-b max-md:pb-4">
                <span className="text-sm">{name}</span>
                <Input aria-label={`نتیجه‌ی ${name}`} placeholder="نتیجه" value={p.rows[id]?.r ?? ""} onChange={(e) => row(id, { r: e.target.value })} />
                <Input aria-label={`منبع و تاریخ ${name}`} placeholder="منبع و تاریخ" value={p.rows[id]?.src ?? ""} onChange={(e) => row(id, { src: e.target.value })} />
              </div>
            ))}</div>
            <Field><FieldLabel htmlFor={`f-m-${l.id}`}>یعنی چه؟</FieldLabel><Textarea id={`f-m-${l.id}`} rows={2} placeholder="به زبان ساده برای کارفرما" value={p.means[l.id] ?? ""} onChange={(e) => put({ means: { ...p.means, [l.id]: e.target.value } })} /></Field>
          </Section>
        ))}
        <Section prefix="f" n={7}>
          <div className="grid gap-5 sm:grid-cols-2">{line("from", "ارزش، از (تومان)", "", true)}{line("to", "ارزش، تا (تومان)", "", true)}</div>
          {line("ask", "قیمت پیشنهادی فروشنده (تومان)", "", true)}
          <Field><span className="text-sm font-medium">مبنای برآورد</span><ToggleGroup type="multiple" variant="outline" value={p.basis} onValueChange={(basis) => put({ basis })} aria-label="مبنای برآورد" className="max-w-full max-sm:w-full">{BASIS.map((b) => <ToggleGroupItem key={b} value={b} className="px-3 max-sm:flex-1 max-sm:px-1.5">{b}</ToggleGroupItem>)}</ToggleGroup></Field>
          {line("up", "عوامل افزایش ارزش")}{line("down", "عوامل کاهش ارزش")}
        </Section>
        <Section prefix="f" n={8}>
          {p.risks.map((r, i) => (
            <div key={i} role="group" aria-label={`ریسک ${fa(i + 1)}`} className="grid gap-3 rounded-md border p-4">
              <div className="flex gap-2"><Input aria-label="ریسک" placeholder="ریسک" value={r.risk} onChange={(e) => risk(i, { risk: e.target.value })} /><Button size="icon" variant="ghost" aria-label={`حذف ریسک ${fa(i + 1)}`} onClick={() => put({ risks: p.risks.filter((_, j) => j !== i) })}><Trash2 /></Button></div>
              <Choice label="شدت" options={LEVELS.map((x) => [x, x])} value={r.level} onPick={(level) => risk(i, { level })} />
              <div className="grid gap-3 sm:grid-cols-2"><Input aria-label="راه‌حل" placeholder="راه‌حل" value={r.fix} onChange={(e) => risk(i, { fix: e.target.value })} /><Input aria-label="هزینه و زمان تقریبی" placeholder="هزینه و زمان تقریبی" value={r.cost} onChange={(e) => risk(i, { cost: e.target.value })} /></div>
            </div>
          ))}
          <Button variant="outline" className="w-fit" onClick={() => put({ risks: [...p.risks, emptyRisk] })}><Plus />ریسک دیگر</Button>
          {long("advice", "پیشنهاد زمینا")}
        </Section>
        <Section prefix="f" n={9} note={open.length ? "این‌ها نتیجه ندارند. دلیل و راه تکمیل را بنویسید." : "همه‌ی موردها نتیجه دارند."}>
          {open.map(([id, name]) => (
            <div key={id} role="group" aria-label={name} className="grid gap-2 md:grid-cols-3 md:items-center md:gap-3">
              <span className="text-sm">{name}</span>
              <Input aria-label={`دلیل ${name}`} placeholder="دلیل" value={p.gaps[id]?.why ?? ""} onChange={(e) => gap(id, { why: e.target.value })} />
              <Input aria-label={`راه تکمیل ${name}`} placeholder="راه تکمیل" value={p.gaps[id]?.how ?? ""} onChange={(e) => gap(id, { how: e.target.value })} />
            </div>
          ))}
        </Section>
        <Section prefix="f" n={10} note="تأیید نهایی را کارشناس ارشد انجام می‌دهد.">
          <div className="grid gap-5 sm:grid-cols-2">{line("tech", "فنی و نقشه‌برداری", "نام و تخصص")}{line("legal", "حقوقی و ثبتی", "نام و تخصص")}</div>
        </Section>
        <div className="grid justify-items-start gap-3">
          {tried && left.length > 0 && <Alert variant="destructive"><CircleAlert /><AlertTitle>پیش از فرستادن این‌ها را کامل کنید</AlertTitle><AlertDescription>{left.join("، ")}</AlertDescription></Alert>}
          <Button size="lg" disabled={busy} onClick={send}>فرستادن برای کارشناس ارشد</Button>
        </div>
      </div>
    </div>
  );
}
