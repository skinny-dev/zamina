import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Bookmark, ChevronDown, ChevronUp, ClipboardCheck, GitCompareArrows, Layers as LayersIcon, LoaderCircle, LocateFixed, MapPin, Minus, PanelLeft, PenTool, Plus, ScanSearch, Undo2, X } from "lucide-react";
import { snap, type Drawing } from "@/studio/Sketch";
import { LandMap, type Focus, type Layers, type Theme } from "@/studio/LandMap";
import type { Tip } from "@/studio/Callout";
import { AccountButton, Logo } from "@/studio/components/nav";
import { Rail, type Stop } from "@/studio/components/rail";
import { Picker } from "@/studio/components/picker";
import { toast } from "sonner";
import { analyse, landTitle, num, resolveLand, toLocal, type Hit, type Land, type LandRef, type Village } from "@/studio/land";
import { cn } from "@/studio/lib/utils";
import { accountOf, orderFor, planShapes, sameLand, setDraft, toggleCompare, toggleSaved, useStore } from "@/studio/store";
import { legendOf, type PlanShape } from "@/studio/plan";
import { SATELLITE } from "@/studio/satellite";
import { bbox, crosses, inPoly, lineLength, ringArea, type Ring } from "@/studio/geo";
import { Checks, Facts, FAMILIES, NewDot, PlanBars, SearchBox, STREETS, Tile, useAnalysis } from "@/studio/components/land";
import { Compare, MOST } from "@/studio/components/compare";
import { Button, NextButton } from "@/studio/components/ui/button";
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuItem, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/studio/components/ui/dropdown-menu";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/studio/components/ui/tabs";

/** Neshan's street map lies under the land layers when its key is set; otherwise the land layers stand alone. */
const NeshanMap = STREETS ? lazy(() => import("@/studio/NeshanMap")) : null;

const THEMES: [Theme, string][] = [["now", "استاندارد"], ["satellite", "ماهواره"], ["plan", "طرح هادی"], ["value", "ارزش"]];
const LAYERS: [keyof Layers, string][] = [["limit", "محدوده‌ی روستا"], ["roads", "معابر"], ["power", "خط برق"]];
const VALUES = [["v1", "کم"], ["v2", "متوسط"], ["v3", "زیاد"]];

/** The "new" mark on the corner of an icon button. */
const Dot = ({ id }: { id: string }) => <span className="absolute end-1 top-1 flex"><NewDot id={id} /></span>;

