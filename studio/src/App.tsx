import { useEffect, useState } from "react";
import { BadgeCheck, House, LayoutDashboard, Map as MapIcon, Plus, UserRound } from "lucide-react";
import { Direction } from "radix-ui";
import type { Village } from "@/land";
import { unread, useStore } from "@/store";
import { cn } from "@/lib/utils";
import { Count, NewDot, Page } from "@/components/land";
import { Button } from "@/components/ui/button";
import { Toaster } from "@/components/ui/sonner";
import { Home } from "@/pages/Home";
import { MapPage } from "@/pages/MapPage";
import { Order } from "@/pages/Order";
import { Cases, CasePage } from "@/pages/Cases";
import { AccountPage, Shell } from "@/pages/Account";
import { Report, Verify } from "@/pages/Report";
import { ProPage } from "@/pages/Pro";
import { Desk } from "@/pages/Desk";

const NAV = [["home", "خانه", House], ["map", "نقشه", MapIcon], ["account", "زمینای من", UserRound], ["verify", "استعلام", BadgeCheck], ["desk", "میز کار", LayoutDashboard]] as const;
const read = () => location.hash.slice(1) || "home";

export function App() {
  const [route, setRoute] = useState(read);
  const [village, setVillage] = useState<Village | null>(null);
  const [error, setError] = useState(false);
  const store = useStore();
  const news = unread(store);
  useEffect(() => {
    const f = () => { setRoute(read()); scrollTo(0, 0); };
    addEventListener("hashchange", f);
    return () => removeEventListener("hashchange", f);
  }, []);
  useEffect(() => { fetch("./data/village.json").then((r) => r.json()).then(setVillage).catch(() => setError(true)); }, []);

  const [page, ...rest] = route.split("-");
  const arg = rest.join("-");
  const tab = page === "p" ? "map" : page === "pro" ? "desk" : ["case", "cases", "report", "invoice"].includes(page) ? "account" : page;

  return (
    <Direction.Provider dir="rtl">
      <div className="flex min-h-svh flex-col pb-[calc(3.75rem+env(safe-area-inset-bottom))] md:pb-0">
        <header className="print:hidden sticky top-0 z-40 h-14 border-b bg-background">
          <div className="flex h-full items-center gap-6 px-4 md:px-6">
            <a href="#home" aria-label="زمینا، خانه" className="shrink-0">
              <img src="./logo-light.svg" alt="" className="h-7 dark:hidden" /><img src="./logo-dark.svg" alt="" className="hidden h-7 dark:block" />
            </a>
            <nav className="hidden gap-1 md:flex" aria-label="بخش‌ها">
              {NAV.filter(([id]) => id !== "account").map(([id, label]) => (
                <Button key={id} asChild size="sm" variant="ghost" className={cn("text-muted-foreground", tab === id && "bg-accent text-foreground")}>
                  <a href={`#${id}`} aria-current={tab === id ? "page" : undefined}>{label}<NewDot id={id} /></a>
                </Button>
              ))}
            </nav>
            <Button asChild size="sm" variant="ghost" className={cn("ms-auto max-md:hidden", tab === "account" && "bg-accent")}>
              <a href="#account" aria-current={tab === "account" ? "page" : undefined}><UserRound />{store.draft.verified ? "زمینای من" : "ورود"}<Count n={news} /><NewDot id="account" /></a>
            </Button>
            <Button asChild size="sm" className="max-md:ms-auto md:-ms-4"><a href="#order"><Plus />ثبت زمین</a></Button>
          </div>
        </header>
        <main className="flex flex-1 flex-col">
          {error ? <Page title="داده‌ی زمین‌ها باز نشد" text={<>اگر روی کامپیوتر خودتان اجرا می‌کنید، یک بار <bdi>npm run sample</bdi> را بزنید.</>}>{null}</Page>
            : !village ? <Page title="زمینا" text="نقشه‌ی زمین‌ها در حال باز شدن است…">{null}</Page>
            : page === "map" || page === "p" ? <MapPage v={village} code={page === "p" ? arg : ""} />
            : page === "order" ? <Order v={village} />
            : page === "cases" ? <Shell at="cases"><Cases v={village} /></Shell>
            : page === "case" ? <Shell at="cases"><CasePage v={village} id={arg} /></Shell>
            : page === "account" || page === "invoice" ? <AccountPage v={village} at={page === "invoice" ? "payments" : arg} invoice={page === "invoice" ? arg : ""} />
            : page === "report" ? <Report v={village} id={arg} />
            : page === "pro" ? <ProPage v={village} id={arg} />
            : page === "verify" ? <Verify v={village} />
            : page === "desk" ? <Desk v={village} />
            : <Home v={village} />}
        </main>
        <nav className="print:hidden fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t bg-background pb-[env(safe-area-inset-bottom)] md:hidden" aria-label="بخش‌ها">
          {NAV.map(([id, label, Icon]) => (
            <a key={id} href={`#${id}`} aria-current={tab === id ? "page" : undefined} className={cn("flex h-15 flex-col items-center justify-center gap-1 text-xs text-muted-foreground", tab === id && "font-semibold text-foreground")}>
              <span className="relative"><Icon className="size-5" />{id === "account" && <span className="absolute -top-1.5 start-3.5 flex"><Count n={news} /></span>}</span><span className="flex items-center gap-1">{label}<NewDot id={id} /></span>
            </a>
          ))}
        </nav>
      </div>
      <Toaster position="top-center" offset={68} mobileOffset={{ top: 64 }} visibleToasts={1} duration={2500} toastOptions={{ classNames: { toast: "font-sans!" } }} />
    </Direction.Provider>
  );
}
