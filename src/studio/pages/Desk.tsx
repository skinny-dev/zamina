import { useState, type FormEvent } from "react";
import { ArrowLeft, FileText, Inbox } from "lucide-react";
import { ROLE_LABEL, ROLES, isStaff, type Role } from "@/lib/roles";
import type { CaseAction } from "@/lib/cases";
import { en, fa, landTitle, num, resolveLand, type Village } from "@/studio/land";
import { serviceOf, STATUS, type Case } from "@/studio/flow";
import { isPro } from "@/studio/pro";
import { act, call, refresh, useStore, type Me } from "@/studio/store";
import { date, NewDot, Page, toman } from "@/studio/components/land";
import { Plans } from "@/studio/components/plans";
import { Login } from "@/studio/components/login";
import { DocLink, StatusBadge, Thumb } from "@/studio/pages/Cases";
import { Alert, AlertDescription, AlertTitle } from "@/studio/components/ui/alert";
import { Badge } from "@/studio/components/ui/badge";
import { Button } from "@/studio/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/studio/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/studio/components/ui/empty";
import { Field, FieldError, FieldGroup, FieldLabel, FieldTitle } from "@/studio/components/ui/field";
import { Input } from "@/studio/components/ui/input";
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemMedia, ItemTitle } from "@/studio/components/ui/item";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/studio/components/ui/tabs";
import { Textarea } from "@/studio/components/ui/textarea";
import { ToggleGroup, ToggleGroupItem } from "@/studio/components/ui/toggle-group";
import { toast } from "sonner";

/** The same rule as the server's: whose step is it? */
function waitsFor(c: Case, me: Me) {
  switch (STATUS[c.status].turn) {
    case "admin": return me.role === "ADMIN";
    case "expert": return me.role === "EXPERT" && c.expertId === me.id;
    case "senior": return me.role === "SENIOR_EXPERT" && !c.mine && c.expertId !== me.id;
    default: return false;
  }
}

export function Desk({ v }: { v: Village }) {
  const { cases, me } = useStore();
  const linked = location.hash.split("-")[1];
  const [tab, setTab] = useState(linked === "plans" ? "plans" : me?.role === "SUPPORT" ? "all" : "queue");
  if (!me) return <Page icon={Inbox} title="میز کار زمینا" className="max-w-3xl 2xl:max-w-3xl" text="این بخش برای همکاران زمیناست."><Login /></Page>;
  if (!isStaff(me.role)) return <Page title="این بخش برای همکاران زمیناست"><Button asChild className="w-fit"><a href="#account">زمینای من</a></Button></Page>;
  const queue = cases.filter((c) => waitsFor(c, me)).sort((a, b) => +(b.id === linked) - +(a.id === linked) || a.log.at(-1)!.at - b.log.at(-1)!.at);
  const others = cases.filter((c) => !c.mine);
  return (
    <Page icon={Inbox} title="میز کار زمینا" text={`${me.name ? `${me.name}، ` : ""}${ROLE_LABEL[me.role]}`}>
      <Tabs value={tab} onValueChange={setTab} className="gap-6">
        <TabsList className="max-sm:w-full">
          {me.role !== "SUPPORT" && <TabsTrigger value="queue" className="px-3">نوبت شما<Badge variant="outline" className="px-1.5">{num(queue.length)}</Badge></TabsTrigger>}
          <TabsTrigger value="all" className="px-3">پرونده‌ها<Badge variant="outline" className="px-1.5">{num(others.length)}</Badge></TabsTrigger>
          {me.role === "ADMIN" && <TabsTrigger value="staff" className="px-3">همکاران<NewDot id="staff" /></TabsTrigger>}
          {me.role === "ADMIN" && <TabsTrigger value="plans" className="px-3">لایه‌ها<NewDot id="layers" /></TabsTrigger>}
        </TabsList>
        <TabsContent value="queue" className="grid items-start gap-4 lg:grid-cols-2">
          {queue.length === 0 && <Nothing title="کاری منتظر شما نیست" text="پرونده‌ای که نوبت شما شود این‌جا می‌آید." />}
          {queue.map((c) => <Job key={c.id + c.status} v={v} c={c} />)}
        </TabsContent>
        <TabsContent value="all">
          {others.length === 0 ? <Nothing title="هنوز پرونده‌ای نیست" text="پرونده‌هایی که به شما مربوط است این‌جا می‌آید." /> : (
            <ItemGroup className="overflow-hidden rounded-lg border bg-card *:not-last:border-b-border">{others.map((c) => (
              <Item key={c.id} asChild className="rounded-none"><a href={`#case-${c.id}`}>
                <ItemMedia><Thumb v={v} c={c} /></ItemMedia>
                <ItemContent className="min-w-0"><ItemTitle>{serviceOf(c.service).name}{c.sample && <Badge variant="outline">نمونه</Badge>}</ItemTitle><ItemDescription>{c.client || <bdi>{fa(c.phone)}</bdi>}، پرونده‌ی {fa(c.id)}، {date(c.log.at(-1)!.at)}</ItemDescription><div className="pt-1 sm:hidden"><StatusBadge s={c.status} /></div></ItemContent>
                <ItemActions><span className="max-sm:hidden"><StatusBadge s={c.status} /></span><ArrowLeft className="size-4 text-muted-foreground" /></ItemActions>
              </a></Item>
            ))}</ItemGroup>
          )}
        </TabsContent>
        {me.role === "ADMIN" && <TabsContent value="staff"><Team me={me} /></TabsContent>}
        {me.role === "ADMIN" && <TabsContent value="plans"><Plans v={v} /></TabsContent>}
      </Tabs>
    </Page>
  );
}
const Nothing = ({ title, text }: { title: string; text: string }) => <Empty className="border border-dashed bg-card lg:col-span-2"><EmptyHeader><EmptyMedia variant="icon"><Inbox /></EmptyMedia><EmptyTitle>{title}</EmptyTitle><EmptyDescription>{text}</EmptyDescription></EmptyHeader></Empty>;

