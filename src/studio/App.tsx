import { useEffect, useRef, useState } from "react";
import { ChevronLeft, UserRound } from "lucide-react";
import { Direction } from "radix-ui";
import { fa, type Village } from "@/studio/land";
import { unread, useStore, watch } from "@/studio/store";
import { cn } from "@/studio/lib/utils";
import { Count, NewDot, Page } from "@/studio/components/land";
import { Logo, navFor } from "@/studio/components/nav";
import { Toaster } from "@/studio/components/ui/sonner";
import { Home } from "@/studio/pages/Home";
import { MapPage } from "@/studio/pages/MapPage";
import { Order } from "@/studio/pages/Order";
import { Cases, CasePage } from "@/studio/pages/Cases";
import { AccountPage, Shell } from "@/studio/pages/Account";
import { Report, Verify } from "@/studio/pages/Report";
import { ProPage } from "@/studio/pages/Pro";
import { Desk } from "@/studio/pages/Desk";
import "leaflet/dist/leaflet.css";
import "./leaflet.css";

const TITLES: Record<string, string> = { home: "خانه", map: "نقشه", p: "نقشه", order: "ثبت زمین", cases: "پرونده‌ها", case: "پرونده", account: "زمینای من", invoice: "فاکتور", report: "گزارش", pro: "گزارش پرو", verify: "استعلام", desk: "میز کار" };

const read = () => location.hash.slice(1) || "home";

export function App() {
  const [route, setRoute] = useState(read);
  const [village, setVillage] = useState<Village | null>(null);
  const [error, setError] = useState(false);
  const store = useStore();
  const news = unread(store);
  const nav = navFor(store.me);
  useEffect(watch, []);
  useEffect(() => {
    const f = () => { setRoute(read()); scrollTo(0, 0); };
    addEventListener("hashchange", f);
    return () => removeEventListener("hashchange", f);
  }, []);
  useEffect(() => { fetch("/data/village.json").then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status))))).then(setVillage).catch(() => setError(true)); }, []);

  const [page, ...rest] = route.split("-");
  const arg = rest.join("-");
  const theirs = store.cases.some((c) => c.id === arg && !c.mine); // a customer's case, opened by the team
  const tab = page === "p" ? "map" : page === "pro" || (page === "case" && theirs) ? "desk" : ["case", "cases", "report", "invoice"].includes(page) ? "account" : page;

  // A screen reader hears of a new page by its title and by the focus, unless what was used is still there.
  const main = useRef<HTMLElement>(null), was = useRef(route);
  useEffect(() => {
    document.title = `${page === "p" ? `قطعه‌ی ${fa(arg)}` : page === "case" ? `پرونده‌ی ${fa(arg)}` : (TITLES[page] ?? "خانه")} | زمینا`;
    if (was.current === route) return;
    was.current = route;
    if (!main.current?.contains(document.activeElement)) toMain();
  }, [route, village]);
  const toMain = () => {
    const to = [...(main.current?.querySelectorAll<HTMLElement>("h1") ?? [])].find((h) => h.offsetParent) ?? main.current;
    if (to) { to.tabIndex = -1; to.style.outline = "none"; to.focus({ preventScroll: true }); }
  };

  return (
    <Direction.Provider dir="rtl">
      <div className="flex min-h-svh flex-col bg-surface print:bg-white pb-[calc(3.75rem+env(safe-area-inset-bottom))] md:pb-0">
        <button type="button" onClick={toMain} className="sr-only z-50 rounded-md bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground focus:not-sr-only focus:fixed focus:start-2 focus:top-2">رفتن به محتوای اصلی</button>
        <header className={cn("site print:hidden sticky top-0 z-40 h-14 border-b bg-background", tab === "map" && "md:hidden")}>
          <div className="flex h-full items-stretch ps-4 md:ps-6">
            <Logo className="self-center" />
            <nav className="mx-auto hidden items-stretch md:flex" aria-label="بخش‌ها">
              {nav.filter(([id]) => id !== "account").map(([id, label]) => (
                <a key={id} href={`#${id}`} aria-current={tab === id ? "page" : undefined} className={cn("flex items-center gap-1.5 border-y-2 border-transparent px-4 text-sm font-semibold text-muted-foreground outline-none hover:text-foreground focus-visible:bg-accent focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-inset", tab === id && "border-b-brand text-foreground")}>{label}<NewDot id={id} /></a>
              ))}
            </nav>
            <a href="#account" aria-current={tab === "account" ? "page" : undefined} className="hidden items-center gap-2 border-s px-5 text-sm font-semibold outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-inset md:flex"><UserRound className="size-4" />{store.me ? "زمینای من" : "ورود"}<Count n={news} /><NewDot id="account" /></a>
            <a href="#order" className="flex items-center gap-3 bg-brand px-5 text-sm font-semibold text-brand-foreground outline-none hover:bg-brand/90 focus-visible:ring-3 focus-visible:ring-foreground focus-visible:ring-inset max-md:ms-auto">ثبت زمین<ChevronLeft className="size-4" /></a>
          </div>
        </header>
        <main ref={main} className="flex flex-1 flex-col">
          {error ? <Page title="داده‌ی زمین‌ها باز نشد" text={<>اگر روی کامپیوتر خودتان اجرا می‌کنید، یک بار <bdi>pnpm sample</bdi> را بزنید.</>}>{null}</Page>
            : !village || !store.ready ? <Page title="زمینا" text={store.offline ? "به سرور وصل نشدیم. چند ثانیه بعد خودکار دوباره امتحان می‌شود." : "در حال باز شدن…"}>{null}</Page>
            : page === "map" || page === "p" ? <MapPage v={village} code={page === "p" ? arg : ""} />
            : page === "order" ? <Order v={village} />
            : page === "cases" ? <Shell at="cases"><Cases v={village} /></Shell>
            : page === "case" ? (theirs ? <CasePage v={village} id={arg} /> : <Shell at="cases"><CasePage v={village} id={arg} /></Shell>)
            : page === "account" || page === "invoice" ? <AccountPage v={village} at={page === "invoice" ? "payments" : arg} invoice={page === "invoice" ? arg : ""} />
            : page === "report" ? <Report v={village} id={arg} />
            : page === "pro" ? <ProPage v={village} id={arg} />
            : page === "verify" ? <Verify v={village} />
            : page === "desk" ? <Desk v={village} />
            : <Home v={village} />}
        </main>
        <nav className="print:hidden fixed inset-x-0 bottom-0 z-40 flex *:flex-1 border-t bg-background pb-[env(safe-area-inset-bottom)] md:hidden" aria-label="بخش‌ها">
          {nav.map(([id, label, Icon]) => (
            <a key={id} href={`#${id}`} aria-current={tab === id ? "page" : undefined} className={cn("flex h-15 flex-col items-center justify-center gap-1 text-xs text-muted-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-inset", tab === id && "font-semibold text-foreground")}>
              <span className="relative"><Icon className="size-5" />{id === "account" && <span className="absolute -top-1.5 start-3.5 flex"><Count n={news} /></span>}</span><span className="flex items-center gap-1">{label}<NewDot id={id} /></span>
            </a>
          ))}
        </nav>
      </div>
      <Toaster position="top-center" offset={68} mobileOffset={{ top: 64 }} visibleToasts={1} duration={2500} toastOptions={{ classNames: { toast: "font-sans!" } }} />
    </Direction.Provider>
  );
}
