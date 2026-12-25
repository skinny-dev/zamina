import { useMemo, useState } from "react";
import { ArrowLeft, FileText, MessageSquare, PauseCircle, ReceiptText, Upload } from "lucide-react";
import { toast } from "sonner";
import { fa, landTitle, num, resolveLand, type Village } from "@/land";
import { paidAt, serviceOf, STATUS, type Case, type Status } from "@/flow";
import { act, myCases, setDraft, useStore } from "@/store";
import { date, Page, Plot, Rows, toman } from "@/components/land";
import { Steps } from "@/components/steps";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Item, ItemActions, ItemContent, ItemDescription, ItemMedia, ItemTitle } from "@/components/ui/item";
import { cn } from "@/lib/utils";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export const StatusBadge = ({ s }: { s: Status }) => <Badge variant={STATUS[s].turn === "customer" ? "default" : s === "cancelled" ? "outline" : "secondary"}>{STATUS[s].label}</Badge>;
export const Thumb = ({ v, c }: { v: Village; c: Case }) => {
  const land = useMemo(() => resolveLand(v, c.land), [v, c.land]);
  return land && <Plot v={v} land={land} pad={12} scale={false} className="size-12" />;
};
export const nameOf = (v: Village, c: Case) => { const l = resolveLand(v, c.land); return l ? landTitle(l) : "زمین نامشخص"; };

const FILTERS: [string, (c: Case) => boolean][] = [["همه", () => true], ["نوبت شما", (c) => STATUS[c.status].turn === "customer"], ["نزد زمینا", (c) => !["customer", null].includes(STATUS[c.status].turn)], ["بسته", (c) => !STATUS[c.status].turn]];

export function Cases({ v }: { v: Village }) {
  const all = myCases(useStore());
  const [filter, setFilter] = useState("همه");
  const cases = all.filter(FILTERS.find(([n]) => n === filter)![1]);
  return (
    <Page title="پرونده‌ها" text="پرونده‌هایی که رنگ پررنگ دارند منتظر شما هستند.">
      <ToggleGroup type="single" variant="outline" value={filter} onValueChange={(x) => x && setFilter(x)} aria-label="فیلتر پرونده‌ها" className="max-sm:w-full">
        {FILTERS.map(([n, f]) => <ToggleGroupItem key={n} value={n} className="px-3 max-sm:flex-1">{n} ({num(all.filter(f).length)})</ToggleGroupItem>)}
      </ToggleGroup>
      {cases.length === 0 && <p className="text-sm text-muted-foreground">پرونده‌ای در این دسته نیست.</p>}
      <Card className={cn("hidden py-0", cases.length && "md:block")}>
        <Table>
          <TableHeader><TableRow><TableHead className="ps-4">خدمت</TableHead><TableHead>زمین</TableHead><TableHead>پرونده</TableHead><TableHead>آخرین تغییر</TableHead><TableHead>وضعیت</TableHead><TableHead /></TableRow></TableHeader>
          <TableBody>{cases.map((c) => (
            <TableRow key={c.id} className="cursor-pointer" onClick={() => { location.hash = `case-${c.id}`; }}>
              <TableCell className="ps-4"><div className="flex items-center gap-3"><Thumb v={v} c={c} /><span className="font-medium">{serviceOf(c.service).name}</span>{c.sample && <Badge variant="outline">نمونه</Badge>}</div></TableCell>
              <TableCell>{nameOf(v, c)}</TableCell><TableCell>{fa(c.id)}</TableCell><TableCell className="text-muted-foreground">{date(c.log.at(-1)!.at)}</TableCell><TableCell><StatusBadge s={c.status} /></TableCell>
              <TableCell className="pe-4 text-end"><Button asChild size="icon" variant="ghost"><a href={`#case-${c.id}`} aria-label={`باز کردن پرونده‌ی ${fa(c.id)}`}><ArrowLeft /></a></Button></TableCell>
            </TableRow>
          ))}</TableBody>
        </Table>
      </Card>
      <div className="grid gap-3 md:hidden">{cases.map((c) => (
        <Item key={c.id} asChild variant="outline"><a href={`#case-${c.id}`}>
          <ItemMedia><Thumb v={v} c={c} /></ItemMedia>
          <ItemContent><ItemTitle>{serviceOf(c.service).name}{c.sample && <Badge variant="outline">نمونه</Badge>}</ItemTitle><ItemDescription>{nameOf(v, c)}، پرونده‌ی {fa(c.id)}</ItemDescription><div className="pt-1"><StatusBadge s={c.status} /></div></ItemContent>
          <ItemActions><ArrowLeft className="size-4 text-muted-foreground" /></ItemActions>
        </a></Item>
      ))}</div>
    </Page>
  );
}

