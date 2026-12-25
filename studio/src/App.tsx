import { useEffect, useState } from "react";
import type { Village } from "./land";
import { NewDot } from "./ui";
import { Home } from "./pages/Home";
import { MapPage } from "./pages/MapPage";
import { Order } from "./pages/Order";
import { Cases, CasePage } from "./pages/Cases";
import { Report, Verify } from "./pages/Report";
import { Desk } from "./pages/Desk";

const NAV = [["home", "خانه"], ["map", "نقشه"], ["cases", "پرونده‌ها"], ["verify", "استعلام گزارش"], ["desk", "میز زمینا"]] as const;
const read = () => location.hash.slice(1) || "home";

export function App() {
  const [route, setRoute] = useState(read);
  const [village, setVillage] = useState<Village | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    const f = () => { setRoute(read()); scrollTo(0, 0); };
    addEventListener("hashchange", f);
    return () => removeEventListener("hashchange", f);
  }, []);
  useEffect(() => { fetch("./data/village.json").then((r) => r.json()).then(setVillage).catch(() => setError(true)); }, []);

  const [page, ...rest] = route.split("-");
  const arg = rest.join("-");
  const tab = page === "p" ? "map" : page === "case" || page === "report" ? "cases" : page;
  const links = NAV.map(([id, label]) => (
    <a key={id} href={`#${id}`} aria-current={tab === id ? "page" : undefined}><span>{label}<NewDot id={id} /></span></a>
  ));

  return (
    <div className={`app at-${page}`}>
      <header className="top">
        <a href="#home" className="brand" aria-label="زمینا، خانه"><i role="img" aria-hidden /></a>
        <nav aria-label="بخش‌ها">{links}</nav>
        <a className="btn small" href="#order">ثبت زمین</a>
      </header>
      <main>
        {error && <p className="page">فایل داده‌ی زمین‌ها باز نشد. اگر روی کامپیوتر خودتان اجرا می‌کنید، یک بار <bdi>npm run sample</bdi> را بزنید.</p>}
        {!village && !error && <p className="page">نقشه‌ی زمین‌ها در حال باز شدن است…</p>}
        {village && (
          page === "map" || page === "p" ? <MapPage v={village} code={page === "p" ? arg : ""} />
          : page === "order" ? <Order v={village} />
          : page === "cases" ? <Cases v={village} />
          : page === "case" ? <CasePage v={village} id={arg} />
          : page === "report" ? <Report v={village} id={arg} />
          : page === "verify" ? <Verify v={village} />
          : page === "desk" ? <Desk v={village} />
          : <Home v={village} />
        )}
      </main>
      <nav className="tabs" aria-label="بخش‌ها">{links}</nav>
    </div>
  );
}
