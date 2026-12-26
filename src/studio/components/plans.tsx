import { useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import type { Feature } from "geojson";
import { Layers, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { bbox } from "@/studio/geo";
import { columnsOf, readPlanFile, toShapes } from "@/studio/import";
import { num, type Village } from "@/studio/land";
import { kindsOf, legendOf, type PlanShape } from "@/studio/plan";
import { call, refresh, useStore } from "@/studio/store";
import { path } from "@/studio/components/land";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/studio/components/ui/alert-dialog";
import { Button } from "@/studio/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/studio/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/studio/components/ui/empty";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldTitle } from "@/studio/components/ui/field";
import { Input } from "@/studio/components/ui/input";
import { Item, ItemActions, ItemContent, ItemGroup, ItemTitle } from "@/studio/components/ui/item";
import { ToggleGroup, ToggleGroupItem } from "@/studio/components/ui/toggle-group";

/** The plan as the map will colour it. */
function Preview({ shapes }: { shapes: PlanShape[] }) {
  const [a, b, c, d] = bbox(shapes.flatMap((s) => { const q = bbox(s.g[0]); return [...q]; }));
  const kinds = kindsOf(shapes);
  return (
    <div className="grid gap-3">
      <svg className="aspect-video w-full rounded-md bg-map" viewBox={`${a} ${-d} ${c - a || 1} ${d - b || 1}`} role="img" aria-label="پیش‌نمایش طرح">
        {shapes.map((s, i) => { const colour = `var(--${kinds.get(s.u)})`; return s.line ? <path key={i} d={path(s.g).replaceAll("Z", "")} fill="none" stroke={colour} strokeWidth={2} vectorEffect="non-scaling-stroke" /> : <path key={i} d={path(s.g)} fill={colour} fillRule="evenodd" />; })}
      </svg>
      <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs">{legendOf(shapes).map(([k, t]) => <li key={k} className="flex items-center gap-1.5"><i className="size-3 rounded-xs" style={{ background: `var(--${k})` }} />{t}</li>)}</ul>
    </div>
  );
}

/** The map's extra plans: the admin adds one from a file, and everyone sees it in the layers menu. */
export function Plans({ v }: { v: Village }) {
  const { plans } = useStore();
  const [name, setName] = useState("");
  const [features, setFeatures] = useState<Feature[]>([]);
  const [column, setColumn] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [turn, setTurn] = useState(0); // a new file input each time, because its value can't be set
  const columns = useMemo(() => columnsOf(features), [features]);
  const [shapes, wrong] = useMemo((): [PlanShape[], string] => {
    if (!features.length) return [[], ""];
    try { return [toShapes(v, features, column, name.trim() || "طرح"), ""]; } catch (e) { return [[], (e as Error).message]; }
  }, [v, features, column, name]);

  const choose = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    setFeatures([]); setError("");
    if (!file) return;
    setBusy(true);
    try {
      const found = await readPlanFile(file);
      setFeatures(found); setColumn(columnsOf(found)[0] ?? "");
      setName((typed) => (typed.trim() ? typed : file.name.replace(/\.[^.]+$/, "").slice(0, 60)));
    } catch (x) { setError((x as Error).message); } finally { setBusy(false); }
  };
  const add = async (e: FormEvent) => {
    e.preventDefault();
    if (!shapes.length) return setError(wrong || "فایل طرح را انتخاب کنید.");
    setBusy(true); setError("");
    try {
      await call("plans", "POST", { name, shapes });
      await refresh();
      toast.success(`${name.trim()} به لایه‌های نقشه اضافه شد`);
      setName(""); setFeatures([]); setColumn(""); setTurn(turn + 1);
    } catch (x) { setError((x as Error).message); } finally { setBusy(false); }
  };
  const remove = async (id: string, was: string) => {
    try { await call(`plans/${id}`, "DELETE"); toast.success(`${was} برداشته شد`); } catch (x) { toast.error((x as Error).message); }
    await refresh();
  };

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_26rem]">
      {plans.length === 0 ? <Empty className="border border-dashed"><EmptyHeader><EmptyMedia variant="icon"><Layers /></EmptyMedia><EmptyTitle>هنوز طرحی اضافه نشده</EmptyTitle><EmptyDescription>استاندارد، ماهواره، طرح هادی و ارزش همیشه روی نقشه هستند.</EmptyDescription></EmptyHeader></Empty> : (
        <ItemGroup className="overflow-hidden rounded-xl border bg-card *:not-last:border-b-border">{plans.map((x) => (
          <Item key={x.id} className="rounded-none">
            <ItemContent className="min-w-0"><ItemTitle>{x.name}</ItemTitle></ItemContent>
            <ItemActions><AlertDialog>
              <AlertDialogTrigger asChild><Button size="icon" variant="ghost" aria-label={`برداشتن ${x.name}`} title="برداشتن"><Trash2 /></Button></AlertDialogTrigger>
              <AlertDialogContent><AlertDialogHeader><AlertDialogTitle>{x.name} برداشته شود؟</AlertDialogTitle><AlertDialogDescription>این طرح از لایه‌های نقشه پاک می‌شود. برای برگرداندنش باید فایل را دوباره بدهید.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>انصراف</AlertDialogCancel><AlertDialogAction onClick={() => remove(x.id, x.name)}>برداشتن</AlertDialogAction></AlertDialogFooter></AlertDialogContent>
            </AlertDialog></ItemActions>
          </Item>
        ))}</ItemGroup>
      )}
      <Card><CardHeader><CardTitle>افزودن طرح</CardTitle><CardDescription>طرح تازه در «لایه‌ها»ی نقشه برای همه دیده می‌شود.</CardDescription></CardHeader><CardContent>
        <form onSubmit={add}><FieldGroup className="gap-5">
          <Field><FieldLabel htmlFor="plan-file">فایل طرح</FieldLabel><Input key={turn} id="plan-file" type="file" accept=".geojson,.json,.kml,.zip" onChange={choose} /><FieldDescription>GeoJSON، KML یا ZIP شیپ‌فایل</FieldDescription></Field>
          <Field><FieldLabel htmlFor="plan-name">نام طرح</FieldLabel><Input id="plan-name" required minLength={2} maxLength={60} value={name} onChange={(e) => setName(e.target.value)} /></Field>
          {columns.length > 0 && <Field><FieldTitle>رنگ‌ها از روی کدام ستون باشد؟</FieldTitle><ToggleGroup type="single" variant="outline" spacing={2} value={column || "-"} onValueChange={(x) => x && setColumn(x === "-" ? "" : x)} aria-label="ستون رنگ" className="flex-wrap">{columns.map((k) => <ToggleGroupItem key={k} value={k} className="px-3">{k}</ToggleGroupItem>)}<ToggleGroupItem value="-" className="px-3">یک‌رنگ</ToggleGroupItem></ToggleGroup></Field>}
          {shapes.length > 0 && <Field><FieldTitle>پیش‌نمایش، {num(shapes.length)} شکل</FieldTitle><Preview shapes={shapes} /></Field>}
          {(error || wrong) && <FieldError>{error || wrong}</FieldError>}
          <Button type="submit" disabled={busy || !shapes.length}>افزودن به نقشه</Button>
        </FieldGroup></form>
      </CardContent></Card>
    </div>
  );
}
