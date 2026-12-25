import { useMemo, useState, type FormEvent } from "react";
import { FileCheck2, Info, Map as MapIcon, MapPin, PenTool, Upload } from "lucide-react";
import { en, fa, landTitle, num, resolveLand, type Hit, type Village } from "@/land";
import { screened, SERVICES, serviceOf, type Case } from "@/flow";
import { emptyDraft, get, nextId, set, setDraft, useStore } from "@/store";
import { NewDot, Page, Plot, Rows, SearchBox } from "@/components/land";
import { Steps } from "@/components/steps";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldContent, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet, FieldTitle } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemMedia, ItemTitle } from "@/components/ui/item";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Textarea } from "@/components/ui/textarea";

const STAGES = ["ورود", "خدمت", "زمین", "مدارک", "بازبینی"];

export function Order({ v }: { v: Village }) {
  const { draft: d } = useStore();
  const stage = d.verified ? Math.max(1, d.stage) : 0;
  const land = useMemo(() => (d.land ? resolveLand(v, d.land) : null), [v, d.land]);
  const service = serviceOf(d.service);
  const missing = service.must.filter((m) => !d.docs[m]);
  const parts = service.parts?.filter((x) => d.parts.includes(x));
  const docsBy = (have: string) => num([...service.must, ...service.may].filter((k) => d.docs[k]?.have === have).length);
  const go = (n: number) => { setDraft({ stage: n }); scrollTo(0, 0); };

  const submit = () => {
    const enough = !!land && (!land.drawn || land.within.length > 0);
    const id = nextId();
    const at = Date.now();
    const c: Case = {
      id, service: d.service, land: d.land!, phone: d.phone, note: d.note, parts, status: screened(d.service, enough),
      docs: Object.fromEntries([...service.must, ...service.may].filter((k) => d.docs[k]).map((k) => [k, d.docs[k]])),
      log: [{ at, text: "درخواست ثبت شد" }, { at, text: enough ? "غربالگری خودکار: داده کافی است" : "غربالگری خودکار: داده ناکافی" }],
    };
    set({ cases: [c, ...get().cases], draft: { ...emptyDraft, phone: d.phone, verified: true, stage: 1 } });
    location.hash = `case-${id}`;
  };
  const foot = (next: React.ReactNode, back?: number) => <CardFooter className="justify-between border-t">{back ? <Button variant="ghost" onClick={() => go(back)}>برگشت</Button> : <span />}{next}</CardFooter>;

  return (
    <Page title="ثبت زمین" text="ثبت درخواست رایگان است و تا قیمت را تأیید نکنید پرداختی ندارد.">
      <Steps names={STAGES} now={stage} />
      {stage === 0 ? <Login /> : (
        <div className="grid items-start gap-6 lg:grid-cols-[1fr_20rem]">
          <Card>
            {stage === 1 && (
              <>
                <CardHeader><CardTitle>خدمت را انتخاب کنید</CardTitle><CardDescription>بعد از ثبت هم می‌توانید برای همین زمین خدمت دیگری بگیرید.</CardDescription></CardHeader>
                <CardContent>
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
                </CardContent>
                {foot(<Button onClick={() => go(2)}>ادامه</Button>)}
              </>
            )}
            {stage === 2 && (
              <>
                <CardHeader><CardTitle>زمین را مشخص کنید</CardTitle><CardDescription>جستجو کنید یا از نقشه انتخاب کنید. انتخابتان به همین‌جا برمی‌گردد.</CardDescription></CardHeader>
                <CardContent className="grid gap-4">
                  <SearchBox v={v} id="order-search" hint="شماره‌ی قطعه یا مختصات" onPick={(h: Hit) => { if (h.code) setDraft({ land: { code: h.code } }); else location.hash = `map-${Math.round(h.x)}x${Math.round(h.y)}`; }} />
                  <div className="flex flex-wrap gap-2"><Button asChild variant="outline"><a href="#map"><MapIcon />انتخاب از نقشه</a></Button><Button asChild variant="outline"><a href="#map-draw"><PenTool />رسم محدوده<NewDot id="draw" /></a></Button></div>
                  {land && <Item variant="muted"><ItemMedia variant="icon"><MapPin /></ItemMedia><ItemContent><ItemTitle>{landTitle(land)}</ItemTitle><ItemDescription>{num(land.area)} متر مربع{land.nb && `، ${land.nb}`}</ItemDescription></ItemContent></Item>}
                </CardContent>
                {foot(<Button disabled={!land} onClick={() => go(3)}>ادامه</Button>, 1)}
              </>
            )}
            {stage === 3 && (
              <>
                <CardHeader><CardTitle>مدارک {service.name}</CardTitle><CardDescription>هر مدرکی را ندارید، تهیه‌اش را به زمینا بسپارید.</CardDescription></CardHeader>
                <CardContent className="grid gap-6">
                  <Alert><Info /><AlertTitle>فایل‌ها جایی فرستاده نمی‌شوند</AlertTitle><AlertDescription>در این نسخه فقط نام فایل ثبت می‌شود.</AlertDescription></Alert>
                  <Docs title="الزامی" names={service.must} />
                  <Docs title="اختیاری" names={service.may} />
                  <Field><FieldLabel htmlFor="note">توضیح برای کارشناس</FieldLabel><Textarea id="note" rows={3} value={d.note} onChange={(e) => setDraft({ note: e.target.value })} /></Field>
                </CardContent>
                {foot(<div className="flex items-center gap-3">{missing.length > 0 && <span role="status" className="text-sm text-muted-foreground">{num(missing.length)} مدرک مانده</span>}<Button disabled={missing.length > 0} onClick={() => go(4)}>ادامه</Button></div>, 2)}
              </>
            )}
            {stage === 4 && (
              <>
                <CardHeader><CardTitle>بازبینی درخواست</CardTitle><CardDescription>{service.free ? "بررسی رایگان بلافاصله آماده می‌شود." : "پس از غربالگری، زمینا قیمت را اعلام می‌کند."}</CardDescription></CardHeader>
                <CardContent><Rows rows={[
                  ["خدمت", service.name], ...(service.parts ? [["کمک‌ها", parts?.join("، ") || "انتخاب نشده"] as [string, string]] : []), ["زمان انجام", service.sla], ["زمین", land ? landTitle(land) : "انتخاب نشده"],
                  ["موبایل", <bdi>{fa(d.phone)}</bdi>], ["مدارک شما", `${docsBy("yes")} مورد`], ["به عهده‌ی زمینا", `${docsBy("zamina")} مورد`],
                ]} /></CardContent>
                {foot(<Button disabled={!land} onClick={submit}>ثبت درخواست</Button>, 3)}
              </>
            )}
          </Card>
          <Card className="gap-4 overflow-hidden pt-0 max-lg:order-first max-lg:hidden">
            {land ? <Plot v={v} land={land} wide={1.3} className="rounded-none" /> : <div className="grid aspect-[1.3] place-items-center bg-muted text-sm text-muted-foreground">هنوز زمینی انتخاب نشده</div>}
            <CardContent><Rows rows={[["زمین", land ? landTitle(land) : "انتخاب نشده"], ["مساحت", land ? `${num(land.area)} متر مربع` : "—"], ["خدمت", service.name], ["زمان", service.sla]]} /></CardContent>
          </Card>
        </div>
      )}
    </Page>
  );
}

