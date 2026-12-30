import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, Bookmark, CreditCard, FileCheck2, Files, FileText, FolderOpen, LayoutList, LogOut, MapPin, MessageSquare, UserRound, type LucideIcon } from "lucide-react";
import { toast } from "sonner";
import { analyse, fa, landTitle, num, resolveLand, type LandRef, type Village } from "@/studio/land";
import { paidAt, reportOf, serviceOf, STATUS, type Case } from "@/studio/flow";
import { VERDICT } from "@/studio/pro";
import { accountOf, logout, messagesOf, myCases, sameLand, setAccount, setDraft, toggleSaved, unread, useStore } from "@/studio/store";
import { cn } from "@/studio/lib/utils";
import { Count, date, NewDot, Page, Plot, Rows, toman } from "@/studio/components/land";
import { Login } from "@/studio/components/login";
import { DocLink, nameOf, StatusBadge, Thumb } from "@/studio/pages/Cases";
import { Badge } from "@/studio/components/ui/badge";
import { Button } from "@/studio/components/ui/button";
import { Card, CardAction, CardContent, CardFooter, CardHeader, CardTitle } from "@/studio/components/ui/card";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/studio/components/ui/empty";
import { Field, FieldContent, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/studio/components/ui/field";
import { Input } from "@/studio/components/ui/input";
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemMedia, ItemTitle } from "@/studio/components/ui/item";
import { Switch } from "@/studio/components/ui/switch";

const SECTIONS: [id: string, href: string, label: string, icon: LucideIcon][] = [
  ["", "account", "خلاصه", LayoutList], ["cases", "cases", "پرونده‌ها", FolderOpen], ["lands", "account-lands", "زمین‌ها", MapPin], ["reports", "account-reports", "گزارش‌ها", FileText],
  ["payments", "account-payments", "پرداخت‌ها", CreditCard], ["docs", "account-docs", "مدارک", Files], ["messages", "account-messages", "پیام‌ها", MessageSquare], ["profile", "account-profile", "پروفایل", UserRound],
];

/** Everything behind the login: the section list beside the page on wide screens, above it on small ones. */
export function Shell({ at, children }: { at: string; children: React.ReactNode }) {
  const store = useStore();
  const news = unread(store);
  const row = useRef<HTMLElement>(null);
  const verified = !!store.me;
  const phone = store.me?.phone ?? "";
  useEffect(() => { row.current?.querySelector("[aria-current]")?.scrollIntoView({ block: "nearest", inline: "center" }); }, [at, verified]);
  if (!verified) return <Page icon={UserRound} title="زمینای من" className="max-w-3xl 2xl:max-w-3xl" text="پرونده‌ها، زمین‌ها، گزارش‌ها و پرداخت‌هایتان با شماره‌ی موبایل نگه داشته می‌شود."><Login /></Page>;
  const leave = async () => { if (await logout()) { location.hash = "home"; toast("از حساب خارج شدید"); } };
  return (
    <div className="mx-auto grid w-full max-w-7xl 2xl:max-w-[96rem] gap-6 px-4 py-6 md:px-6 lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-10 lg:py-10">
      <aside className="min-w-0 lg:sticky lg:top-24 lg:self-start">
        <div className="mb-4 hidden px-3 lg:grid"><span className="truncate font-semibold">{accountOf(store).name || "زمینای من"}</span><span className="text-sm text-muted-foreground"><bdi>{fa(phone)}</bdi></span></div>
        <nav ref={row} aria-label="بخش‌های حساب" className="-mx-4 flex gap-1 overflow-x-auto px-4 [scrollbar-width:none] md:-mx-6 md:px-6 lg:mx-0 lg:grid lg:px-0">
          {SECTIONS.map(([id, href, label, Icon]) => (
            <Button key={href} asChild size="sm" variant="ghost" className={cn("shrink-0 text-muted-foreground lg:h-9 lg:justify-start", at === id && "bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground")}>
              <a href={`#${href}`} aria-current={at === id ? "page" : undefined}><Icon />{label}{id === "messages" && <Count n={news} />}{id === "reports" && <NewDot id="pro" />}</a>
            </Button>
          ))}
          <Button size="sm" variant="ghost" className="hidden text-muted-foreground lg:mt-2 lg:flex lg:h-9 lg:justify-start" onClick={leave}><LogOut />خروج</Button>
        </nav>
      </aside>
      <div className="min-w-0 [&>[data-page]]:max-w-none! [&>[data-page]]:p-0">{children}</div>
    </div>
  );
}

