import { useMemo, useState } from "react";
import { ArrowLeft, Download, FileText, FolderOpen, MessageSquare, LoaderCircle, PauseCircle, ReceiptText, Upload } from "lucide-react";
import { fa, landTitle, num, resolveLand, type Village } from "@/studio/land";
import { ACCEPT, paidAt, serviceOf, STATUS, type Case, type DocState, type Status } from "@/studio/flow";
import { act, myCases, setDraft, upload, useStore } from "@/studio/store";
import { date, NewDot, Page, Plot, Rows, toman } from "@/studio/components/land";
import type { CaseAction } from "@/lib/cases";
import { Steps } from "@/studio/components/steps";
import { Alert, AlertDescription, AlertTitle } from "@/studio/components/ui/alert";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/studio/components/ui/alert-dialog";
import { Badge } from "@/studio/components/ui/badge";
import { Button } from "@/studio/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/studio/components/ui/card";
import { Item, ItemActions, ItemContent, ItemDescription, ItemMedia, ItemTitle } from "@/studio/components/ui/item";
import { cn } from "@/studio/lib/utils";
import { ToggleGroup, ToggleGroupItem } from "@/studio/components/ui/toggle-group";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/studio/components/ui/table";

export const StatusBadge = ({ s }: { s: Status }) => <Badge variant={STATUS[s].turn === "customer" ? "default" : s === "cancelled" ? "outline" : "secondary"}>{STATUS[s].label}</Badge>;
export const Thumb = ({ v, c }: { v: Village; c: Case }) => {
  const land = useMemo(() => resolveLand(v, c.land), [v, c.land]);
  return land && <Plot v={v} land={land} pad={12} scale={false} className="size-12" />;
};
export const nameOf = (v: Village, c: Case) => { const l = resolveLand(v, c.land); return l ? landTitle(l) : "زمین نامشخص"; };

/** The file itself, or who will provide it. */
export const DocLink = ({ d }: { d: DocState }) => d.have === "yes" && d.id
  ? <a href={`/api/files/${d.id}`} download className="flex min-w-0 items-center gap-1 text-xs underline underline-offset-4 pointer-coarse:min-h-11"><Download className="size-3.5 shrink-0" /><bdi className="truncate">{d.file}</bdi></a>
  : <span className="truncate text-xs text-muted-foreground">{d.have === "yes" ? <bdi>{d.file}</bdi> : "زمینا تهیه می‌کند"}</span>;

const FILTERS: [string, (c: Case) => boolean][] = [["همه", () => true], ["نوبت شما", (c) => STATUS[c.status].turn === "customer"], ["نزد زمینا", (c) => !["customer", null].includes(STATUS[c.status].turn)], ["بسته", (c) => !STATUS[c.status].turn]];