export function MapPage({ v, code }: { v: Village; code: string }) {
  const store = useStore();
  const { compare, plans, me } = store;
  const [theme, setTheme] = useState<Theme>("now");
  const [plan, setPlan] = useState<PlanShape[] | null>(null);
  const added = plans.some((x) => x.id === theme);
  const known = added || THEMES.some(([id]) => id === theme);
  useEffect(() => {
    setPlan(null);
    if (!known) return setTheme("now"); // the plan was removed meanwhile
    if (!added) return;
    let on = true;
    planShapes(theme).then((s) => { if (on) setPlan(s); }, (e: Error) => { if (on) { toast.error(e.message); setTheme("now"); } });
    return () => { on = false; };
  }, [theme, added, known]);
  const [layers, setLayers] = useState<Layers>({ limit: true, roads: false, power: false });
  const [focus, setFocus] = useState<Focus | null>(null);
  const [drawing, setDrawing] = useState(location.hash === "#map-draw");
  const [past, setPast] = useState<Ring[]>([[]]); // every step of the drawing, the last one current
  const points = past[past.length - 1];
  const [area, setArea] = useState<Ring | null>(null);
  const [open, setOpen] = useState(true);
  const [panel, setPanel] = useState(true); // wide screens can hide it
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
    setArea(null); setDrawing(false); setPast([[]]); setOpen(true); setPanel(true); setComparing(false);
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
  const [zoom, setZoom] = useState<{ by: 1 | -1 } | null>(null);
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
    setArea([...points, points[0], points[1]]); stopDraw(); setOpen(true); setPanel(true);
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
  const clear = () => { setArea(null); setComparing(false); if (code) location.hash = "map"; };
  const drop = <Button size="sm" variant="outline" onClick={clear}><X />برداشتن انتخاب</Button>;
  const tip = useMemo<Tip | null>(() => {
    if (!land || showCompare || drawing) return null;
    // The bubble stands on the land's northernmost corner.
    const ring = land.g[0];
    let top = 0;
    for (let i = 2; i < ring.length; i += 2) if (ring[i + 1] > ring[top + 1]) top = i;
    return { x: ring[top], y: ring[top + 1], body: <div className="grid gap-2"><div className="grid gap-0.5"><p className="flex items-center gap-1.5 text-sm font-semibold">{landTitle(land)}<NewDot id="pick" /></p><p className="text-xs leading-5 text-muted-foreground">{num(land.area)} متر مربع. {land.known ? "بررسی رایگانش کنار نقشه است." : "بیرون از لایه‌های ماست و داده‌ای از آن نداریم."}</p></div>{drop}</div> };
  }, [land, showCompare, drawing, code]);
  const legend = (theme === "satellite" ? [] : added ? legendOf(plan ?? []) : theme === "value" ? VALUES : Object.entries(FAMILIES).map(([k, t]) => [`u-${k}`, t])).map(([k, t]) => <li key={k} className="flex items-center gap-1.5"><i className="size-3 rounded-xs" style={{ background: `var(--${k})` }} />{t}</li>);
  const lost = () => void toast.error("عکس ماهواره‌ای باز نشد. اتصال اینترنت را ببینید.", { id: "satellite" });
  const map = { tip, zoom, v, theme, plan, onLost: lost, layers, selected, area: showCompare ? null : area, focus, drawing: drawing ? sketch : null, onSelect: select };

  const save = <Button size="icon" variant="ghost" className="relative" aria-pressed={saved} aria-label={saved ? "برداشتن از زمین‌ها" : "ذخیره‌ی زمین"} title={saved ? "برداشتن از زمین‌ها" : "ذخیره‌ی زمین"} onClick={() => toggleSaved(ref)}><Bookmark className={cn(saved && "fill-current")} /><Dot id="save" /></Button>;
  const stops: Stop[] = [
    { icon: MapPin, title: <>{land ? landTitle(land) : "زمین را انتخاب کنید"}<NewDot id="pick" /></>, text: land ? `${num(land.area)} متر مربع، ${land.known ? land.nb || v.name : "بیرون از داده‌ی ما"}` : "جستجو کنید یا یکی از این دو راه را بردارید.", onOpen: clear, end: save },
    { icon: ScanSearch, title: "بررسی رایگان", text: "محدوده، طرح هادی، مسیل، خط برق و گذر." },
    { icon: ClipboardCheck, title: "ثبت درخواست", text: "خدمت و مدارک را مشخص می‌کنید؛ قیمت را پیش از پرداخت می‌بینید." },
  ];
  const shut = <Button size="sm" variant="ghost" onClick={() => setComparing(false)}><X />بستن</Button>;

  return (
    <div className="relative flex h-[calc(100svh-7.25rem-env(safe-area-inset-bottom))] overflow-hidden md:h-svh">
      <h1 className="sr-only md:hidden">نقشه‌ی زمین</h1>
      <p role="status" className="sr-only">{land && !drawing && !showCompare ? `${landTitle(land)} انتخاب شد، ${num(land.area)} متر مربع.` : ""}</p>
      <aside data-cover={drawing ? undefined : ""} className={cn(
        "z-10 order-last flex flex-col max-md:absolute max-md:inset-x-0 max-md:bottom-0 max-md:rounded-t-xl max-md:border-t max-md:bg-background max-md:shadow-lg md:w-80 md:shrink-0 lg:w-[25rem] xl:w-[29rem]",
        drawing && "max-md:hidden", open ? "max-md:max-h-[58%]" : "", !panel && "md:hidden",
      )}>
        <div className="flex items-center justify-between gap-3 px-4 pt-3 pb-2 max-md:hidden"><Logo /><AccountButton /></div>
        {body && (
          <div className="flex items-center gap-1 p-4 pb-3 md:hidden">
            <div className="grid flex-1 gap-0.5"><h2 className="text-lg leading-7 font-bold">{showCompare ? "مقایسه‌ی زمین‌ها" : landTitle(land!)}</h2>{!showCompare && <p className="text-sm text-muted-foreground">{num(land!.area)} متر مربع، {land!.known ? land!.nb || v.name : "بیرون از داده‌ی ما"}</p>}</div>
            {showCompare ? shut : <>{save}<Button size="icon" variant="ghost" aria-label="برداشتن انتخاب" title="برداشتن انتخاب" onClick={clear}><X /></Button></>}
            <Button size="icon" variant="outline" aria-expanded={open} aria-label={open ? "کوچک کردن" : "باز کردن"} onClick={() => setOpen(!open)}>{open ? <ChevronDown /> : <ChevronUp />}</Button>
          </div>
        )}
        <div className={cn("min-h-0 flex-1 overflow-y-auto px-4 pb-4 md:pt-2", !body && "max-md:pt-4", body && !open && "max-md:hidden")}>
          <div className="mb-5 flex gap-4 max-md:hidden [@media(max-height:30rem)]:hidden"><Tile icon={showCompare ? GitCompareArrows : MapPin} /><div className="grid gap-0.5"><h1 className="flex items-center gap-1.5 text-xl leading-8 font-bold xl:text-[1.6rem] xl:leading-9">{showCompare ? "مقایسه‌ی زمین‌ها" : "گزارش زمین"}<NewDot id="design" /></h1><p className="text-sm leading-6 font-semibold text-muted-foreground">{showCompare ? "هر ردیف یک ویژگی را برای همه‌ی زمین‌ها نشان می‌دهد." : "زمین را روی نقشه نشان بدهید و در چند قدم گزارشش را بگیرید."}</p></div></div>
          {showCompare ? <><div className="mb-3 max-md:hidden">{shut}</div>{body}</> : (
            <Rail sheet stops={stops} now={body ? 1 : 0}>
              {body || <><h2 className="mb-3 flex items-center gap-1.5 text-lg font-bold md:hidden">زمین را انتخاب کنید<NewDot id="pick" /></h2><Picker drawing={drawing} onDraw={(on) => (on ? startDraw() : stopDraw())} /></>}
            </Rail>
          )}
        </div>
        {body && !showCompare && (
          <div className={cn("flex justify-between gap-2 border-t p-4 max-md:py-3", !open && "max-md:hidden")}>
            {land!.drawn ? <Button variant="outline" className="h-11" onClick={() => startDraw(area!.slice(0, -2))}><PenTool />ویرایش</Button> : <Button variant="outline" className="h-11" onClick={startCompare}><GitCompareArrows />مقایسه</Button>}
            <NextButton className="max-md:flex-1" onClick={order}>ثبت درخواست</NextButton>
          </div>
        )}
      </aside>

      <div className={cn("relative min-w-0 flex-1 md:my-2 md:ms-2 md:overflow-hidden md:rounded-xl md:shadow-lift", !panel && "md:me-2")}>
        {NeshanMap && neshan ? <Suspense><NeshanMap {...map} onFail={() => { setNeshan(false); toast.error("نقشه‌ی نشان باز نشد؛ لایه‌های زمین بدون آن نشان داده می‌شود"); }} /></Suspense> : <LandMap {...map} />}

        <div className="pointer-events-none absolute inset-x-2 top-2 z-10 grid gap-2 *:pointer-events-auto">
          <div className="pointer-events-none! relative flex items-start gap-1.5 *:pointer-events-auto">
            <SearchBox v={v} plain streets={neshan} id="map-search" onPick={pick} hint="قطعه، خیابان، مختصات" className="min-w-0 flex-1 md:max-w-72" />
            <div className="pointer-events-none! ms-auto flex gap-1.5 *:pointer-events-auto max-md:absolute max-md:end-0 max-md:top-full max-md:mt-2 max-md:flex-col">
            <DropdownMenu>
              <DropdownMenuTrigger asChild><Button size="icon" variant="outline" className="relative" aria-label="لایه‌ها" title="لایه‌ها"><LayersIcon /><Dot id="tools" /></Button></DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuRadioGroup value={theme} onValueChange={(t) => setTheme(t as Theme)}>{[...THEMES, ...plans.map((x): [Theme, string] => [x.id, x.name])].map(([id, t], i) => <DropdownMenuRadioItem key={id} value={id} onSelect={(e) => e.preventDefault()}><span className="truncate">{t}</span>{(id === "satellite" || i >= THEMES.length) && <NewDot id="layers" />}</DropdownMenuRadioItem>)}</DropdownMenuRadioGroup>
                {me?.role === "ADMIN" && <DropdownMenuItem asChild><a href="#desk-plans"><Plus />افزودن طرح<NewDot id="layers" /></a></DropdownMenuItem>}
                <DropdownMenuSeparator />
                {LAYERS.map(([id, t]) => <DropdownMenuCheckboxItem key={id} checked={layers[id]} onSelect={(e) => e.preventDefault()} onCheckedChange={(on) => setLayers({ ...layers, [id]: on })}>{t}</DropdownMenuCheckboxItem>)}
                {legend.length > 0 && <><DropdownMenuSeparator /><ul aria-label="راهنمای رنگ‌ها" className="grid gap-1.5 px-2 py-1.5 text-xs">{legend}</ul></>}
              </DropdownMenuContent>
            </DropdownMenu>
            {"geolocation" in navigator && !drawing && <Button size="icon" variant="outline" className="relative" aria-label="الان سر زمینم" title="الان سر زمینم" disabled={finding} onClick={here}>{finding ? <LoaderCircle className="animate-spin" /> : <LocateFixed />}<Dot id="here" /></Button>}
            <div role="group" aria-label="بزرگ‌نمایی" className="flex max-md:hidden">
              <Button size="icon" variant="outline" className="rounded-e-none" aria-label="نزدیک‌تر" title="نزدیک‌تر" onClick={() => setZoom({ by: 1 })}><Plus /></Button>
              <Button size="icon" variant="outline" className="rounded-s-none border-s-0" aria-label="دورتر" title="دورتر" onClick={() => setZoom({ by: -1 })}><Minus /></Button>
            </div>
            <Button size="icon" variant="outline" className="relative max-md:hidden" aria-pressed={panel} aria-label={panel ? "بستن پنل" : "باز کردن پنل"} title={panel ? "بستن پنل" : "باز کردن پنل"} onClick={() => setPanel(!panel)}><PanelLeft /><Dot id="panel" /></Button>
            </div>
          </div>
          {compare.length > 0 && !drawing && <Button size="sm" variant={comparing ? "default" : "outline"} className="w-fit" onClick={() => { setComparing(!comparing); setOpen(true); setPanel(true); }}><GitCompareArrows />مقایسه ({num(compare.length)})<NewDot id="compare" /></Button>}
        </div>

        {theme === "satellite" && <p dir="ltr" className={cn("pointer-events-none absolute right-2 z-10 max-w-64 rounded-sm bg-background/85 px-1.5 py-0.5 text-[0.65rem] leading-4 text-muted-foreground", compare.length ? "top-24" : "top-14")}>{SATELLITE.credit}</p>}
        {drawing && (
          <div role="status" data-bottom className="absolute inset-x-3 bottom-3 z-10 mx-auto flex max-w-lg flex-wrap items-center gap-2 rounded-lg border bg-background p-3 shadow-md">
            <p className={cn("grow text-sm max-sm:basis-full", crossed && "text-destructive")}>{crossed ? "ضلع‌ها از روی هم رد شده‌اند؛ یکی از گوشه‌ها را جابه‌جا کنید."
              : !points.length ? "روی گوشه‌ی اول زمین بزنید." : points.length < 6 ? "گوشه‌های بعدی را به ترتیب بزنید."
              : `${num(ringArea(points))} متر مربع، محیط ${num(lineLength([...points, points[0], points[1]]))} متر`}</p>
            <Button variant="ghost" size="sm" className="sm:hidden" onClick={stopDraw}>لغو</Button>
            <Button variant="outline" size="sm" className="max-sm:flex-1" disabled={past.length < 2} onClick={undo}><Undo2 />برگشت</Button>
            <Button size="sm" className="max-sm:flex-1" disabled={!ready} onClick={finish}>پایان رسم</Button>
          </div>
        )}
      </div>
    </div>
  );
}
