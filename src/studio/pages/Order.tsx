import { useMemo, useState } from "react";
import { ClipboardCheck, FileCheck2, Files, LayoutList, LoaderCircle, Map as MapIcon, MapPin, PenTool, Upload, UserRound } from "lucide-react";
import { fa, landTitle, num, resolveLand, type Hit, type Village } from "@/studio/land";
import { ACCEPT, SERVICES, serviceOf } from "@/studio/flow";
import { CLIENTS } from "@/studio/pro";
import { send, setDoc, setDraft, upload, useStore } from "@/studio/store";
import { cn } from "@/studio/lib/utils";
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
  const go = (n: number) => { setDraft({ stage: n }); scrollTo(0, 0); };

  const submit = async () => {
    setBusy(true);
    const c = await send();
    setBusy(false);
    if (c) location.hash = `case-${c.id}`;
  };
  const foot = (next: React.ReactNode, back?: number) => <div className="mt-6 flex items-center justify-between gap-2">{back ? <Button variant="ghost" onClick={() => go(back)}>برگشت</Button> : <span />}{next}</div>;
  const stops: Stop[] = [
    { icon: UserRound, title: "ورود", text: me ? <bdi>{fa(me.phone)}</bdi> : "با شماره‌ی موبایل و یک کد." },
    { icon: LayoutList, title: stage > 1 ? service.name : "خدمت را انتخاب کنید", text: stage > 1 ? service.sla : "بعد از ثبت هم می‌توانید برای همین زمین خدمت دیگری بگیرید.", onOpen: () => go(1) },
    { icon: MapPin, title: stage > 2 && land ? landTitle(land) : "زمین را مشخص کنید", text: stage > 2 && land ? `${num(land.area)} متر مربع` : "جستجو کنید یا از نقشه انتخاب کنید. انتخابتان به همین‌جا برمی‌گردد.", onOpen: () => go(2) },
    { icon: Files, title: `مدارک ${service.name}`, text: stage > 3 ? `${docsBy("yes")} مورد از شما، ${docsBy("zamina")} مورد به عهده‌ی زمینا` : "هر مدرکی را ندارید، تهیه‌اش را به زمینا بسپارید.", onOpen: () => go(3) },
    { icon: ClipboardCheck, title: "بازبینی درخواست", text: service.free ? "بررسی رایگان بلافاصله آماده می‌شود." : "پس از غربالگری، زمینا قیمت را اعلام می‌کند." },
  ];

  return (
    <Page icon={MapPin} title={<span className="flex items-center gap-1.5">ثبت زمین<NewDot id="order" /></span>} text="ثبت درخواست رایگان است و تا قیمت را تأیید نکنید پرداختی ندارد.">
      <div className={cn("grid items-start gap-6 lg:gap-12", me && "lg:grid-cols-[minmax(0,1fr)_20rem]")}>
        <Rail stops={stops} now={stage}>
          {stage === 0 && <div className="*:mx-0"><Login /></div>}
            {stage === 1 && (
              <>
                <div>
                  <RadioGroup value={d.service} onValueChange={(x) => setDraft({ service: x })} className="gap-6">
                    {[...new Set(SERVICES.map((s) => s.group))].map((g) => (
                      <FieldSet key={g} className="gap-2">
                        <FieldLegend variant="label" className="mb-2 text-muted-foreground">{g}</FieldLegend>
                        <div className="grid gap-2 sm:grid-cols-2">
                          {SERVICES.filter((s) => s.group === g).map((s) => (
                            <FieldLabel key={s.id} htmlFor={`s-${s.id}`}><Field orientation="horizontal" className="p-3!"><FieldContent><FieldTitle>{s.name}</FieldTitle><FieldDescription className="text-xs">{s.sla}</FieldDescription></FieldContent><RadioGroupItem value={s.id} id={`s-${s.id}`} /></Field></FieldLabel>
                          ))}
                        </div>
                      </FieldSet>
                    ))}
                  </RadioGroup>
                  {service.parts && (
                    <FieldSet className="mt-6 gap-2 border-t pt-6">
                      <FieldLegend variant="label" className="float-start mb-2 flex items-center gap-1.5">کمک‌های {service.name}<NewDot id="parts" /></FieldLegend>
                      <div className="grid gap-2">{service.parts.map((x, i) => (
                        <FieldLabel key={x} htmlFor={`part-${i}`}><Field orientation="horizontal" className="p-3!"><Checkbox id={`part-${i}`} checked={d.parts.includes(x)} onCheckedChange={() => setDraft({ parts: d.parts.includes(x) ? d.parts.filter((y) => y !== x) : [...d.parts, x] })} /><FieldTitle>{x}</FieldTitle></Field></FieldLabel>
                      ))}</div>
                    </FieldSet>
                  )}
                </div>
                {foot(<NextButton onClick={() => go(2)}>ادامه</NextButton>)}
              </>
            )}
            {stage === 2 && (
              <>
                <div className="grid gap-4">
                  <SearchBox v={v} id="order-search" hint="شماره‌ی قطعه یا مختصات" onPick={(h: Hit) => { if (h.code) setDraft({ land: { code: h.code } }); else location.hash = `map-${Math.round(h.x)}x${Math.round(h.y)}`; }} />
                  <div className="flex flex-wrap gap-2"><Button asChild variant="outline"><a href="#map"><MapIcon />انتخاب از نقشه</a></Button><Button asChild variant="outline"><a href="#map-draw"><PenTool />رسم محدوده<NewDot id="draw" /></a></Button></div>
                  {land && <Item variant="outline"><ItemMedia variant="icon"><MapPin /></ItemMedia><ItemContent><ItemTitle>{landTitle(land)}</ItemTitle><ItemDescription>{num(land.area)} متر مربع{land.nb && `، ${land.nb}`}</ItemDescription></ItemContent></Item>}
                </div>
                {foot(<NextButton disabled={!land} onClick={() => go(3)}>ادامه</NextButton>, 1)}
              </>
            )}
            {stage === 3 && (
              <>
                <div className="grid gap-6"><p className="text-sm leading-6 text-muted-foreground">هر فایل تا ۲۰ مگابایت؛ فقط شما و کارشناسان پرونده آن را می‌بینید.</p>
                  {isProService && <Field><FieldTitle>نقش شما در معامله<NewDot id="pro" /></FieldTitle><ToggleGroup type="single" variant="outline" value={d.role} onValueChange={(role) => role && setDraft({ role })} aria-label="نقش شما در معامله">{CLIENTS.map((x) => <ToggleGroupItem key={x} value={x} className="px-4">{x}</ToggleGroupItem>)}</ToggleGroup></Field>}
                  <Docs title="الزامی" names={service.must} />
                  <Docs title="اختیاری" names={service.may} />
                  <Field><FieldLabel htmlFor="note">توضیح برای کارشناس</FieldLabel><Textarea id="note" rows={3} value={d.note} onChange={(e) => setDraft({ note: e.target.value })} /></Field>
                </div>
                {foot(<div className="flex items-center gap-3">{missing.length > 0 && <span role="status" className="text-sm text-muted-foreground">{num(missing.length)} مدرک مانده</span>}<NextButton disabled={missing.length > 0} onClick={() => go(4)}>ادامه</NextButton></div>, 2)}
              </>
            )}
            {stage === 4 && (
              <>
                <div className="rounded-lg border bg-card p-5"><Rows rows={[
                  ["خدمت", service.name], ...(service.parts ? [["کمک‌ها", parts?.join("، ") || "انتخاب نشده"] as [string, string]] : []), ["زمان انجام", service.sla], ["زمین", land ? landTitle(land) : "انتخاب نشده"],
                  ["موبایل", <bdi>{fa(me!.phone)}</bdi>], ["مدارک شما", `${docsBy("yes")} مورد`], ["به عهده‌ی زمینا", `${docsBy("zamina")} مورد`],
                ]} /></div>
                {foot(<NextButton disabled={!land || busy || missing.length > 0} onClick={submit}>{busy && <LoaderCircle className="animate-spin" />}ثبت درخواست</NextButton>, 3)}
              </>
            )}
          </Rail>
          {me && <Card className="gap-4 overflow-hidden pt-0 lg:sticky lg:top-20 max-lg:order-first max-lg:hidden">
            {land ? <Plot v={v} land={land} wide={1.3} className="rounded-none" /> : <div className="grid aspect-[1.3] place-items-center bg-muted text-sm text-muted-foreground">هنوز زمینی انتخاب نشده</div>}
            <CardContent><Rows rows={[["زمین", land ? landTitle(land) : "انتخاب نشده"], ["مساحت", land ? `${num(land.area)} متر مربع` : "—"], ["خدمت", service.name], ["زمان", service.sla]]} /></CardContent>
          </Card>}
      </div>
    </Page>
  );
}