function Job({ v, c }: { v: Village; c: Case }) {
  const { staff } = useStore();
  const [text, setText] = useState(c.status === "work" ? (c.opinion ?? "") : "");
  const [name, setName] = useState("");
  const [expert, setExpert] = useState("");
  const [busy, setBusy] = useState(false);
  const typed = text.trim();
  const price = +en(text).replace(/\D/g, "");
  const land = resolveLand(v, c.land);
  const pro = isPro(c);
  const experts = staff.filter((s) => s.role === "EXPERT" && s.active);
  const send = async (a: CaseAction, said: string) => { setBusy(true); await act(c.id, a, said); setBusy(false); };
  const LABEL: Partial<Record<Case["status"], string>> = { quote: "قیمت به تومان", review: "نام مدرک کم، اگر هست", work: "نظر کارشناس", senior: "ایراد، اگر برمی‌گردد" };
  const label = pro && c.status === "work" ? undefined : LABEL[c.status];
  const docs = Object.entries(c.docs);
  return (
    <Card data-job={c.id}>
      <CardHeader><CardTitle><a href={`#case-${c.id}`} className="flex items-center gap-3 underline-offset-4 hover:underline"><Thumb v={v} c={c} />{serviceOf(c.service).name}</a></CardTitle><CardDescription>{land && landTitle(land)}، پرونده‌ی {fa(c.id)}، {c.client || <bdi>{fa(c.phone)}</bdi>}{c.sample && "، نمونه"}</CardDescription><CardAction><StatusBadge s={c.status} /></CardAction></CardHeader>
      <CardContent className="grid gap-4 empty:hidden">
        {c.status === "work" && c.returned && <Alert variant="destructive"><AlertTitle>برای اصلاح برگشته</AlertTitle><AlertDescription>{c.returned}</AlertDescription></Alert>}
        {["quote", "review"].includes(c.status) && docs.length > 0 && <ul className="grid gap-2.5 rounded-md bg-muted p-4 text-sm">{docs.map(([k, d]) => <li key={k} className="grid min-w-0 gap-0.5"><span>{k}</span><DocLink d={d} /></li>)}</ul>}
        {c.status === "senior" && <blockquote className="rounded-md bg-muted p-4 text-sm leading-6">{c.opinion}</blockquote>}
        {c.status === "offices" && <p className="text-sm text-muted-foreground">{serviceOf(c.service).offices.join("، ")}</p>}
        {pro && c.status === "work" && <p className="text-sm text-muted-foreground">گزارش پرو ده بخش دارد. آن‌چه نقشه می‌داند از پیش نوشته شده است.</p>}
        {pro && c.status === "senior" && <Field><FieldLabel htmlFor={`final-${c.id}`}>نام و تخصص تأییدکننده‌ی نهایی</FieldLabel><Input id={`final-${c.id}`} value={name} onChange={(e) => setName(e.target.value)} /></Field>}
        {c.status === "assign" && <Field><FieldTitle>کارشناس پرونده</FieldTitle>{experts.length
          ? <ToggleGroup type="single" variant="outline" spacing={2} value={expert} onValueChange={setExpert} aria-label="کارشناس پرونده" className="flex-wrap">{experts.map((s) => <ToggleGroupItem key={s.id} value={s.id} className="px-3">{s.name || fa(s.phone)}</ToggleGroupItem>)}</ToggleGroup>
          : <p className="text-sm text-muted-foreground">کارشناس فعالی نیست. از بخش «همکاران» یکی اضافه کنید.</p>}</Field>}
        {label && <Field><FieldLabel htmlFor={`job-${c.id}`}>{label}</FieldLabel>{c.status === "work" ? <Textarea id={`job-${c.id}`} rows={4} value={text} onChange={(e) => setText(e.target.value)} /> : <Input id={`job-${c.id}`} value={text} inputMode={c.status === "quote" ? "numeric" : undefined} onChange={(e) => setText(e.target.value)} />}{c.status === "quote" && price > 0 && <p className="text-sm text-muted-foreground">{toman(price)}</p>}</Field>}
      </CardContent>
      <CardFooter className="flex-wrap gap-2">
        {c.status === "quote" && <Button disabled={busy || price < 1000} onClick={() => send({ type: "quote", price }, "قیمت اعلام شد")}>اعلام قیمت</Button>}
        {c.status === "assign" && <Button disabled={busy || !expert} onClick={() => send({ type: "assign", expertId: expert }, "پرونده ارجاع شد")}>ارجاع پرونده</Button>}
        {c.status === "review" && <><Button disabled={busy} onClick={() => send({ type: "docsOk" }, "کارشناسی شروع شد")}>مدارک کافی است</Button><Button variant="outline" disabled={busy || !typed} onClick={() => send({ type: "askDocs", ask: typed }, "مدرک خواسته شد")}>درخواست مدرک</Button></>}
        {pro && c.status === "work" && <Button asChild><a href={`#pro-${c.id}`}><FileText />تکمیل گزارش پرو<NewDot id="pro" /></a></Button>}
        {!pro && c.status === "work" && <Button disabled={busy || !typed} onClick={() => send({ type: "submit", opinion: typed }, "برای کارشناس ارشد فرستاده شد")}>فرستادن برای کارشناس ارشد</Button>}
        {c.status === "senior" && <>{pro && <Button asChild variant="outline"><a href={`#pro-${c.id}`}><FileText />دیدن گزارش</a></Button>}<Button disabled={busy || (pro && !name.trim())} onClick={() => send({ type: "approve", final: pro ? name.trim() : undefined }, "گزارش تأیید شد")}>تأیید گزارش</Button><Button variant="outline" disabled={busy || !typed} onClick={() => send({ type: "return", reason: typed }, "برای اصلاح برگشت")}>برگشت برای اصلاح</Button></>}
        {c.status === "offices" && <Button disabled={busy} onClick={() => send({ type: "officesDone" }, "پاسخ اداره‌ها ثبت شد")}>پاسخ اداره‌ها رسید</Button>}
        {c.status === "report" && <Button disabled={busy} onClick={() => send({ type: "deliver" }, "گزارش صادر شد")}>صدور گزارش و کد رهگیری</Button>}
      </CardFooter>
    </Card>
  );
}

