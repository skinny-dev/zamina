import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { Bookmark, ChevronDown, ChevronUp, GitCompareArrows, Layers as LayersIcon, MousePointerClick, PenTool, Undo2, X } from "lucide-react";
import { LandMap, type Layers, type Theme } from "@/LandMap";
import { toast } from "sonner";
import { analyse, landTitle, num, resolveLand, type Hit, type Land, type LandRef, type Village } from "@/land";
import { cn } from "@/lib/utils";
import { accountOf, sameLand, setDraft, toggleCompare, toggleSaved, useStore } from "@/store";
import { bbox, ringArea, type Ring } from "@/geo";
import { Checks, Facts, FAMILIES, NewDot, PlanBars, SearchBox, useAnalysis } from "@/components/land";
import { Compare, MOST } from "@/components/compare";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

/** Neshan's street map lies under the land layers when its key is set; otherwise the land layers stand alone. */
const NeshanMap = import.meta.env.VITE_NESHAN_MAP_KEY ? lazy(() => import("@/NeshanMap")) : null;

const THEMES: [Theme, string][] = [["now", "وضع موجود"], ["plan", "طرح هادی"], ["value", "ارزش"]];
const LAYERS: [keyof Layers, string][] = [["limit", "محدوده‌ی روستا"], ["roads", "معابر"], ["power", "خط برق"]];
const VALUES = [["v1", "کم"], ["v2", "متوسط"], ["v3", "زیاد"]];

