import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Bookmark, ChevronDown, ChevronUp, GitCompareArrows, Layers as LayersIcon, LoaderCircle, LocateFixed, MousePointerClick, PenTool, Undo2, X } from "lucide-react";
import { snap, type Drawing } from "@/studio/Sketch";
import { LandMap, type Focus, type Layers, type Theme } from "@/studio/LandMap";
import { toast } from "sonner";
import { analyse, landTitle, num, resolveLand, toLocal, type Hit, type Land, type LandRef, type Village } from "@/studio/land";
import { cn } from "@/studio/lib/utils";
import { accountOf, orderFor, sameLand, setDraft, toggleCompare, toggleSaved, useStore } from "@/studio/store";
import { bbox, crosses, inPoly, lineLength, ringArea, type Ring } from "@/studio/geo";
import { Checks, Facts, FAMILIES, NewDot, PlanBars, SearchBox, STREETS, useAnalysis } from "@/studio/components/land";
import { Compare, MOST } from "@/studio/components/compare";
import { Button } from "@/studio/components/ui/button";
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuTrigger } from "@/studio/components/ui/dropdown-menu";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/studio/components/ui/empty";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/studio/components/ui/tabs";
import { ToggleGroup, ToggleGroupItem } from "@/studio/components/ui/toggle-group";

/** Neshan's street map lies under the land layers when its key is set; otherwise the land layers stand alone. */
const NeshanMap = STREETS ? lazy(() => import("@/studio/NeshanMap")) : null;

const THEMES: [Theme, string][] = [["now", "وضع موجود"], ["plan", "طرح هادی"], ["value", "ارزش"]];
const LAYERS: [keyof Layers, string][] = [["limit", "محدوده‌ی روستا"], ["roads", "معابر"], ["power", "خط برق"]];
const VALUES = [["v1", "کم"], ["v2", "متوسط"], ["v3", "زیاد"]];