/** Zamina's team: who has which role, and who may still come in. */
function Team({ me }: { me: Me }) {
  const { staff } = useStore();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState<Role>("EXPERT");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const run = async (method: string, data: unknown, said: string) => {
    setBusy(true); setError("");
    try { await call("staff", method, data); await refresh(); toast.success(said); return true; } catch (e) { setError((e as Error).message); return false; } finally { setBusy(false); }
  };
  const add = async (e: FormEvent) => { e.preventDefault(); if (await run("POST", { name, phone, role }, `${name.trim()} ذخیره شد`)) { setName(""); setPhone(""); } };
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[1fr_22rem]">
      <ItemGroup className="overflow-hidden rounded-lg border bg-card *:not-last:border-b-border">{staff.map((s) => (
        <Item key={s.id} className="rounded-none">
          <ItemContent className="min-w-0"><ItemTitle>{s.name || "بدون نام"}{!s.active && <Badge variant="outline">غیرفعال</Badge>}</ItemTitle><ItemDescription>{ROLE_LABEL[s.role]}، <bdi>{fa(s.phone)}</bdi></ItemDescription></ItemContent>
          {s.id !== me.id && <ItemActions><Button size="sm" variant="outline" disabled={busy} onClick={() => run("PATCH", { id: s.id, active: !s.active }, s.active ? "حساب غیرفعال شد" : "حساب فعال شد")}>{s.active ? "غیرفعال کردن" : "فعال کردن"}</Button></ItemActions>}
        </Item>
      ))}</ItemGroup>
      <Card><CardHeader><CardTitle>افزودن همکار یا تغییر نقش</CardTitle><CardDescription>همکار با همین شماره وارد می‌شود.</CardDescription></CardHeader><CardContent>
        <form onSubmit={add}><FieldGroup className="gap-5">
          <Field><FieldLabel htmlFor="staff-name">نام و نام خانوادگی</FieldLabel><Input id="staff-name" required minLength={2} maxLength={80} value={name} onChange={(e) => setName(e.target.value)} /></Field>
          <Field><FieldLabel htmlFor="staff-phone">موبایل</FieldLabel><Input id="staff-phone" type="tel" dir="ltr" required value={phone} onChange={(e) => setPhone(e.target.value)} /></Field>
          <Field><FieldTitle>نقش</FieldTitle><ToggleGroup type="single" variant="outline" spacing={2} value={role} onValueChange={(r) => r && setRole(r as Role)} aria-label="نقش" className="flex-wrap">{ROLES.map((r) => <ToggleGroupItem key={r} value={r} className="px-3">{ROLE_LABEL[r]}</ToggleGroupItem>)}</ToggleGroup></Field>
          {error && <FieldError>{error}</FieldError>}
          <Button type="submit" disabled={busy}>ذخیره</Button>
        </FieldGroup></form>
      </CardContent></Card>
    </div>
  );
}
