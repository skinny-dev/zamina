import { useMemo, useState } from "react";
import { ArrowRight, ClipboardCheck, FileCheck2, Files, LayoutList, LoaderCircle, Map as MapIcon, MapPin, PenTool, Upload, UserRound } from "lucide-react";
import { fa, landTitle, num, resolveLand, type Hit, type Village } from "@/studio/land";
import { ACCEPT, SERVICES, serviceOf } from "@/studio/flow";
import { CLIENTS } from "@/studio/pro";
import { send, setDoc, setDraft, upload, useStore } from "@/studio/store";
import { NewDot, Page, Plot, Rows, SearchBox } from "@/studio/components/land";
import { Login } from "@/studio/components/login";
import { Rail, type Stop } from "@/studio/components/rail";
import { Button, NextButton } from "@/studio/components/ui/button";
import { Card, CardContent } from "@/studio/components/ui/card";
import { Checkbox } from "@/studio/components/ui/checkbox";
import { Field, FieldContent, FieldDescription, FieldLabel, FieldLegend, FieldSet, FieldTitle } from "@/studio/components/ui/field";
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemMedia, ItemTitle } from "@/studio/components/ui/item";
import { RadioGroup, RadioGroupItem } from "@/studio/components/ui/radio-group";
import { ToggleGroup, ToggleGroupItem } from "@/studio/components/ui/toggle-group";
import { Textarea } from "@/studio/components/ui/textarea";

const STEPS = ["ورود", "خدمت", "زمین", "مدارک", "بازبینی"];

