import { useMemo } from "react";
import { fa, landTitle, num, resolveLand, type Village } from "../land";
import { serviceOf, STATUS, type Case, type Status } from "../flow";
import { act, setDraft, useStore } from "../store";
import { date, Plot, toman } from "../ui";

export function Cases({ v }: { v: Village }) {
  const { cases } = useStore();
  return (
    <div className="page">
      <div className="head"><h1>پرونده‌ها</h1><a className="btn" href="#order">ثبت زمین</a></div>
      <div className="list">{cases.map((c) => <Row key={c.id} v={v} c={c} href={`#case-${c.id}`} />)}</div>
    </div>
  );
}

export function Row({ v, c, href }: { v: Village; c: Case; href: string }) {
  const land = useMemo(() => resolveLand(v, c.land), [v, c.land]);
  return (
    <a className="row" href={href}>
      {land && <Plot v={v} land={land} pad={15} tint="now" />}
      <div><b>{serviceOf(c.service).name}</b><p>{land ? landTitle(land) : "زمین نامشخص"}، پرونده‌ی {fa(c.id)}{c.sample && "، نمونه"}</p></div>
      <span className="state" data-turn={STATUS[c.status].turn === "customer" ? "me" : ""}>{STATUS[c.status].label}</span>
    </a>
  );
}

const LINE: [string, Status[]][] = [
  ["درخواست", ["insufficient", "free"]], ["قیمت", ["quote", "quoted", "cancelled"]], ["پرداخت", ["pay"]], ["مدارک", ["assign", "review", "docs"]],
  ["کارشناسی", ["work", "senior"]], ["مراحل اداری", ["offices"]], ["گزارش", ["report", "done"]],
];

export function CasePage({ v, id }: { v: Village; id: string }) {
  const { cases, draft } = useStore();
  const c = cases.find((x) => x.id === id);
  const land = useMemo(() => (c ? resolveLand(v, c.land) : null), [v, c?.land]);
  const redo = useMemo(() => (draft.land ? resolveLand(v, draft.land) : null), [v, draft.land]);
  if (!c || !land) return <div className="page"><h1>این پرونده پیدا نشد</h1><a className="btn" href="#cases">همه‌ی پرونده‌ها</a></div>;
  const s = serviceOf(c.service);
  const line = LINE.filter(([n]) => n !== "مراحل اداری" || s.offices.length);
  const now = line.findIndex(([, l]) => l.includes(c.status));
  const ready = redo && (!redo.drawn || redo.within.length > 0);

  return (
    <div className="page">
      <a href="#cases">همه‌ی پرونده‌ها</a>
      <h1>{s.name}</h1>
      <p>{landTitle(land)}، پرونده‌ی {fa(c.id)}{c.sample && "، نمونه"}</p>
      <ol className="stages">{line.map(([n], i) => <li key={n} data-state={i < now || c.status === "done" ? "done" : i === now ? "now" : ""}><i>{fa(i + 1)}</i><span>{n}</span></li>)}</ol>
      <div className="two">
        <div>
          <section className="card turn">
            <h2>{STATUS[c.status].label}</h2>
            <p>{STATUS[c.status].hint}</p>
            {c.status === "insufficient" && <>
              <p>برای کمک، پشتیبانی زمینا هم کنار شماست.</p>
              {ready ? <button className="btn" onClick={() => { act(c.id, { type: "relocate", land: draft.land!, enough: true }); setDraft({ land: null }); }}>ثبت {landTitle(redo)} برای این پرونده</button> : <a className="btn" href="#map">انتخاب دوباره‌ی زمین</a>}
            </>}
            {c.status === "free" && <div className="do"><button className="btn" onClick={() => act(c.id, { type: "order" })}>درخواست گزارش کارشناسی</button><a className="btn line" href={`#report-${c.id}`}>دیدن گزارش رایگان</a></div>}
            {c.status === "quoted" && <><p className="price">{toman(c.price!)}</p><p>قیمت نمونه است. زمان انجام: {s.sla}</p><div className="do"><button className="btn" onClick={() => act(c.id, { type: "accept" })}>تأیید قیمت</button><button className="btn line" onClick={() => act(c.id, { type: "cancel" })}>انصراف</button></div></>}
            {c.status === "pay" && <><p className="price">{toman(c.price!)}</p>{c.payFailed && <p className="bad" role="alert">پرداخت انجام نشد. دوباره تلاش کنید.</p>}<p>درگاه نمایشی است و پولی جابه‌جا نمی‌شود.</p><div className="do"><button className="btn" onClick={() => act(c.id, { type: "pay", ok: true })}>پرداخت موفق</button><button className="btn line" onClick={() => act(c.id, { type: "pay", ok: false })}>پرداخت ناموفق</button></div></>}
            {c.status === "docs" && <><p>مدرک خواسته‌شده: <b>{c.ask}</b></p><label className="btn file">بارگذاری مدرک<input type="file" onChange={(e) => { const f = e.target.files?.[0]; if (f) act(c.id, { type: "sendDocs", file: f.name }); }} /></label></>}
            {c.status === "done" && <a className="btn" href={`#report-${c.id}`}>دیدن گزارش نهایی</a>}
            {STATUS[c.status].turn && STATUS[c.status].turn !== "customer" && <a className="btn line" href={`#desk-${c.id}`}>ادامه از سمت زمینا</a>}
          </section>
          <section className="card">
            <h2>روند پرونده</h2>
            <ol className="log">{[...c.log].reverse().map((e, i) => <li key={i}><b>{e.text}</b><small>{date(e.at)}{e.sms && "، پیامک نمایشی"}</small></li>)}</ol>
          </section>
        </div>
        <aside className="card aside">
          <Plot v={v} land={land} tint="now" /><b>{landTitle(land)}</b><p>{num(land.area)} متر مربع</p>
          {!!c.parts?.length && <p>کمک‌ها: {c.parts.join("، ")}</p>}
          {s.offices.length > 0 && <p>اداره‌های مرتبط: {s.offices.join("، ")}</p>}
          {Object.keys(c.docs).length > 0 && <ul className="plain">{Object.entries(c.docs).map(([k, x]) => <li key={k}>{k}<small>{x.have === "yes" ? x.file : "زمینا تهیه می‌کند"}</small></li>)}</ul>}
        </aside>
      </div>
    </div>
  );
}