function Docs({ title, names }: { title: string; names: string[] }) {
  const { draft } = useStore();
  if (!names.length) return null;
  const put = (docs: typeof draft.docs) => setDraft({ docs });
  return (
    <section className="grid gap-2">
      <h3 className="text-sm font-medium text-muted-foreground">{title}</h3>
      <ItemGroup className="divide-y rounded-md border">
        {names.map((name) => {
          const x = draft.docs[name];
          const { [name]: _, ...rest } = draft.docs;
          return (
            <Item key={name} size="sm" className="rounded-none">
              <ItemContent className="min-w-40"><ItemTitle>{name}</ItemTitle>{x && <ItemDescription>{x.have === "yes" ? x.file : "زمینا تهیه می‌کند"}</ItemDescription>}</ItemContent>
              <ItemActions className="max-sm:basis-full">
                <Button asChild size="sm" variant={x?.have === "yes" ? "default" : "outline"} className="relative max-sm:flex-1 focus-within:ring-3 focus-within:ring-ring/50">
                  <label>{x?.have === "yes" ? <FileCheck2 /> : <Upload />}{x?.have === "yes" ? "تغییر فایل" : "بارگذاری"}<input type="file" aria-label={`بارگذاری ${name}`} className="absolute inset-0 w-full cursor-pointer opacity-0" onChange={(e) => { const f = e.target.files?.[0]; if (f) put({ ...rest, [name]: { have: "yes", file: f.name } }); }} /></label>
                </Button>
                <Button size="sm" className="max-sm:flex-1" variant={x?.have === "zamina" ? "default" : "outline"} aria-pressed={x?.have === "zamina"} onClick={() => put(x?.have === "zamina" ? rest : { ...rest, [name]: { have: "zamina" } })}>زمینا تهیه کند</Button>
              </ItemActions>
            </Item>
          );
        })}
      </ItemGroup>
    </section>
  );
}