export function Order({ v }: { v: Village }) {
  const { draft: d, me } = useStore();
  const [busy, setBusy] = useState(false);
  const stage = me ? Math.max(1, d.stage) : 0;
  const land = useMemo(() => (d.land ? resolveLand(v, d.land) : null), [v, d.land]);
  const service = serviceOf(d.service);
  const isProService = service.id === "buy"; // the pro report says who asked for it
  const missing = service.must.filter((m) => !d.docs[m]);
  const parts = service.parts?.filter((x) => d.parts.includes(x));
  const docsBy = (have: string) => num([...service.must, ...service.may].filter((k) => d.docs[k]?.have === have).length);
  const [miss, setMiss] = useState(""); // what stops the step from going on, said beside the buttons
  const go = (n: number) => { setMiss(""); setDraft({ stage: n }); };
  /** The buttons are never dead: a step that is not done says what is left and goes to it. */
  const stop = (why: string, id: string) => { setMiss(why); const e = document.getElementById(id); e?.focus({ preventScroll: true }); e?.closest("[data-slot=item], form")?.scrollIntoView({ block: "center" }); };
  const needLand = () => stop("اول زمین را مشخص کنید: شماره‌ی قطعه را جستجو کنید یا از نقشه انتخابش کنید.", "order-search");

  const submit = async () => {
    if (busy) return;
    if (!land) return go(2);
    if (missing.length) return go(3);
    setBusy(true);
    const c = await send();
    setBusy(false);
    if (c) location.hash = `case-${c.id}`;
  };
  const foot = (n: number, next = () => go(n + 1)) => (
    <div className="mt-6 grid gap-3 max-md:sticky max-md:bottom-[calc(3.75rem+env(safe-area-inset-bottom))] max-md:z-10 max-md:-mx-4 max-md:border-t max-md:bg-surface max-md:px-4 max-md:py-3">
      <p role="alert" className="text-sm font-semibold text-destructive empty:hidden">{miss}</p>
      <div className="flex items-center justify-between gap-2">
        {n > 1 ? <Button variant="outline" className="h-11" aria-label={`برگشت به ${STEPS[n - 1]}`} onClick={() => go(n - 1)}><ArrowRight /><span>برگشت<span className="max-sm:hidden"> به {STEPS[n - 1]}</span></span></Button> : <span className="max-md:hidden" />}
        <NextButton className="max-md:flex-1" aria-disabled={busy} onClick={next}>{busy && <LoaderCircle className="animate-spin" />}{n < 4 ? `ادامه به ${STEPS[n + 1]}` : "ثبت درخواست"}</NextButton>
      </div>
    </div>
  );
  const stops: Stop[] = [
    { icon: UserRound, title: "ورود", text: me ? <bdi>{fa(me.phone)}</bdi> : "با شماره‌ی موبایل و یک کد." },
    { icon: LayoutList, title: stage > 1 ? service.name : "خدمت را انتخاب کنید", text: stage > 1 ? service.sla : "بعد از ثبت هم می‌توانید برای همین زمین خدمت دیگری بگیرید.", onOpen: () => go(1) },
    { icon: MapPin, title: stage > 2 && land ? landTitle(land) : "زمین را مشخص کنید", text: stage > 2 && land ? `${num(land.area)} متر مربع` : "جستجو کنید یا از نقشه انتخاب کنید. انتخابتان به همین‌جا برمی‌گردد.", onOpen: () => go(2) },
    { icon: Files, title: `مدارک ${service.name}`, text: stage > 3 ? `${docsBy("yes")} مورد از شما، ${docsBy("zamina")} مورد به عهده‌ی زمینا` : "هر مدرکی را ندارید، تهیه‌اش را به زمینا بسپارید.", onOpen: () => go(3) },
    { icon: ClipboardCheck, title: "بازبینی درخواست", text: service.free ? "بررسی رایگان بلافاصله آماده می‌شود." : "پس از غربالگری، زمینا قیمت را اعلام می‌کند." },
  ];

  return (
    <Page icon={MapPin} title={<span className="flex items-center gap-1.5">ثبت زمین<NewDot id="order" /></span>} text="ثبت درخواست رایگان است و تا قیمت را تأیید نکنید پرداختی ندارد.">
      <div className={"grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-10 2xl:grid-cols-[minmax(0,1fr)_26rem]"}>
        <Rail follow stops={stops} now={stage}>
          {stage === 0 && <Login level={3} />}
            {stage === 1 && (
              <>
                <div>
                  <RadioGroup aria-label="خدمت" value={d.service} onValueChange={(x) => setDraft({ service: x })} className="gap-6">
                    {[...new Set(SERVICES.map((s) => s.group))].map((g) => (
                      <FieldSet key={g} className="gap-2">
                        <FieldLegend variant="label" className="mb-2 text-muted-foreground">{g}</FieldLegend>
                        <div className="grid gap-2 sm:grid-cols-2">
                          {SERVICES.filter((s) => s.group === g).map((s) => (
                            <FieldLabel key={s.id} htmlFor={`s-${s.id}`} className="last:odd:col-span-full"><Field orientation="horizontal" className="p-3!"><FieldContent><FieldTitle>{s.name}</FieldTitle><FieldDescription className="text-xs">{s.sla}</FieldDescription></FieldContent><RadioGroupItem value={s.id} id={`s-${s.id}`} aria-label={`${s.name}، ${s.sla}`} /></Field></FieldLabel>
                          ))}
                        </div>
                      </FieldSet>
                    ))}
                  </RadioGroup>
                  {service.parts && (
                    <FieldSet className="mt-6 gap-2 border-t pt-6">
                      <FieldLegend variant="label" className="float-start mb-2 flex items-center gap-1.5">کمک‌های {service.name}<NewDot id="parts" /></FieldLegend>
                      <div className="grid gap-2">{service.parts.map((x, i) => (
                        <FieldLabel key={x} htmlFor={`part-${i}`}><Field orientation="horizontal" className="p-3!"><Checkbox id={`part-${i}`} aria-label={x} checked={d.parts.includes(x)} onCheckedChange={() => setDraft({ parts: d.parts.includes(x) ? d.parts.filter((y) => y !== x) : [...d.parts, x] })} /><FieldTitle>{x}</FieldTitle></Field></FieldLabel>
                      ))}</div>
                    </FieldSet>
                  )}
                </div>
                {foot(1)}
              </>
            )}
            {stage === 2 && (
              <>
                <div className="grid gap-4">
                  <SearchBox v={v} id="order-search" hint="شماره‌ی قطعه یا مختصات" onPick={(h: Hit) => { setMiss(""); if (h.code) setDraft({ land: { code: h.code } }); else location.hash = `map-${Math.round(h.x)}x${Math.round(h.y)}`; }} />
                  <div className="flex flex-wrap gap-2"><Button asChild variant="outline"><a href="#map"><MapIcon />انتخاب از نقشه</a></Button><Button asChild variant="outline"><a href="#map-draw"><PenTool />رسم محدوده<NewDot id="draw" /></a></Button></div>
                  <div role="status">{land && <Item variant="outline"><span className="sr-only">زمین انتخاب‌شده: </span><ItemMedia variant="icon"><MapPin /></ItemMedia><ItemContent><ItemTitle>{landTitle(land)}</ItemTitle><ItemDescription>{num(land.area)} متر مربع{land.nb && `، ${land.nb}`}</ItemDescription></ItemContent></Item>}</div>
                </div>
                {foot(2, () => (land ? go(3) : needLand()))}
              </>
            )}
            {stage === 3 && (
              <>
                <div className="grid gap-6"><p className="text-sm leading-6 text-muted-foreground">هر فایل تا ۲۰ مگابایت؛ فقط شما و کارشناسان پرونده آن را می‌بینید.</p>
                  {isProService && <Field><FieldTitle>نقش شما در معامله<NewDot id="pro" /></FieldTitle><ToggleGroup type="single" variant="outline" value={d.role} onValueChange={(role) => role && setDraft({ role })} aria-label="نقش شما در معامله">{CLIENTS.map((x) => <ToggleGroupItem key={x} value={x} className="px-4">{x}</ToggleGroupItem>)}</ToggleGroup></Field>}
                  <Docs title="الزامی" names={service.must} lacking={!!miss} onDone={() => setMiss("")} />
                  <Docs title="اختیاری" names={service.may} />
                  <Field><FieldLabel htmlFor="note">توضیح برای کارشناس</FieldLabel><Textarea id="note" rows={3} value={d.note} onChange={(e) => setDraft({ note: e.target.value })} /></Field>
                </div>
                {foot(3, () => (missing.length ? stop(`برای ادامه ${num(missing.length)} مدرک مانده: ${missing.join("، ")}. فایلش را بگذارید یا «زمینا تهیه کند» را بزنید.`, `doc-${missing[0]}`) : go(4)))}
              </>
            )}
            {stage === 4 && (
              <>
                <div className="rounded-lg border bg-card p-5"><Rows rows={[
                  ["خدمت", service.name], ...(service.parts ? [["کمک‌ها", parts?.join("، ") || "انتخاب نشده"] as [string, string]] : []), ["زمان انجام", service.sla], ["زمین", land ? landTitle(land) : "انتخاب نشده"],
                  ["موبایل", <bdi>{fa(me!.phone)}</bdi>], ["مدارک شما", `${docsBy("yes")} مورد`], ["به عهده‌ی زمینا", `${docsBy("zamina")} مورد`],
                ]} /></div>
                {foot(4, submit)}
              </>
            )}
          </Rail>
          <Card className="gap-4 overflow-hidden pt-0 lg:sticky lg:top-20 max-lg:order-first max-lg:hidden">
            {land ? <Plot v={v} land={land} wide={1.3} className="rounded-none" /> : <div className="grid h-28 place-items-center bg-muted text-sm text-muted-foreground">هنوز زمینی انتخاب نشده</div>}
            <CardContent><Rows rows={[["زمین", land ? landTitle(land) : "انتخاب نشده"], ["مساحت", land ? `${num(land.area)} متر مربع` : "—"], ["خدمت", service.name], ["زمان", service.sla]]} /></CardContent>
          </Card>
      </div>
    </Page>
  );
}