export function Cases({ v }: { v: Village }) {
  const all = myCases(useStore());
  const [filter, setFilter] = useState("همه");
  const cases = all.filter(FILTERS.find(([n]) => n === filter)![1]);
  return (
    <Page icon={FolderOpen} title="پرونده‌ها" text="پرونده‌هایی که رنگ پررنگ دارند منتظر شما هستند.">
      <ToggleGroup type="single" variant="outline" value={filter} onValueChange={(x) => x && setFilter(x)} aria-label="فیلتر پرونده‌ها" className="max-sm:w-full">
        {FILTERS.map(([n, f]) => <ToggleGroupItem key={n} value={n} className="px-3 max-sm:flex-1">{n} ({num(all.filter(f).length)})</ToggleGroupItem>)}
      </ToggleGroup>
      {cases.length === 0 && <p className="text-sm text-muted-foreground">پرونده‌ای در این دسته نیست.</p>}
      <Card className={cn("hidden py-0", cases.length && "md:block")}>
        <Table>
          <TableHeader><TableRow><TableHead className="ps-4">خدمت</TableHead><TableHead>زمین</TableHead><TableHead>پرونده</TableHead><TableHead>آخرین تغییر</TableHead><TableHead>وضعیت</TableHead><TableHead><span className="sr-only">باز کردن</span></TableHead></TableRow></TableHeader>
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
  const [busy, setBusy] = useState(false);
  const c = store.cases.find((x) => x.id === id);
  const land = useMemo(() => (c ? resolveLand(v, c.land) : null), [v, c?.land]);
  const redo = useMemo(() => (draft.land ? resolveLand(v, draft.land) : null), [v, draft.land]);
  if (!c || !land) return <Page title="این پرونده پیدا نشد"><Button asChild className="w-fit"><a href="#cases">همه‌ی پرونده‌ها</a></Button></Page>;
  const s = serviceOf(c.service);
  const st = STATUS[c.status];
  const line = LINE.filter(([n]) => n !== "مراحل اداری" || s.offices.length);
  const ready = redo?.known && (!redo.drawn || redo.within.length > 0);
  const yours = st.turn === "customer" && c.mine;
  const run = async (a: CaseAction, said?: string) => { setBusy(true); const ok = await act(c.id, a, said); setBusy(false); return ok; };
  const sendDoc = async (f: File) => { setBusy(true); const saved = await upload(f); if (saved) await act(c.id, { type: "sendDocs", id: saved.id }, "مدرک رسید"); setBusy(false); };
  const home = c.mine ? "#cases" : "#desk";

  return (
    <Page icon={FileText} title={s.name} text={`${landTitle(land)}، پرونده‌ی ${fa(c.id)}${c.sample ? "، نمونه" : ""}`} action={<Button asChild variant="outline" size="sm"><a href={home}>{c.mine ? "همه‌ی پرونده‌ها" : "میز کار"}</a></Button>}>
      <Steps names={line.map(([n]) => n)} now={line.findIndex(([, l]) => l.includes(c.status))} done={c.status === "done"} />
      <div className="grid items-start gap-6 xl:grid-cols-[1fr_18rem]">
        <div className="grid gap-6">
          <Card data-turn>
            <CardHeader><CardTitle role="heading" aria-level={2} className="text-lg">{st.label}</CardTitle><CardDescription>{st.hint}</CardDescription>{yours && <CardAction><Badge>نوبت شما</Badge></CardAction>}</CardHeader>
            {(c.status === "quoted" || c.status === "pay") && (
              <CardContent className="grid gap-4">
                <p className="text-3xl font-bold tracking-tight">{toman(c.price!)}</p>
                {c.payFailed && c.status === "pay" && <Alert variant="destructive"><AlertTitle>پرداخت انجام نشد</AlertTitle><AlertDescription>دوباره تلاش کنید.</AlertDescription></Alert>}
                <p className="text-sm text-muted-foreground">{c.status === "pay" ? store.local ? "درگاه نمایشی است و پولی جابه‌جا نمی‌شود." : "درگاه پرداخت هنوز وصل نیست." : `زمان انجام: ${s.sla}`}</p>
              </CardContent>
            )}
            {c.status === "docs" && <CardContent><Alert><PauseCircle /><AlertTitle>مدرک خواسته‌شده: {c.ask}</AlertTitle><AlertDescription>مهلت پرونده تا رسیدن این مدرک متوقف است.</AlertDescription></Alert></CardContent>}
            <CardFooter className="flex-wrap gap-2 empty:hidden">
              {c.mine && c.status === "insufficient" && (ready ? <Button disabled={busy} onClick={async () => { if (await run({ type: "relocate", land: draft.land! })) setDraft({ land: null }); }}>ثبت {landTitle(redo)} برای این پرونده</Button> : <Button asChild><a href="#map">انتخاب دوباره‌ی زمین</a></Button>)}
              {c.status === "free" && <>{c.mine && <Button disabled={busy} onClick={() => run({ type: "order" }, "درخواست گزارش کارشناسی ثبت شد")}>درخواست گزارش کارشناسی</Button>}<Button asChild variant="outline"><a href={`#report-${c.id}`}><FileText />گزارش رایگان</a></Button></>}
              {c.mine && c.status === "quoted" && <><Button variant="cta" disabled={busy} onClick={() => run({ type: "accept" })}>تأیید قیمت</Button>
                <AlertDialog><AlertDialogTrigger asChild><Button variant="outline">انصراف</Button></AlertDialogTrigger><AlertDialogContent>
                  <AlertDialogHeader><AlertDialogTitle>از این سفارش انصراف می‌دهید؟</AlertDialogTitle><AlertDialogDescription>پرونده بسته می‌شود و کارشناس زمینا برای پرسیدن دلیل تماس می‌گیرد.</AlertDialogDescription></AlertDialogHeader>
                  <AlertDialogFooter><AlertDialogCancel>برگشت</AlertDialogCancel><AlertDialogAction onClick={() => run({ type: "cancel" })}>بله، انصراف</AlertDialogAction></AlertDialogFooter>
                </AlertDialogContent></AlertDialog></>}
              {c.mine && store.local && c.status === "pay" && <><Button variant="cta" disabled={busy} onClick={() => run({ type: "pay", ok: true }, "پرداخت شد و پرونده تشکیل شد")}>پرداخت موفق</Button><Button variant="outline" disabled={busy} onClick={() => run({ type: "pay", ok: false })}>پرداخت ناموفق</Button></>}
              {c.mine && c.status === "docs" && <Button asChild className="relative focus-within:ring-3 focus-within:ring-ring"><label>{busy ? <LoaderCircle className="animate-spin" /> : <Upload />}{busy ? "در حال فرستادن" : "بارگذاری مدرک"}<input type="file" accept={ACCEPT} disabled={busy} aria-label={`بارگذاری ${c.ask}`} className="absolute inset-0 w-full cursor-pointer opacity-0" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void sendDoc(f); }} /></label></Button>}
              {c.status === "done" && <Button asChild><a href={`#report-${c.id}`}><FileText />دیدن گزارش نهایی</a></Button>}
              {c.mine && paidAt(c) && <Button asChild variant="outline"><a href={`#invoice-${c.id}`}><ReceiptText />فاکتور</a></Button>}
              {!c.mine && st.turn && st.turn !== "customer" && <Button asChild variant="outline"><a href={`#desk-${c.id}`}>باز کردن در میز کار<ArrowLeft /></a></Button>}
            </CardFooter>
          </Card>
          <Card>
            <CardHeader><CardTitle>روند پرونده</CardTitle></CardHeader>
            <CardContent><ol className="grid">{[...c.log].reverse().map((e, i, all) => (
              <li key={i} className="relative flex gap-4 pb-5 last:pb-0">
                {i < all.length - 1 && <span className="absolute start-1 top-4 bottom-0 w-px bg-border" />}
                <span className={`mt-1.5 size-2.5 shrink-0 rounded-full ${i === 0 ? "bg-primary" : "bg-border"}`} />
                <div className="grid gap-0.5"><span className="text-sm font-medium">{e.text}</span><span className="flex items-center gap-2 text-xs text-muted-foreground">{date(e.at)}{e.sms && <span className="flex items-center gap-1"><MessageSquare className="size-3" />{store.local ? "پیام در پنل" : "پیام"}</span>}</span></div>
              </li>
            ))}</ol></CardContent>
          </Card>
        </div>
        <Card data-side className="gap-4 overflow-hidden pt-0">
          <Plot v={v} land={land} wide={1.3} className="rounded-none" />
          <CardContent className="grid gap-4">
            <Rows rows={[...(c.mine ? [] : [["مشتری", c.client || "نام ثبت نشده"], ["موبایل", <a href={`tel:${c.phone}`}><bdi>{fa(c.phone)}</bdi></a>]] as [string, React.ReactNode][]), ["زمین", landTitle(land)], ["مساحت", `${num(land.area)} متر مربع`], ["زمان انجام", s.sla], ...(c.expert ? [["کارشناس", c.expert] as [string, string]] : []), ...(c.parts?.length ? [["کمک‌ها", c.parts.join("، ")] as [string, string]] : []), ...(s.offices.length ? [["اداره‌ها", s.offices.join("، ")] as [string, string]] : [])]} />
            {Object.keys(c.docs).length > 0 && <div className="grid gap-3 border-t pt-4"><h3 className="flex items-center gap-1.5 text-sm font-medium">مدارک<NewDot id="files" /></h3><ul className="grid gap-3 text-sm">{Object.entries(c.docs).map(([k, x]) => <li key={k} className="grid gap-0.5"><span>{k}</span><DocLink d={x} /></li>)}</ul></div>}
            {c.note && <div className="grid gap-1.5 border-t pt-4"><h3 className="text-sm font-medium">توضیح مشتری</h3><p className="text-sm leading-6 whitespace-pre-line text-muted-foreground">{c.note}</p></div>}
          </CardContent>
        </Card>
      </div>
    </Page>
  );
}