export function MapPage({ v, code }: { v: Village; code: string }) {
  const store = useStore();
  const { compare } = store;
  const [theme, setTheme] = useState<Theme>("now");
  const [layers, setLayers] = useState<Layers>({ limit: true, roads: false, power: false });
  const [focus, setFocus] = useState<Focus | null>(null);
  const [drawing, setDrawing] = useState(location.hash === "#map-draw");
  const [past, setPast] = useState<Ring[]>([[]]); // every step of the drawing, the last one current
  const points = past[past.length - 1];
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
    setArea(null); setDrawing(false); setPast([[]]); setOpen(true); setComparing(false);
    const p = v.parcels.find((q) => q.code === code);
    if (p) setFocus({ x: p.c[0], y: p.c[1], box: bbox(p.g[0]), n: Date.now() });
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
  const pick = (h: Hit) => { if (h.code && !drawing) select(h.code); if (!h.code || showCompare || drawing) setFocus({ x: h.x, y: h.y, n: Date.now() }); };
  const [finding, setFinding] = useState(false);
  const here = () => {
    setFinding(true);
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      setFinding(false);
      const [x, y] = toLocal(v, coords.latitude, coords.longitude);
      const p = v.parcels.find((q) => inPoly(x, y, q.g));
      if (p) return pick({ kind: "parcel", label: "", hint: "", x, y, code: p.code });
      const [a, b, c, d] = bbox(v.parcels.flatMap((q) => q.c));
      if (!neshan && (x < a || x > c || y < b || y > d)) return void toast(`شما بیرون از نقشه‌ی ${v.name} هستید`);
      setFocus({ x, y, n: Date.now() });
      toast("این‌جا قطعه‌ای ثبت نشده؛ محدوده را رسم کنید");
    }, (e) => {
      setFinding(false);
      toast.error(e.code === e.PERMISSION_DENIED ? "اجازه‌ی مکان‌یابی داده نشد. از تنظیمات مرورگر بازش کنید." : "جای شما پیدا نشد. دوباره امتحان کنید.");
    }, { enableHighAccuracy: true, timeout: 15000 });
  };
  const stopDraw = () => { setDrawing(false); setPast([[]]); };
  const startDraw = (from: Ring = []) => { setArea(null); setPast([from]); setDrawing(true); setComparing(false); if (code) location.hash = "map"; };
  const crossed = useMemo(() => crosses(points), [points]);
  const ready = points.length >= 6 && !crossed && ringArea(points) >= 1;
  const finish = () => {
    if (!ready) return;
    const box = bbox(points);
    setArea([...points, points[0], points[1]]); stopDraw(); setOpen(true);
    setFocus({ x: (box[0] + box[2]) / 2, y: (box[1] + box[3]) / 2, box, n: Date.now() }); // the details card may have covered it
  };
  const undo = () => setPast((p) => (p.length > 1 ? p.slice(0, -1) : p));
  const sketch: Drawing = {
    points, done: finish, change: (r) => setPast((p) => [...p, r]),
    tap: (x, y, scale) => setPast((p) => {
      const now = p[p.length - 1];
      const s = snap(v, x, y, scale);
      // The second tap of a double tap lands on the corner the first one made.
      if (now.length && Math.hypot(now[now.length - 2] - s.x, now[now.length - 1] - s.y) < 8 * scale) return p;
      return [...p, [...now, s.x, s.y]];
    }),
  };
  const keys = useRef({ undo, finish, stopDraw });
  keys.current = { undo, finish, stopDraw };
  useEffect(() => {
    if (!drawing) return;
    const press = (e: KeyboardEvent) => {
      if ((e.target as Element).closest("input, textarea, button, [role=menu]")) return;
      if (e.key === "Escape") keys.current.stopDraw();
      else if (e.key === "Enter") keys.current.finish();
      else if (e.key === "Backspace" || (e.key === "z" && (e.ctrlKey || e.metaKey))) { e.preventDefault(); keys.current.undo(); }
    };
    addEventListener("keydown", press);
    return () => removeEventListener("keydown", press);
  }, [drawing]);
  const ref: LandRef = area ? { ring: area } : { code };
  const saved = accountOf(store).saved.some((x) => sameLand(x, ref));
  const order = () => { setDraft({ land: ref, stage: store.draft.stage === 2 ? 2 : 1 }); location.hash = "order"; };

  const body = showCompare ? (
    <Compare rows={rows} onOpen={() => setComparing(false)} />
  ) : land && a ? (
    <Tabs defaultValue="checks">
      <TabsList className="w-full"><TabsTrigger value="checks">بررسی</TabsTrigger><TabsTrigger value="plan">طرح هادی</TabsTrigger><TabsTrigger value="facts">مشخصات</TabsTrigger></TabsList>
      <TabsContent value="checks" className="pt-3"><Checks a={a} onAsk={(s) => orderFor(ref, s)} /></TabsContent>
      <TabsContent value="plan" className="pt-3"><PlanBars a={a} /></TabsContent>
      <TabsContent value="facts" className="pt-3"><Facts l={land} /></TabsContent>
    </Tabs>
  ) : null;

  const selected = useMemo(() => (showCompare ? compare : area || !code ? [] : [code]), [showCompare, compare, area, code]);
  const map = { v, theme, layers, selected, area: showCompare ? null : area, focus, drawing: drawing ? sketch : null, onSelect: select };

  return (
    <div className="relative flex h-[calc(100svh-7.25rem-env(safe-area-inset-bottom))] overflow-hidden md:h-[calc(100svh-3.5rem)]">
      <aside data-cover={body ? "" : undefined} className={cn(
        "z-10 flex flex-col bg-background max-md:absolute max-md:inset-x-0 max-md:bottom-0 max-md:rounded-t-xl max-md:border-t max-md:shadow-lg md:w-80 md:shrink-0 md:border-e lg:w-96",
        !body && "max-md:hidden", open ? "max-md:max-h-[58%]" : "",
      )}>
        <div className="hidden border-b p-4 md:block"><SearchBox v={v} streets={neshan} id="map-search" onPick={pick} hint="قطعه، خیابان، مختصات" /></div>
        {body ? (
          <>
            <div className="flex items-center gap-3 p-4 pb-3">
              <div className="grid gap-0.5"><h1 className="text-lg font-semibold">{showCompare ? "مقایسه‌ی زمین‌ها" : landTitle(land!)}</h1>{!showCompare && <p className="text-sm text-muted-foreground">{num(land!.area)} متر مربع، {land!.nb || v.name}</p>}</div>
              {!showCompare && <Button size="icon" variant="ghost" className="relative ms-auto" aria-pressed={saved} aria-label={saved ? "برداشتن از زمین‌ها" : "ذخیره‌ی زمین"} title={saved ? "برداشتن از زمین‌ها" : "ذخیره‌ی زمین"} onClick={() => toggleSaved(ref)}><Bookmark className={cn(saved && "fill-current")} /><span className="absolute end-1 top-1 flex"><NewDot id="save" /></span></Button>}
              {showCompare && <Button size="sm" variant="ghost" className="ms-auto" onClick={() => setComparing(false)}><X />بستن</Button>}
              <Button size="icon" variant="ghost" className="md:hidden" aria-expanded={open} aria-label={open ? "کوچک کردن" : "باز کردن"} onClick={() => setOpen(!open)}>{open ? <ChevronDown /> : <ChevronUp />}</Button>
            </div>
            <div className={cn("min-h-0 flex-1 overflow-y-auto px-4 pb-4", !open && "max-md:hidden")}>{body}</div>
            {!showCompare && (
              <div className={cn("flex gap-2 border-t p-4 max-md:py-3", !open && "max-md:hidden")}>
                <Button className="flex-1" onClick={order}>ثبت درخواست</Button>
                {land!.drawn ? <Button variant="outline" onClick={() => startDraw(area!.slice(0, -2))}><PenTool />ویرایش</Button> : <Button variant="outline" onClick={startCompare}><GitCompareArrows />مقایسه</Button>}
              </div>
            )}
          </>
        ) : (
          <Empty><EmptyHeader><EmptyMedia variant="icon">{drawing ? <PenTool /> : <MousePointerClick />}</EmptyMedia><EmptyTitle>{drawing ? "محدوده‌ی زمین را بکشید" : "یک زمین انتخاب کنید"}</EmptyTitle><EmptyDescription>{drawing ? "روی گوشه‌ها به ترتیب بزنید. گوشه‌ها را می‌شود کشید و نقطه‌ی وسط هر ضلع گوشه‌ی تازه می‌سازد. با زدن گوشه‌ی اول، رسم تمام می‌شود." : "روی نقشه بزنید یا جستجو کنید تا بررسی اولیه‌اش این‌جا باز شود."}</EmptyDescription></EmptyHeader></Empty>
        )}
      </aside>

      <div className="relative min-w-0 flex-1">
        {NeshanMap && neshan ? <Suspense><NeshanMap {...map} onFail={() => { setNeshan(false); toast.error("نقشه‌ی نشان باز نشد؛ لایه‌های زمین بدون آن نشان داده می‌شود"); }} /></Suspense> : <LandMap {...map} />}

        <div className="pointer-events-none absolute inset-x-3 top-3 z-10 grid gap-2 *:pointer-events-auto">
          <SearchBox v={v} streets={neshan} id="map-search-phone" onPick={pick} hint="قطعه، خیابان، مختصات" className="md:hidden" />
          <div className="flex w-fit max-w-full flex-wrap gap-2">
            <ToggleGroup type="single" variant="outline" value={theme} onValueChange={(t) => t && setTheme(t as Theme)} aria-label="رنگ نقشه" className="bg-background shadow-xs">
              {THEMES.map(([id, t]) => <ToggleGroupItem key={id} value={id} className="px-3">{t}</ToggleGroupItem>)}
            </ToggleGroup>
            <DropdownMenu>
              <DropdownMenuTrigger asChild><Button variant="outline" className="dark:bg-background" aria-label="لایه‌ها"><LayersIcon /><span className="max-sm:sr-only">لایه‌ها</span></Button></DropdownMenuTrigger>
              <DropdownMenuContent align="start">{LAYERS.map(([id, t]) => <DropdownMenuCheckboxItem key={id} checked={layers[id]} onSelect={(e) => e.preventDefault()} onCheckedChange={(on) => setLayers({ ...layers, [id]: on })}>{t}</DropdownMenuCheckboxItem>)}</DropdownMenuContent>
            </DropdownMenu>
            <Button variant={drawing ? "default" : "outline"} className={cn(!drawing && "dark:bg-background")} aria-label="رسم محدوده" onClick={() => (drawing ? stopDraw() : startDraw())}><PenTool /><span className="max-sm:sr-only">{drawing ? "لغو رسم" : "رسم محدوده"}</span><NewDot id="draw" /></Button>
            {"geolocation" in navigator && !drawing && <Button variant="outline" className="dark:bg-background" aria-label="الان سر زمینم" disabled={finding} onClick={here}>{finding ? <LoaderCircle className="animate-spin" /> : <LocateFixed />}<span className="max-lg:sr-only">الان سر زمینم</span><NewDot id="here" /></Button>}
            {compare.length > 0 && <Button variant={comparing ? "default" : "outline"} className={cn(!comparing && "dark:bg-background")} onClick={() => { setComparing(!comparing); setOpen(true); }}><GitCompareArrows />مقایسه ({num(compare.length)})<NewDot id="compare" /></Button>}
          </div>
        </div>

        {drawing ? (
          <div role="status" data-bottom className="absolute inset-x-3 bottom-3 z-10 mx-auto flex max-w-lg flex-wrap items-center gap-2 rounded-lg border bg-background p-3 shadow-md">
            <p className={cn("grow text-sm max-sm:basis-full", crossed && "text-destructive")}>{crossed ? "ضلع‌ها از روی هم رد شده‌اند؛ یکی از گوشه‌ها را جابه‌جا کنید."
              : !points.length ? "روی گوشه‌ی اول زمین بزنید." : points.length < 6 ? "گوشه‌های بعدی را به ترتیب بزنید."
              : `${num(ringArea(points))} متر مربع، محیط ${num(lineLength([...points, points[0], points[1]]))} متر`}</p>
            <Button variant="ghost" size="sm" className="sm:hidden" onClick={stopDraw}>لغو</Button>
            <Button variant="outline" size="sm" className="max-sm:flex-1" disabled={past.length < 2} onClick={undo}><Undo2 />برگشت</Button>
            <Button size="sm" className="max-sm:flex-1" disabled={!ready} onClick={finish}>پایان رسم</Button>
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
