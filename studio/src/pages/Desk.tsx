import { useState } from "react";
import { FileText, Inbox } from "lucide-react";
import { toast } from "sonner";
import { en, fa, landTitle, resolveLand, type Village } from "@/land";
import { ROLE, serviceOf, STATUS, type Action, type Case, type Role } from "@/flow";
import { isPro } from "@/pro";
import { act, setPro, useStore } from "@/store";
import { NewDot, Page } from "@/components/land";
import { StatusBadge, Thumb } from "@/pages/Cases";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";

const ROLES: Role[] = ["admin", "expert", "senior"];

export function Desk({ v }: { v: Village }) {
  const { cases } = useStore();
  const linked = cases.find((c) => c.id === location.hash.split("-")[1]);
  const turn = linked && STATUS[linked.status].turn;
  const [role, setRole] = useState<string>(turn && turn !== "customer" ? turn : "admin");
  const queue = (r: Role) => cases.filter((c) => STATUS[c.status].turn === r);
  return (
    <Page title="میز کار زمینا" text="نمای داخلی تیم. نقش را عوض کنید تا یک پرونده را تا آخر جلو ببرید.">
      <Tabs value={role} onValueChange={setRole} className="gap-6">
        <TabsList className="max-sm:w-full">{ROLES.map((r) => <TabsTrigger key={r} value={r} className="px-3">{ROLE[r]}<Badge variant="outline" className="px-1.5">{fa(queue(r).length)}</Badge></TabsTrigger>)}</TabsList>
        {ROLES.map((r) => (
          <TabsContent key={r} value={r} className="grid items-start gap-4 lg:grid-cols-2">
            {queue(r).length === 0 && <Empty className="border border-dashed lg:col-span-2"><EmptyHeader><EmptyMedia variant="icon"><Inbox /></EmptyMedia><EmptyTitle>صف {ROLE[r]} خالی است</EmptyTitle><EmptyDescription>پرونده‌ای که نوبت این نقش باشد این‌جا می‌آید.</EmptyDescription></EmptyHeader></Empty>}
            {queue(r).map((c) => <Job key={c.id + c.status} v={v} c={c} />)}
          </TabsContent>
        ))}
      </Tabs>
    </Page>
  );
}

function Job({ v, c }: { v: Village; c: Case }) {
  const [text, setText] = useState(c.status === "work" ? (c.opinion ?? "") : "");
  const typed = text.trim();
  const price = +en(text).replace(/\D/g, "");
  const land = resolveLand(v, c.land);
  const send = (a: Action, said: string) => { act(c.id, a); toast.success(said); };
  const pro = isPro(c);
  const [name, setName] = useState("");
  const LABEL: Partial<Record<Case["status"], string>> = { quote: "قیمت به تومان", assign: "نام کارشناس", review: "نام مدرک کم، اگر هست", work: "نظر کارشناس", senior: "ایراد، اگر برمی‌گردد" };
  const label = pro && c.status === "work" ? undefined : LABEL[c.status];
  return (
    <Card data-job={c.id}>
      <CardHeader><CardTitle><a href={`#case-${c.id}`} className="flex items-center gap-3 underline-offset-4 hover:underline"><Thumb v={v} c={c} />{serviceOf(c.service).name}</a></CardTitle><CardDescription>{land && landTitle(land)}، پرونده‌ی {fa(c.id)}{c.sample && "، نمونه"}</CardDescription><CardAction><StatusBadge s={c.status} /></CardAction></CardHeader>
      <CardContent className="grid gap-4 empty:hidden">
        {c.status === "work" && c.returned && <Alert variant="destructive"><AlertTitle>برای اصلاح برگشته</AlertTitle><AlertDescription>{c.returned}</AlertDescription></Alert>}
        {c.status === "senior" && <blockquote className="rounded-md bg-muted p-4 text-sm leading-6">{c.opinion}</blockquote>}
        {c.status === "offices" && <p className="text-sm text-muted-foreground">{serviceOf(c.service).offices.join("، ")}</p>}
        {pro && c.status === "work" && <p className="text-sm text-muted-foreground">گزارش پرو ده بخش دارد. آن‌چه نقشه می‌داند از پیش نوشته شده است.</p>}
        {pro && c.status === "senior" && <Field><FieldLabel htmlFor={`final-${c.id}`}>نام و تخصص تأییدکننده‌ی نهایی</FieldLabel><Input id={`final-${c.id}`} value={name} onChange={(e) => setName(e.target.value)} /></Field>}
        {label && <Field><FieldLabel htmlFor={`job-${c.id}`}>{label}</FieldLabel>{c.status === "work" ? <Textarea id={`job-${c.id}`} rows={4} value={text} onChange={(e) => setText(e.target.value)} /> : <Input id={`job-${c.id}`} value={text} inputMode={c.status === "quote" ? "numeric" : undefined} onChange={(e) => setText(e.target.value)} />}</Field>}
      </CardContent>
      <CardFooter className="flex-wrap gap-2">
        {c.status === "quote" && <Button disabled={!price} onClick={() => send({ type: "quote", price }, "قیمت اعلام شد")}>اعلام قیمت</Button>}
        {c.status === "assign" && <Button disabled={!typed} onClick={() => send({ type: "assign", expert: typed }, "پرونده ارجاع شد")}>ارجاع پرونده</Button>}
        {c.status === "review" && <><Button onClick={() => send({ type: "docsOk" }, "کارشناسی شروع شد")}>مدارک کافی است</Button><Button variant="outline" disabled={!typed} onClick={() => send({ type: "askDocs", ask: typed }, "مدرک خواسته شد")}>درخواست مدرک</Button></>}
        {pro && c.status === "work" && <Button asChild><a href={`#pro-${c.id}`}><FileText />تکمیل گزارش پرو<NewDot id="pro" /></a></Button>}
        {!pro && c.status === "work" && <Button disabled={!typed} onClick={() => send({ type: "submit", opinion: typed }, "برای کارشناس ارشد فرستاده شد")}>فرستادن برای کارشناس ارشد</Button>}
        {c.status === "senior" && <>{pro && <Button asChild variant="outline"><a href={`#pro-${c.id}`}><FileText />دیدن گزارش</a></Button>}<Button disabled={pro && !name.trim()} onClick={() => { if (pro) setPro(c.id, { final: name.trim() }); send({ type: "approve" }, "گزارش تأیید شد"); }}>تأیید گزارش</Button><Button variant="outline" disabled={!typed} onClick={() => send({ type: "return", reason: typed }, "برای اصلاح برگشت")}>برگشت برای اصلاح</Button></>}
        {c.status === "offices" && <Button onClick={() => send({ type: "officesDone" }, "پاسخ اداره‌ها ثبت شد")}>پاسخ اداره‌ها رسید</Button>}
        {c.status === "report" && <Button onClick={() => send({ type: "deliver", track: `ZM-${1000 + Math.floor(Math.random() * 9000)}-${c.id}` }, "گزارش صادر شد")}>صدور گزارش و کد رهگیری</Button>}
      </CardFooter>
    </Card>
  );
}