export function AccountPage({ v, at, invoice }: { v: Village; at: string; invoice: string }) {
  const known = SECTIONS.some(([id]) => id === at) ? at : "";
  return (
    <Shell at={known}>
      {invoice ? <Invoice v={v} id={invoice} /> : known === "lands" ? <Lands v={v} /> : known === "reports" ? <Reports v={v} /> : known === "payments" ? <Payments v={v} />
        : known === "docs" ? <Documents v={v} /> : known === "messages" ? <Messages v={v} /> : known === "profile" ? <Profile /> : <Summary v={v} />}
    </Shell>
  );
}

const None = ({ icon: Icon, title, text, children }: { icon: LucideIcon; title: string; text: string; children?: React.ReactNode }) => (
  <Empty className="border border-dashed bg-card"><EmptyHeader><EmptyMedia variant="icon"><Icon /></EmptyMedia><EmptyTitle>{title}</EmptyTitle><EmptyDescription>{text}</EmptyDescription></EmptyHeader>{children && <EmptyContent>{children}</EmptyContent>}</Empty>
);
const Sample = ({ c }: { c: Case }) => (c.sample ? <Badge variant="outline">نمونه</Badge> : null);
const List = ({ children }: { children: React.ReactNode }) => <ItemGroup className="overflow-hidden rounded-lg border bg-card *:not-last:border-b-border">{children}</ItemGroup>;

/** One line about a case: the land's picture, what it is, and where it leads. */
const Line = ({ v, c, href, title, text, end }: { v: Village; c: Case; href: string; title: React.ReactNode; text: React.ReactNode; end?: React.ReactNode }) => (
  <Item asChild className="rounded-none"><a href={href}>
    <ItemMedia><Thumb v={v} c={c} /></ItemMedia>
    <ItemContent className="min-w-0"><ItemTitle>{title}<Sample c={c} /></ItemTitle><ItemDescription>{text}</ItemDescription></ItemContent>
    <ItemActions>{end}<ArrowLeft className="size-4 text-muted-foreground" /></ItemActions>
  </a></Item>
);
const caseText = (v: Village, c: Case) => `${nameOf(v, c)}، پرونده‌ی ${fa(c.id)}`;

function Summary({ v }: { v: Village }) {
  const store = useStore();
  const cases = myCases(store);
  const { name } = accountOf(store);
  const waiting = cases.filter((c) => STATUS[c.status].turn === "customer");
  const running = cases.filter((c) => !["customer", null].includes(STATUS[c.status].turn));
  const messages = messagesOf(store).slice(0, 4);
  return (
    <Page icon={LayoutList} title={name ? `سلام ${name}` : "زمینای من"} text={waiting.length ? `${num(waiting.length)} پرونده منتظر شماست.` : "کاری منتظر شما نیست."} action={!name && <Button asChild size="sm" variant="outline"><a href="#account-profile">نوشتن نام</a></Button>}>
      {waiting.length > 0 && <section className="grid gap-3"><h2 className="font-semibold">نوبت شماست</h2>
        <List>{waiting.map((c) => <Line key={c.id} v={v} c={c} href={`#case-${c.id}`} title={STATUS[c.status].label} text={`${serviceOf(c.service).name}، ${nameOf(v, c)}`} />)}</List></section>}
      <div className="grid items-start gap-6 xl:grid-cols-2">
        <section className="grid gap-3"><h2 className="font-semibold">نزد زمینا</h2>
          {running.length ? <List>{running.map((c) => <Line key={c.id} v={v} c={c} href={`#case-${c.id}`} title={serviceOf(c.service).name} text={STATUS[c.status].label} />)}</List>
            : <p className="text-sm text-muted-foreground">پرونده‌ای در دست بررسی نیست.</p>}</section>
        <section className="grid gap-3"><div className="flex items-center justify-between"><h2 className="font-semibold">آخرین پیام‌ها</h2><Button asChild size="sm" variant="link" className="px-0"><a href="#account-messages">همه</a></Button></div>
          {messages.length ? <List>{messages.map((m) => (
            <Item key={m.case.id + m.at} asChild size="sm" className="rounded-none"><a href={`#case-${m.case.id}`}><ItemContent className="min-w-0"><ItemTitle>{m.text}</ItemTitle><ItemDescription>پرونده‌ی {fa(m.case.id)}، {date(m.at)}</ItemDescription></ItemContent></a></Item>
          ))}</List> : <p className="text-sm text-muted-foreground">هنوز پیامی نیامده است.</p>}</section>
      </div>
    </Page>
  );
}