function Docs({ title, names }: { title: string; names: string[] }) {
  const { draft } = useStore();
  const [sending, setSending] = useState<string[]>([]);
  if (!names.length) return null;
  const pick = async (name: string, file: File) => {
    setSending((s) => [...s, name]);
    const saved = await upload(file);
    setSending((s) => s.filter((x) => x !== name));
    if (saved) setDoc(name, { have: "yes", file: saved.name, id: saved.id });
  };
  return (
    <section className="grid gap-2">
      <h3 className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground">{title}<NewDot id="files" /></h3>
      <ItemGroup className="rounded-md border bg-card *:not-last:border-b-border">
        {names.map((name) => {
          const x = draft.docs[name];
          const wait = sending.includes(name);
          return (
            <Item key={name} size="sm" className="rounded-none">
              <ItemContent className="min-w-40"><ItemTitle>{name}</ItemTitle>{x && <ItemDescription>{x.have === "yes" ? x.file : "زمینا تهیه می‌کند"}</ItemDescription>}</ItemContent>
              <ItemActions className="max-sm:basis-full">
                <Button asChild size="sm" variant={x?.have === "yes" ? "default" : "outline"} className="relative max-sm:flex-1 focus-within:ring-3 focus-within:ring-ring/50">
                  <label>{wait ? <LoaderCircle className="animate-spin" /> : x?.have === "yes" ? <FileCheck2 /> : <Upload />}{wait ? "در حال فرستادن" : x?.have === "yes" ? "تغییر فایل" : "بارگذاری"}<input type="file" accept={ACCEPT} disabled={wait} aria-label={`بارگذاری ${name}`} className="absolute inset-0 w-full cursor-pointer opacity-0" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void pick(name, f); }} /></label>
                </Button>
                <Button size="sm" className="max-sm:flex-1" variant={x?.have === "zamina" ? "default" : "outline"} aria-pressed={x?.have === "zamina"} disabled={wait} onClick={() => setDoc(name, x?.have === "zamina" ? undefined : { have: "zamina" })}>زمینا تهیه کند</Button>
              </ItemActions>
            </Item>
          );
        })}
      </ItemGroup>
    </section>
  );
}