function Login() {
  const [phone, setPhone] = useState("");
  const [sent, setSent] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const ask = (e: FormEvent) => {
    e.preventDefault();
    const p = en(phone).replace(/\s/g, "");
    if (!/^09\d{9}$/.test(p)) return setError("شماره باید ۱۱ رقم باشد و با ۰۹ شروع شود.");
    setError(""); setPhone(p); setSent(String(Math.floor(10000 + Math.random() * 90000)));
  };
  const check = (e: FormEvent) => {
    e.preventDefault();
    if (en(code) !== sent) return setError("کد درست نیست.");
    setDraft({ phone, verified: true, stage: 1 });
  };
  return (
    <Card className="mx-auto w-full max-w-sm">
      <CardHeader><CardTitle>{sent ? "کد ورود را بنویسید" : "ورود با موبایل"}</CardTitle><CardDescription>{sent ? <>کد به شماره‌ی <bdi>{fa(phone)}</bdi> مربوط است.</> : "خبر قیمت، مدارک و گزارش با همین شماره می‌آید."}</CardDescription></CardHeader>
      <CardContent>
        {sent ? (
          <form onSubmit={check}><FieldGroup className="gap-5">
            <Alert><Info /><AlertTitle>پیامک هنوز وصل نیست</AlertTitle><AlertDescription><span>کد نمایشی: <Badge variant="secondary" id="demo-code">{fa(sent)}</Badge></span></AlertDescription></Alert>
            <Field data-invalid={!!error}><FieldLabel htmlFor="login-code">کد پنج رقمی</FieldLabel>
              <div dir="ltr"><InputOTP id="login-code" maxLength={5} value={code} onChange={setCode} containerClassName="justify-center"><InputOTPGroup>{[0, 1, 2, 3, 4].map((i) => <InputOTPSlot key={i} index={i} className="size-11" />)}</InputOTPGroup></InputOTP></div>
              {error && <FieldError>{error}</FieldError>}
            </Field>
            <Field><Button type="submit" disabled={code.length < 5}>ورود</Button><Button type="button" variant="ghost" onClick={() => { setSent(""); setCode(""); setError(""); }}>تغییر شماره</Button></Field>
          </FieldGroup></form>
        ) : (
          <form onSubmit={ask}><FieldGroup className="gap-5">
            <Field data-invalid={!!error}><FieldLabel htmlFor="login-phone">شماره‌ی موبایل</FieldLabel><Input id="login-phone" type="tel" dir="ltr" autoComplete="tel" aria-invalid={!!error} placeholder="۰۹۱۲۳۴۵۶۷۸۹" value={phone} onChange={(e) => setPhone(e.target.value)} />{error && <FieldError>{error}</FieldError>}</Field>
            <Button type="submit">گرفتن کد</Button>
          </FieldGroup></form>
        )}
      </CardContent>
    </Card>
  );
}
