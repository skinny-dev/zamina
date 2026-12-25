import { useMemo, useState } from "react";
import { fa, landTitle, num, resolveLand, type Hit, type Village } from "../land";
import { SERVICES } from "../flow";
import { Checks, Facts, family, path, PlanBars, Plot, SearchBox, useAnalysis } from "../ui";
import { setDraft } from "../store";

const STEPS = [
  ["زمین را پیدا کنید", "شماره‌ی قطعه، نام خیابان یا مختصات. یا دور زمین خط بکشید."],
  ["بررسی اولیه را ببینید", "محدوده، کاربری طرح، مسیل، خط برق و گذر، همان لحظه و رایگان."],
  ["خدمت و مدارک", "هر مدرکی را ندارید، تهیه‌اش را به زمینا بسپارید."],
  ["قیمت را تأیید کنید", "اول قیمت را می‌بینید، بعد پرداخت می‌کنید."],
  ["گزارش را بگیرید", "با تأیید کارشناس ارشد و کد رهگیری قابل استعلام."],
];
const VIEWS = [["checks", "بررسی اولیه"], ["plan", "طرح هادی"], ["facts", "مشخصات"]] as const;
const FAQ = [
  ["بررسی رایگان با گزارش کارشناسی چه فرقی دارد؟", "بررسی رایگان خودکار است و فقط از لایه‌های نقشه می‌آید. گزارش کارشناسی را یک کارشناس می‌نویسد، کارشناس ارشد تأیید می‌کند و کد رهگیری دارد."],
  ["اگر سند یا نقشه نداشته باشم؟", "در مرحله‌ی مدارک گزینه‌ی «زمینا تهیه کند» را بزنید. هزینه‌اش در اعلام قیمت می‌آید."],
  ["قیمت چطور مشخص می‌شود؟", "بعد از دیدن زمین و خدمت، زمینا قیمت را اعلام می‌کند. تا تأیید نکنید پرداختی در کار نیست."],
  ["گزارش جای استعلام رسمی را می‌گیرد؟", "نه. هر جا پاسخ اداره لازم باشد، در مراحل اداری پیگیری و در گزارش ثبت می‌شود."],
];

export function Home({ v }: { v: Village }) {
  const land = useMemo(() => resolveLand(v, { code: "000116" }) ?? resolveLand(v, { code: v.parcels[0].code })!, [v]);
  const a = useAnalysis(v, land)!;
  const [view, setView] = useState<(typeof VIEWS)[number][0]>("checks");
  const go = (h: Hit) => { location.hash = h.code ? `p-${h.code}` : `map-${Math.round(h.x)}x${Math.round(h.y)}`; };
  const order = (service: string) => { setDraft({ service }); location.hash = "order"; };
  const groups = [...new Set(SERVICES.map((s) => s.group))];
  const field = useMemo(() => v.parcels.map((p) => ({ code: p.code, d: path(p.g), u: family(p.lu) })), [v]);
  const [cx, cy] = land.c;

  return (
    <div className="home">
      <section className="hero">
        <svg className="field" viewBox={`${cx - 190} ${-cy - 190} 900 420`} preserveAspectRatio="xMinYMid slice" aria-hidden>
          {field.map((p) => <path key={p.code} d={p.d} className={`u-${p.u} edge`} />)}
          <path d={path(land.g)} className="mine" />
        </svg>
        <div className="say">
          <h1>پیش از معامله، زمین را چکاپ کنید</h1>
          <p>زمین را روی نقشه پیدا کنید، بررسی اولیه را رایگان ببینید و اگر لازم بود گزارش کارشناسی بگیرید.</p>
          <SearchBox v={v} id="home-search" onPick={go} hint="شماره‌ی قطعه، خیابان یا مختصات" />
          <p className="or"><a href="#map">انتخاب از روی نقشه</a><a href="#map-draw">رسم محدوده‌ی زمین</a></p>
        </div>
        <a className="tag" href={`#p-${land.code}`}><b>{landTitle(land)}</b><span>{num(land.area)} متر، {a.checks.filter((c) => c.tone !== "ok").length ? `${num(a.checks.filter((c) => c.tone !== "ok").length)} مورد نیازمند بررسی` : "بدون هشدار"}</span></a>
      </section>

      <section className="band">
        <h2>از پیدا کردن زمین تا گزارش نهایی</h2>
        <ol className="path">{STEPS.map(([t, d], i) => <li key={t}><i>{fa(i + 1)}</i><b>{t}</b><p>{d}</p></li>)}</ol>
      </section>

      <section className="band sand look">
        <Plot v={v} land={land} tint={view === "plan" ? "plan" : "now"} wide={1.15} />
        <div>
          <h2>همین حالا یک زمین واقعی را ببینید</h2>
          <p>{landTitle(land)} در {v.name}. این‌ها از نقشه‌های طرح هادی خوانده شده و جای استعلام رسمی را نمی‌گیرد.</p>
          <div className="seg" role="group" aria-label="بخش‌های بررسی">{VIEWS.map(([id, t]) => <button key={id} aria-pressed={view === id} onClick={() => setView(id)}>{t}</button>)}</div>
          {view === "checks" ? <Checks a={a} /> : view === "plan" ? <PlanBars a={a} /> : <Facts l={land} />}
          <a className="btn line" href={`#p-${land.code}`}>باز کردن روی نقشه</a>
        </div>
      </section>

      <section className="band">
        <h2>چه خدمتی لازم دارید؟</h2>
        <div className="services">
          {groups.map((g) => (
            <div key={g}>
              <h3>{g}</h3>
              {SERVICES.filter((s) => s.group === g).map((s) => <button key={s.id} onClick={() => order(s.id)}><b>{s.name}</b><span>{s.sla}</span></button>)}
            </div>
          ))}
        </div>
      </section>

      <section className="band navy">
        <h2>پرسش‌های پیش از شروع</h2>
        <div className="faq">{FAQ.map(([q, t]) => <details key={q}><summary>{q}</summary><p>{t}</p></details>)}</div>
        <a className="btn" href="#order">ثبت زمین</a>
        <footer>زمینا، ارزیابی و کارشناسی زمین. قیمت‌ها و پرونده‌های این نسخه نمونه است{v.sample ? " و داده‌ی زمین‌ها ساختگی است" : ""}.</footer>
      </section>
    </div>
  );
}