function Lands({ v }: { v: Village }) {
  const store = useStore();
  const { saved } = accountOf(store);
  const cases = myCases(store);
  const rows = useMemo(() => {
    const refs: LandRef[] = [...saved];
    for (const c of cases) if (!refs.some((r) => sameLand(r, c.land))) refs.push(c.land);
    return refs.flatMap((ref) => { const land = resolveLand(v, ref); return land ? [{ ref, land, flags: analyse(v, land).checks.filter((x) => x.tone === "look" || x.tone === "stop").length }] : []; });
  }, [v, saved, store.cases, store.me!.phone]);
  return (
    <Page icon={MapPin} title="زمین‌ها" text="زمین‌هایی که ذخیره کرده‌اید یا برایشان پرونده دارید." action={<Button asChild size="sm" variant="outline"><a href="#map"><MapPin />پیدا کردن زمین</a></Button>}>
      {!rows.length && <None icon={Bookmark} title="هنوز زمینی ندارید" text="زمینی را روی نقشه باز کنید و نشان ذخیره را بزنید."><Button asChild><a href="#map">رفتن به نقشه</a></Button></None>}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{rows.map(({ ref, land, flags }) => {
        const own = cases.filter((c) => sameLand(c.land, ref));
        const kept = saved.some((x) => sameLand(x, ref));
        return (
          <Card key={JSON.stringify(ref)} data-land className="gap-4 overflow-hidden pt-0 pb-4">
            <Plot v={v} land={land} wide={1.8} className="rounded-none" />
            <CardHeader className="px-4"><CardTitle>{landTitle(land)}</CardTitle><p className="text-sm text-muted-foreground">{num(land.area)} متر مربع{land.nb && `، ${land.nb}`}</p>
              <CardAction><Button size="icon" variant="ghost" aria-pressed={kept} aria-label={kept ? `حذف ${landTitle(land)} از ذخیره‌ها` : `ذخیره‌ی ${landTitle(land)}`} onClick={() => toggleSaved(ref)}><Bookmark className={cn(kept && "fill-current")} /></Button></CardAction></CardHeader>
            <CardContent className="grid gap-2 px-4 text-sm">
              <p>{!land.known ? "از این زمین داده نداریم" : flags ? `${num(flags)} مورد برای پیگیری در بررسی اولیه` : "بررسی اولیه بدون هشدار"}</p>
              {own.map((c) => <a key={c.id} href={`#case-${c.id}`} className="flex flex-wrap items-center gap-2 text-muted-foreground underline-offset-4 hover:underline">پرونده‌ی {fa(c.id)}<StatusBadge s={c.status} /><Sample c={c} /></a>)}
            </CardContent>
            <CardFooter className="mt-auto gap-2 px-4">
              <Button size="sm" className="flex-1" onClick={() => { setDraft({ land: ref, stage: 1 }); location.hash = "order"; }}>ثبت درخواست</Button>
              {!land.drawn && <Button asChild size="sm" variant="outline"><a href={`#p-${land.code}`}>روی نقشه</a></Button>}
            </CardFooter>
          </Card>
        );
      })}</div>
    </Page>
  );
}

function Reports({ v }: { v: Village }) {
  const cases = myCases(useStore()).filter(reportOf);
  return (
    <Page icon={FileText} title="گزارش‌ها" text="گزارش نهایی کد رهگیری دارد و هر کسی می‌تواند اصالتش را استعلام کند.">
      {cases.length ? <List>{cases.map((c) => {
        const final = reportOf(c) === "final";
        return <Line key={c.id} v={v} c={c} href={`#report-${c.id}`} title={c.pro && final ? "گزارش پرو" : final ? "گزارش کارشناسی" : "گزارش رایگان"} end={final && c.pro?.verdict && <Badge variant="secondary" className="max-sm:hidden">{VERDICT[c.pro.verdict]}</Badge>} text={<>{caseText(v, c)}{final && <>، کد <bdi>{c.track}</bdi></>}</>} />;
      })}</List> : <None icon={FileText} title="هنوز گزارشی ندارید" text="ارزیابی پیش از خرید بلافاصله یک گزارش رایگان می‌دهد."><Button asChild><a href="#order">ثبت زمین</a></Button></None>}
    </Page>
  );
}