function Docs({ title, names, lacking = false, onDone }: { title: string; names: string[]; /** Marks what is left. */ lacking?: boolean; onDone?: () => void }) {
  const { draft } = useStore();
  const [sending, setSending] = useState<string[]>([]);
  const [said, setSaid] = useState("");
  if (!names.length) return null;
  const pick = async (name: string, file: File) => {
    setSending((s) => [...s, name]);
    const saved = await upload(file);
    setSending((s) => s.filter((x) => x !== name));
    if (saved) { setDoc(name, { have: "yes", file: saved.name, id: saved.id }); setSaid(`فایل ${name} ثبت شد.`); onDone?.(); }
  };
  return (
    <section className="grid gap-2" aria-label={`مدارک ${title}`}>
      <p role="status" className="sr-only">{said}</p>
      <h3 className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground">{title}<NewDot id="files" /></h3>
      <ItemGroup className="rounded-md border bg-card *:not-last:border-b-border">
        {names.map((name) => {
          const x = draft.docs[name];
          const wait = sending.includes(name);
          return (
            <Item key={name} size="sm" className="rounded-none">
              <ItemContent className="min-w-40"><ItemTitle>{name}</ItemTitle>{x ? <ItemDescription>{x.have === "yes" ? x.file : "زمینا تهیه می‌کند"}</ItemDescription> : lacking && <ItemDescription className="font-semibold text-destructive">هنوز مانده</ItemDescription>}</ItemContent>
              <ItemActions className="max-sm:basis-full">
                <Button asChild size="sm" variant={x?.have === "yes" ? "default" : "outline"} className="relative max-sm:flex-1 focus-within:ring-3 focus-within:ring-ring">
                  <label>{wait ? <LoaderCircle className="animate-spin" /> : x?.have === "yes" ? <FileCheck2 /> : <Upload />}{wait ? "در حال فرستادن" : x?.have === "yes" ? "تغییر فایل" : "بارگذاری"}<input type="file" accept={ACCEPT} disabled={wait} id={`doc-${name}`} aria-label={`${x?.have === "yes" ? "تغییر فایل" : "بارگذاری"} ${name}`} className="absolute inset-0 w-full cursor-pointer opacity-0" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void pick(name, f); }} /></label>
                </Button>
                <Button size="sm" className="max-sm:flex-1" variant={x?.have === "zamina" ? "default" : "outline"} aria-label={`زمینا تهیه کند، ${name}`} aria-pressed={x?.have === "zamina"} disabled={wait} onClick={() => { setDoc(name, x?.have === "zamina" ? undefined : { have: "zamina" }); onDone?.(); }}>زمینا تهیه کند</Button>
              </ItemActions>
            </Item>
          );
        })}
      </ItemGroup>
    </section>
  );
}