export function MapPage({ v, code }: { v: Village; code: string }) {
  const store = useStore();
  const { compare } = store;
  const [theme, setTheme] = useState<Theme>("now");
  const [layers, setLayers] = useState<Layers>({ limit: true, roads: false, power: false });
  const [focus, setFocus] = useState<{ x: number; y: number; zoom?: number; n: number } | null>(null);
  const [drawing, setDrawing] = useState(location.hash === "#map-draw");
  const [points, setPoints] = useState<Ring>([]);
  const [area, setArea] = useState<Ring | null>(null);
  const [open, setOpen] = useState(true);
  const [comparing, setComparing] = useState(false);
  const [neshan, setNeshan] = useState(!!NeshanMap);

  const land = useMemo<Land | null>(() => (area ? resolveLand(v, { ring: area }) : code ? resolveLand(v, { code }) : null), [v, code, area]);
  const a = useAnalysis(v, land);

  useEffect(() => {
    const at = location.hash.match(/^#map-(-?\d+)x(-?\d+)$/);
    if (at) setFocus({ x: +at[1], y: +at[2], n: Date.now() });
  }, []);
  useEffect(() => {
    if (!code) return;
    setArea(null); setDrawing(false); setPoints([]); setOpen(true); setComparing(false);
    const p = v.parcels.find((q) => q.code === code);
    if (p) setFocus({ x: p.c[0], y: p.c[1], n: Date.now() });
  }, [code, v]);

  const rows = useMemo(() => (comparing ? compare.map((c) => resolveLand(v, { code: c })).filter((l): l is Land => !!l).map((l) => ({ l, a: analyse(v, l) })) : []), [v, comparing, compare]);
  const showCompare = comparing && rows.length > 0;

  // While comparing, a land picked on the map or found by search joins the comparison.
  const add = (c: string) => {
    if (compare.includes(c)) return;
    if (compare.length === MOST) toast(`تا ${num(MOST)} زمین را می‌شود کنار هم گذاشت. اول یکی را بردارید.`);
    else toggleCompare(c);
  };
  const startCompare = () => { add(code); setComparing(true); setOpen(true); };
  const select = (c: string) => { if (!c) return; if (showCompare) return add(c); setArea(null); setComparing(false); location.hash = `p-${c}`; };
  const pick = (h: Hit) => { if (h.code) select(h.code); if (!h.code || showCompare) setFocus({ x: h.x, y: h.y, n: Date.now() }); };
  const startDraw = () => { setArea(null); setPoints([]); setDrawing(true); setComparing(false); if (code) location.hash = "map"; };
  const finish = () => {
    const [x1, y1, x2, y2] = bbox(points);
    setArea([...points, points[0], points[1]]); setPoints([]); setDrawing(false); setOpen(true);
    setFocus({ x: (x1 + x2) / 2, y: (y1 + y2) / 2, n: Date.now() }); // the details card may have covered it
  };
  const ref: LandRef = area ? { ring: area } : { code };
  const saved = accountOf(store).saved.some((x) => sameLand(x, ref));
  const order = () => { setDraft({ land: ref, stage: 1 }); location.hash = "order"; };

  const body = showCompare ? (
    <Compare rows={rows} onOpen={() => setComparing(false)} />
  ) : land && a ? (
    <Tabs defaultValue="checks">
      <TabsList className="w-full"><TabsTrigger value="checks">بررسی</TabsTrigger><TabsTrigger value="plan">طرح هادی</TabsTrigger><TabsTrigger value="facts">مشخصات</TabsTrigger></TabsList>
      <TabsContent value="checks" className="pt-3"><Checks a={a} /></TabsContent>
      <TabsContent value="plan" className="pt-3"><PlanBars a={a} /></TabsContent>
      <TabsContent value="facts" className="pt-3"><Facts l={land} /></TabsContent>
    </Tabs>
  ) : null;

  const selected = useMemo(() => (showCompare ? compare : area || !code ? [] : [code]), [showCompare, compare, area, code]);
  const map = { v, theme, layers, selected, area: showCompare ? null : area, focus, drawing, points, onPoint: (x: number, y: number) => setPoints((p) => [...p, x, y]), onSelect: select };

  return (
    <div className="relative flex h-[calc(100svh-7.25rem-env(safe-area-inset-bottom))] overflow-hidden md:h-[calc(100svh-3.5rem)]">
      <aside data-cover={body ? "" : undefined} className={cn(
        "z-10 flex flex-col bg-background max-md:absolute max-md:inset-x-0 max-md:bottom-0 max-md:rounded-t-xl max-md:border-t max-md:shadow-lg md:w-80 md:shrink-0 md:border-e lg:w-96",
        !body && "max-md:hidden", open ? "max-md:max-h-[58%]" : "",
      )}>
        <div className="hidden border-b p-4 md:block"><SearchBox v={v} id="map-search" onPick={pick} hint="قطعه، خیابان، مختصات" /></div>
        {body ? (
          <>
            <div className="flex items-center gap-3 p-4 pb-3">
              <div className="grid gap-0.5"><h1 className="text-lg font-semibold">{showCompare ? "مقایسه‌ی زمین‌ها" : landTitle(land!)}</h1>{!showCompare && <p className="text-sm text-muted-foreground">{num(land!.area)} متر مربع، {land!.nb || v.name}</p>}</div>
              {!showCompare && <Button size="icon" variant="ghost" className="relative ms-auto" aria-pressed={saved} aria-label={saved ? "حذف از زمین‌های من" : "ذخیره در زمین‌های من"} title={saved ? "حذف از زمین‌های من" : "ذخیره در زمین‌های من"} onClick={() => toggleSaved(ref)}><Bookmark className={cn(saved && "fill-current")} /><span className="absolute end-1 top-1 flex"><NewDot id="save" /></span></Button>}
              {showCompare && <Button size="sm" variant="ghost" className="ms-auto" onClick={() => setComparing(false)}><X />بستن</Button>}
              <Button size="icon" variant="ghost" className="md:hidden" aria-expanded={open} aria-label={open ? "کوچک کردن" : "باز کردن"} onClick={() => setOpen(!open)}>{open ? <ChevronDown /> : <ChevronUp />}</Button>
            </div>
            <div className={cn("min-h-0 flex-1 overflow-y-auto px-4 pb-4", !open && "max-md:hidden")}>{body}</div>
            {!showCompare && (
              <div className={cn("flex gap-2 border-t p-4 max-md:py-3", !open && "max-md:hidden")}>
                <Button className="flex-1" onClick={order}>ثبت درخواست</Button>
                {!land!.drawn && <Button variant="outline" onClick={startCompare}><GitCompareArrows />مقایسه</Button>}
              </div>
            )}
          </>
        ) : (
          <Empty><EmptyHeader><EmptyMedia variant="icon"><MousePointerClick /></EmptyMedia><EmptyTitle>یک زمین انتخاب کنید</EmptyTitle><EmptyDescription>روی نقشه بزنید یا جستجو کنید تا بررسی اولیه‌اش این‌جا باز شود.</EmptyDescription></EmptyHeader></Empty>
        )}
      </aside>

      <div className="relative min-w-0 flex-1">
        {NeshanMap && neshan ? <Suspense><NeshanMap {...map} onFail={() => { setNeshan(false); toast.error("نقشه‌ی نشان باز نشد؛ لایه‌های زمین بدون آن نشان داده می‌شود"); }} /></Suspense> : <LandMap {...map} />}

        <div className="pointer-events-none absolute inset-x-3 top-3 z-10 grid gap-2 *:pointer-events-auto">
          <SearchBox v={v} id="map-search-phone" onPick={pick} hint="قطعه، خیابان، مختصات" className="md:hidden" />
          <div className="flex w-fit max-w-full flex-wrap gap-2">
            <ToggleGroup type="single" variant="outline" value={theme} onValueChange={(t) => t && setTheme(t as Theme)} aria-label="رنگ نقشه" className="bg-background shadow-xs">
              {THEMES.map(([id, t]) => <ToggleGroupItem key={id} value={id} className="px-3">{t}</ToggleGroupItem>)}
            </ToggleGroup>
            <DropdownMenu>
              <DropdownMenuTrigger asChild><Button variant="outline" className="dark:bg-background" aria-label="لایه‌ها"><LayersIcon /><span className="max-sm:sr-only">لایه‌ها</span></Button></DropdownMenuTrigger>
              <DropdownMenuContent align="start">{LAYERS.map(([id, t]) => <DropdownMenuCheckboxItem key={id} checked={layers[id]} onSelect={(e) => e.preventDefault()} onCheckedChange={(on) => setLayers({ ...layers, [id]: on })}>{t}</DropdownMenuCheckboxItem>)}</DropdownMenuContent>
            </DropdownMenu>
            <Button variant={drawing ? "default" : "outline"} className={cn(!drawing && "dark:bg-background")} aria-label="رسم محدوده" onClick={drawing ? () => { setDrawing(false); setPoints([]); } : startDraw}><PenTool /><span className="max-sm:sr-only">{drawing ? "لغو رسم" : "رسم محدوده"}</span><NewDot id="draw" /></Button>
            {compare.length > 0 && <Button variant={comparing ? "default" : "outline"} className={cn(!comparing && "dark:bg-background")} onClick={() => { setComparing(!comparing); setOpen(true); }}><GitCompareArrows />مقایسه ({num(compare.length)})<NewDot id="compare" /></Button>}
          </div>
        </div>

        {drawing ? (
          <div role="status" data-bottom className="absolute inset-x-3 bottom-3 z-10 mx-auto flex max-w-lg flex-wrap items-center gap-2 rounded-lg border bg-background p-3 shadow-md">
            <p className="grow text-sm max-sm:basis-full">{points.length < 6 ? "روی گوشه‌های زمین بزنید؛ دست‌کم سه گوشه." : `${num(points.length / 2)} گوشه، ${num(ringArea(points))} متر مربع`}</p>
            <Button variant="outline" size="sm" className="max-sm:flex-1" disabled={!points.length} onClick={() => setPoints(points.slice(0, -2))}><Undo2 />حذف آخری</Button>
            <Button size="sm" className="max-sm:flex-1" disabled={points.length < 6} onClick={finish}>پایان رسم</Button>
          </div>
        ) : (
          <ul data-bottom className={cn("absolute end-16 bottom-3 z-10 flex flex-wrap gap-x-3 gap-y-1 rounded-md border bg-background px-3 py-2 text-xs max-md:start-3", body && "max-md:hidden")}>
            {(theme === "value" ? VALUES : Object.entries(FAMILIES).map(([k, t]) => [`u-${k}`, t])).map(([k, t]) => <li key={k} className="flex items-center gap-1.5"><i className="size-3 rounded-xs" style={{ background: `var(--${k})` }} />{t}</li>)}
          </ul>
        )}
      </div>
    </div>
  );
}