const LINE: [string, Status[]][] = [
  ["درخواست", ["insufficient", "free"]], ["قیمت", ["quote", "quoted", "cancelled"]], ["پرداخت", ["pay"]], ["مدارک", ["assign", "review", "docs"]],
  ["کارشناسی", ["work", "senior"]], ["مراحل اداری", ["offices"]], ["گزارش", ["report", "done"]],
];

export function CasePage({ v, id }: { v: Village; id: string }) {
  const store = useStore();
  const { draft } = store;
  const c = myCases(store).find((x) => x.id === id);
  const land = useMemo(() => (c ? resolveLand(v, c.land) : null), [v, c?.land]);
  const redo = useMemo(() => (draft.land ? resolveLand(v, draft.land) : null), [v, draft.land]);
  if (!c || !land) return <Page title="این پرونده پیدا نشد"><Button asChild className="w-fit"><a href="#cases">همه‌ی پرونده‌ها</a></Button></Page>;
  const s = serviceOf(c.service);
  const st = STATUS[c.status];
  const line = LINE.filter(([n]) => n !== "مراحل اداری" || s.offices.length);
  const ready = redo && (!redo.drawn || redo.within.length > 0);

  return (
    <Page title={s.name} text={`${landTitle(land)}، پرونده‌ی ${fa(c.id)}${c.sample ? "، نمونه" : ""}`} action={<Button asChild variant="outline" size="sm"><a href="#cases">همه‌ی پرونده‌ها</a></Button>}>
      <Steps names={line.map(([n]) => n)} now={line.findIndex(([, l]) => l.includes(c.status))} done={c.status === "done"} />
      <div className="grid items-start gap-6 xl:grid-cols-[1fr_18rem]">
        <div className="grid gap-6">
          <Card data-turn>
            <CardHeader><CardTitle role="heading" aria-level={2} className="text-lg">{st.label}</CardTitle><CardDescription>{st.hint}</CardDescription>{st.turn === "customer" && <CardAction><Badge>نوبت شما</Badge></CardAction>}</CardHeader>
            {(c.status === "quoted" || c.status === "pay") && (
              <CardContent className="grid gap-4">
                <p className="text-3xl font-bold tracking-tight">{toman(c.price!)}</p>
                {c.payFailed && c.status === "pay" && <Alert variant="destructive"><AlertTitle>پرداخت انجام نشد</AlertTitle><AlertDescription>دوباره تلاش کنید.</AlertDescription></Alert>}
                <p className="text-sm text-muted-foreground">{c.status === "pay" ? "درگاه نمایشی است و پولی جابه‌جا نمی‌شود." : `قیمت نمونه است. زمان انجام: ${s.sla}`}</p>
              </CardContent>
            )}
            {c.status === "docs" && <CardContent><Alert><PauseCircle /><AlertTitle>مدرک خواسته‌شده: {c.ask}</AlertTitle><AlertDescription>مهلت پرونده تا رسیدن این مدرک متوقف است.</AlertDescription></Alert></CardContent>}
            <CardFooter className="flex-wrap gap-2 empty:hidden">
              {c.status === "insufficient" && (ready ? <Button onClick={() => { act(c.id, { type: "relocate", land: draft.land!, enough: true }); setDraft({ land: null }); }}>ثبت {landTitle(redo)} برای این پرونده</Button> : <Button asChild><a href="#map">انتخاب دوباره‌ی زمین</a></Button>)}
              {c.status === "free" && <><Button onClick={() => { act(c.id, { type: "order" }); toast.success("درخواست گزارش کارشناسی ثبت شد"); }}>درخواست گزارش کارشناسی</Button><Button asChild variant="outline"><a href={`#report-${c.id}`}><FileText />گزارش رایگان</a></Button></>}
              {c.status === "quoted" && <><Button onClick={() => act(c.id, { type: "accept" })}>تأیید قیمت</Button>
                <AlertDialog><AlertDialogTrigger asChild><Button variant="outline">انصراف</Button></AlertDialogTrigger><AlertDialogContent>
                  <AlertDialogHeader><AlertDialogTitle>از این سفارش انصراف می‌دهید؟</AlertDialogTitle><AlertDialogDescription>پرونده بسته می‌شود و کارشناس زمینا برای پرسیدن دلیل تماس می‌گیرد.</AlertDialogDescription></AlertDialogHeader>
                  <AlertDialogFooter><AlertDialogCancel>برگشت</AlertDialogCancel><AlertDialogAction onClick={() => act(c.id, { type: "cancel" })}>بله، انصراف</AlertDialogAction></AlertDialogFooter>
                </AlertDialogContent></AlertDialog></>}
              {c.status === "pay" && <><Button onClick={() => { act(c.id, { type: "pay", ok: true }); toast.success("پرداخت شد و پرونده تشکیل شد"); }}>پرداخت موفق</Button><Button variant="outline" onClick={() => act(c.id, { type: "pay", ok: false })}>پرداخت ناموفق</Button></>}
              {c.status === "docs" && <Button asChild className="relative"><label><Upload />بارگذاری مدرک<input type="file" className="absolute inset-0 w-full cursor-pointer opacity-0" onChange={(e) => { const f = e.target.files?.[0]; if (f) act(c.id, { type: "sendDocs", file: f.name }); }} /></label></Button>}
              {c.status === "done" && <Button asChild><a href={`#report-${c.id}`}><FileText />دیدن گزارش نهایی</a></Button>}
              {paidAt(c) && <Button asChild variant="outline"><a href={`#invoice-${c.id}`}><ReceiptText />فاکتور</a></Button>}
              {st.turn && st.turn !== "customer" && <Button asChild variant="outline"><a href={`#desk-${c.id}`}>ادامه از سمت زمینا<ArrowLeft /></a></Button>}
            </CardFooter>
          </Card>
          <Card>
            <CardHeader><CardTitle>روند پرونده</CardTitle></CardHeader>
            <CardContent><ol className="grid">{[...c.log].reverse().map((e, i, all) => (
              <li key={i} className="relative flex gap-4 pb-5 last:pb-0">
                {i < all.length - 1 && <span className="absolute start-1 top-4 bottom-0 w-px bg-border" />}
                <span className={`mt-1.5 size-2.5 shrink-0 rounded-full ${i === 0 ? "bg-primary" : "bg-border"}`} />
                <div className="grid gap-0.5"><span className="text-sm font-medium">{e.text}</span><span className="flex items-center gap-2 text-xs text-muted-foreground">{date(e.at)}{e.sms && <span className="flex items-center gap-1"><MessageSquare className="size-3" />پیامک نمایشی</span>}</span></div>
              </li>
            ))}</ol></CardContent>
          </Card>
        </div>
        <Card data-side className="gap-4 overflow-hidden pt-0">
          <Plot v={v} land={land} wide={1.3} className="rounded-none" />
          <CardContent className="grid gap-4">
            <Rows rows={[["زمین", landTitle(land)], ["مساحت", `${num(land.area)} متر مربع`], ["زمان انجام", s.sla], ...(c.parts?.length ? [["کمک‌ها", c.parts.join("، ")] as [string, string]] : []), ...(s.offices.length ? [["اداره‌ها", s.offices.join("، ")] as [string, string]] : [])]} />
            {Object.keys(c.docs).length > 0 && <div className="grid gap-3 border-t pt-4"><h3 className="text-sm font-medium">مدارک</h3><ul className="grid gap-3 text-sm">{Object.entries(c.docs).map(([k, x]) => <li key={k} className="grid gap-0.5"><span>{k}</span><span className="truncate text-xs text-muted-foreground">{x.have === "yes" ? x.file : "زمینا تهیه می‌کند"}</span></li>)}</ul></div>}
          </CardContent>
        </Card>
      </div>
    </Page>
  );
}