function Payments({ v }: { v: Village }) {
  const store = useStore();
  const cases = myCases(store);
  const due = cases.filter((c) => c.status === "pay");
  const paid = cases.filter(paidAt).sort((a, b) => paidAt(b)! - paidAt(a)!);
  return (
    <Page icon={CreditCard} title="پرداخت‌ها و فاکتورها" text={store.local ? "درگاه نمایشی است و پولی جابه‌جا نمی‌شود." : undefined}>
      {due.length > 0 && <section className="grid gap-3"><h2 className="font-semibold">در انتظار پرداخت</h2><List>{due.map((c) => <Line key={c.id} v={v} c={c} href={`#case-${c.id}`} title={toman(c.price!)} text={`${serviceOf(c.service).name}، ${caseText(v, c)}`} end={<Badge>پرداخت</Badge>} />)}</List></section>}
      {paid.length > 0 && <section className="grid gap-3"><h2 className="font-semibold">پرداخت‌شده</h2><List>{paid.map((c) => <Line key={c.id} v={v} c={c} href={`#invoice-${c.id}`} title={toman(c.price!)} text={`${serviceOf(c.service).name}، پرونده‌ی ${fa(c.id)}، ${date(paidAt(c)!)}`} />)}</List></section>}
      {!due.length && !paid.length && <None icon={CreditCard} title="پرداختی ندارید" text="بعد از تأیید قیمت هر پرونده، پرداخت و فاکتورش این‌جا می‌آید." />}
    </Page>
  );
}

function Invoice({ v, id }: { v: Village; id: string }) {
  const store = useStore();
  const c = myCases(store).find((x) => x.id === id);
  const at = c && paidAt(c);
  if (!c || !at) return <Page title="این فاکتور پیدا نشد"><Button asChild className="w-fit"><a href="#account-payments">همه‌ی پرداخت‌ها</a></Button></Page>;
  return (
    <Page icon={CreditCard} title={`فاکتور پرونده‌ی ${fa(c.id)}`} text={`${date(at)}${c.sample ? "، نمونه" : ""}`} action={<Button asChild size="sm" variant="outline"><a href="#account-payments">همه‌ی پرداخت‌ها</a></Button>}>
      <Card className="max-w-xl">
        <CardHeader><img src="/logo-light.svg" alt="زمینا" className="h-7 dark:hidden" /><img src="/logo-dark.svg" alt="زمینا" className="hidden h-7 dark:block" /><CardAction><Badge variant="secondary">پرداخت‌شده</Badge></CardAction></CardHeader>
        <CardContent className="grid gap-5">
          <Rows rows={[["خریدار", accountOf(store).name || "نام ثبت نشده"], ["موبایل", <bdi>{fa(c.phone)}</bdi>], ["خدمت", serviceOf(c.service).name], ["زمین", nameOf(v, c)], ...(c.parts?.length ? [["کمک‌ها", c.parts.join("، ")] as [string, string]] : [])]} />
          <div className="flex items-baseline justify-between border-t pt-5"><span className="text-muted-foreground">مبلغ</span><span className="text-2xl font-bold tracking-tight">{toman(c.price!)}</span></div>
          <p className="text-sm text-muted-foreground">این فاکتور نمایشی است و ارزش مالی ندارد.</p>
        </CardContent>
        <CardFooter><Button asChild variant="outline"><a href={`#case-${c.id}`}>باز کردن پرونده</a></Button></CardFooter>
      </Card>
    </Page>
  );
}

function Documents({ v }: { v: Village }) {
  const groups = myCases(useStore()).map((c) => ({
    c,
    docs: [
      ...Object.entries(c.docs).map(([name, d]) => ({ name, d })),
    ],
  })).filter((g) => g.docs.length || g.c.status === "docs");
  return (
    <Page icon={Files} title="مدارک" text="مدارک هر پرونده و آن‌چه زمینا تهیه می‌کند.">
      {!groups.length && <None icon={Files} title="هنوز مدرکی ندارید" text="مدارکی که موقع ثبت درخواست می‌دهید این‌جا جمع می‌شود." />}
      {groups.map(({ c, docs }) => (
        <section key={c.id} className="grid gap-3">
          <div className="flex flex-wrap items-center gap-2"><h2 className="font-semibold"><a href={`#case-${c.id}`} className="underline-offset-4 hover:underline">{serviceOf(c.service).name}</a></h2><span className="text-sm text-muted-foreground">{caseText(v, c)}</span><Sample c={c} /></div>
          <List>
            {c.status === "docs" && <Item size="sm" className="rounded-none"><ItemContent><ItemTitle>{c.ask}</ItemTitle><ItemDescription>کارشناس این مدرک را خواسته است.</ItemDescription></ItemContent><ItemActions><Button asChild size="sm"><a href={`#case-${c.id}`}>بارگذاری</a></Button></ItemActions></Item>}
            {docs.map((d, i) => (
              <Item key={i} size="sm" className="rounded-none"><ItemMedia>{d.d.have === "yes" ? <FileCheck2 className="size-4 text-ok" /> : <FileText className="size-4 text-muted-foreground" />}</ItemMedia>
                <ItemContent className="min-w-0"><ItemTitle>{d.name}</ItemTitle><DocLink d={d.d} /></ItemContent></Item>
            ))}
          </List>
        </section>
      ))}
    </Page>
  );
}

