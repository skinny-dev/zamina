import { useMemo, useState, type FormEvent } from "react";
import { en, fa, landTitle, resolveLand, type Village } from "../land";
import { serviceOf } from "../flow";
import { useStore } from "../store";
import { Checks, date, Facts, PlanBars, Plot, useAnalysis } from "../ui";

export function Report({ v, id }: { v: Village; id: string }) {
  const { cases } = useStore();
  const c = cases.find((x) => x.id === id);
  const land = useMemo(() => (c ? resolveLand(v, c.land) : null), [v, c?.land]);
  const a = useAnalysis(v, land);
  if (!c || !land || !a) return <div className="page"><h1>این گزارش پیدا نشد</h1><a className="btn" href="#cases">همه‌ی پرونده‌ها</a></div>;
  const final = c.status === "done";
  const flags = a.checks.filter((x) => x.tone !== "ok");
  return (
    <article className="page report">
      <a href={`#case-${c.id}`}>برگشت به پرونده</a>
      <header>
        <div><h1>{final ? "گزارش کارشناسی" : "گزارش رایگان"} {landTitle(land)}</h1><p>{serviceOf(c.service).name}، {date(c.log.at(-1)!.at)}{c.sample && "، نمونه"}</p></div>
        {final && <p className="stamp">کد رهگیری<b><bdi>{c.track}</bdi></b></p>}
      </header>
      <p className="lead">{flags.length ? `پیش از تصمیم، این موارد را پیگیری کنید: ${flags.map((x) => x.title).join("؛ ")}.` : "در لایه‌های نقشه هشداری برای این زمین دیده نشد."}</p>
      <Plot v={v} land={land} wide={2} />
      <div className="cols">
        <section><h2>بررسی‌ها</h2><Checks a={a} /></section>
        <section>
          <h2>کاربری در طرح هادی</h2><PlanBars a={a} />
          <h2>مشخصات</h2><Facts l={land} />
          {land.pr && <><h2>ارزش در طرح</h2><p>سطح {land.val}، بازه‌ی <bdi>{fa(land.pr.replace(/\//g, "٬"))}</bdi> برای هر متر مربع. این عدد از فایل طرح آمده، قیمت روز نیست و واحد پولش در فایل نوشته نشده است.</p></>}
          {Object.keys(land.fac).length > 0 && <><h2>فاصله تا خدمات</h2><dl className="facts">{Object.entries(land.fac).map(([k, d]) => <div key={k}><dt>{k}</dt><dd>{fa(d)} متر</dd></div>)}</dl></>}
        </section>
      </div>
      {final && <section className="card"><h2>نظر کارشناس</h2><p>{c.opinion}</p><small>{c.expert}، با تأیید کارشناس ارشد</small></section>}
      <p><small>بررسی‌ها از لایه‌های مکانی {v.name} خوانده شده و جای پاسخ رسمی اداره‌ها را نمی‌گیرد.</small></p>
      {!final && c.status === "free" && <a className="btn" href={`#case-${c.id}`}>درخواست گزارش کارشناسی</a>}
    </article>
  );
}

export function Verify({ v }: { v: Village }) {
  const { cases } = useStore();
  const [text, setText] = useState("");
  const [asked, setAsked] = useState("");
  const c = cases.find((x) => x.track && x.track === asked);
  const land = c && resolveLand(v, c.land);
  const submit = (e: FormEvent) => { e.preventDefault(); setAsked(en(text).trim().toUpperCase()); };
  return (
    <div className="page narrow">
      <h1>استعلام گزارش</h1>
      <p>کد رهگیری روی گزارش را بنویسید تا اصالتش را ببینید. نمونه: <bdi>ZM-1405-1001</bdi></p>
      <form className="search" onSubmit={submit}><label className="sr" htmlFor="track">کد رهگیری</label><input id="track" dir="ltr" value={text} placeholder="ZM-0000-0000" onChange={(e) => setText(e.target.value)} /><button className="btn">استعلام</button></form>
      {asked && (c && land ? (
        <section className="card" role="status"><h2>گزارش معتبر است</h2><p>{serviceOf(c.service).name}، {landTitle(land)}، صادرشده در {date(c.log.at(-1)!.at)}{c.sample && "، نمونه"}</p><a className="btn line" href={`#report-${c.id}`}>دیدن گزارش</a></section>
      ) : <section className="card" role="status"><h2>گزارشی با این کد نیست</h2><p>کد را دوباره از روی گزارش بنویسید.</p></section>)}
    </div>
  );
}