function Messages({ v }: { v: Village }) {
  const store = useStore();
  const [seen] = useState(accountOf(store).seen); // what was unread stays marked while the page is open
  const newest = messagesOf(store)[0]?.at ?? 0;
  useEffect(() => { if (newest > accountOf(store).seen) void setAccount({ seen: Date.now() }); }, [newest]);
  const messages = messagesOf(store);
  return (
    <Page icon={MessageSquare} title="پیام‌ها" text="خبر قیمت، پرداخت، مدارک و گزارش پرونده‌ها.">
      {messages.length ? <List>{messages.map((m) => (
        <Line key={m.case.id + m.at} v={v} c={m.case} href={`#case-${m.case.id}`} title={<span className={cn(m.at > seen ? "font-bold" : "font-normal")}>{m.text}</span>} text={`${serviceOf(m.case.service).name}، پرونده‌ی ${fa(m.case.id)}، ${date(m.at)}`} end={m.at > seen && <i className="size-2 rounded-full bg-primary" role="img" aria-label="خوانده‌نشده" title="خوانده‌نشده" />} />
      ))}</List> : <None icon={MessageSquare} title="پیامی ندارید" text="با ثبت درخواست، خبر هر مرحله این‌جا می‌آید." />}
    </Page>
  );
}

function Profile() {
  const store = useStore();
  const a = accountOf(store);
  const [form, setForm] = useState({ name: a.name, email: a.email, city: a.city });
  const [error, setError] = useState("");
  const put = (k: keyof typeof form) => ({ value: form[k], onChange: (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value }) });
  const save = async (e: FormEvent) => {
    e.preventDefault();
    const next = { name: form.name.trim(), email: form.email.trim(), city: form.city.trim() };
    if (next.email && !/^\S+@\S+\.\S+$/.test(next.email)) return setError("ایمیل کامل نیست؛ مثل name@example.com بنویسید.");
    setError(""); if (await setAccount(next)) toast.success("پروفایل ذخیره شد");
  };
  return (
    <Page icon={UserRound} title="پروفایل" text="نام شما روی فاکتور می‌آید. اطلاعات با شماره‌ی موبایلتان ذخیره می‌شود و روی هر دستگاهی هست.">
      <Card className="max-w-xl"><CardContent>
        <form onSubmit={save} noValidate><FieldGroup>
          <Field><FieldLabel htmlFor="me-phone">موبایل</FieldLabel><Input id="me-phone" dir="ltr" readOnly value={fa(store.me!.phone)} className="bg-muted" /><FieldDescription>برای تغییر شماره، خارج شوید و با شماره‌ی تازه وارد شوید.</FieldDescription></Field>
          <Field><FieldLabel htmlFor="me-name">نام و نام خانوادگی</FieldLabel><Input id="me-name" autoComplete="name" {...put("name")} /></Field>
          <Field data-invalid={!!error}><FieldLabel htmlFor="me-email">ایمیل (اختیاری)</FieldLabel><Input id="me-email" type="email" dir="ltr" autoComplete="email" aria-invalid={!!error} {...put("email")} />{error && <FieldError>{error}</FieldError>}</Field>
          <Field><FieldLabel htmlFor="me-city">شهر (اختیاری)</FieldLabel><Input id="me-city" autoComplete="address-level2" {...put("city")} /></Field>
          <Button type="submit" className="w-fit">ذخیره</Button>
        </FieldGroup></form>
      </CardContent></Card>
      <Card className="max-w-xl"><CardContent>
        <Field orientation="horizontal"><FieldContent><FieldLabel htmlFor="me-sms">پیامک روند پرونده</FieldLabel><FieldDescription>پیامک هنوز وصل نیست؛ انتخابتان برای آن زمان ذخیره می‌شود.</FieldDescription></FieldContent><Switch id="me-sms" checked={a.sms} onCheckedChange={(sms) => setAccount({ sms })} /></Field>
      </CardContent></Card>
      <Button variant="outline" className="w-fit" onClick={async () => { if (await logout()) { location.hash = "home"; toast("از حساب خارج شدید"); } }}><LogOut />خروج از حساب</Button>
    </Page>
  );
}
