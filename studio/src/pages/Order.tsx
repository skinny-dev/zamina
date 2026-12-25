import { useMemo, useState, type FormEvent } from "react";
import { en, fa, landTitle, num, resolveLand, type Hit, type Village } from "../land";
import { screened, SERVICES, serviceOf, type Case } from "../flow";
import { emptyDraft, get, nextId, set, setDraft, useStore } from "../store";
import { NewDot, Plot, SearchBox } from "../ui";

const STAGES = ["ورود", "خدمت", "زمین", "مدارک", "بازبینی"];

export function Order({ v }: { v: Village }) {
  const { draft: d } = useStore();
  const stage = d.verified ? Math.max(1, d.stage) : 0;
  const land = useMemo(() => (d.land ? resolveLand(v, d.land) : null), [v, d.land]);
  const service = serviceOf(d.service);
  const missing = service.must.filter((m) => !d.docs[m]);
  const go = (n: number) => { setDraft({ stage: n }); scrollTo(0, 0); };

  const submit = () => {
    const enough = !!land && (!land.drawn || land.within.length > 0);
    const status = screened(d.service, enough);
    const id = nextId();
    const at = Date.now();
    const c: Case = {
      id, service: d.service, land: d.land!, phone: d.phone, docs: Object.fromEntries([...service.must, ...service.may].filter((k) => d.docs[k]).map((k) => [k, d.docs[k]])), note: d.note, status,
      parts: service.parts?.filter((x) => d.parts.includes(x)),
      log: [{ at, text: "درخواست ثبت شد" }, { at, text: enough ? "غربالگری خودکار: داده کافی است" : "غربالگری خودکار: داده ناکافی" }],
    };
    set({ cases: [c, ...get().cases], draft: { ...emptyDraft, phone: d.phone, verified: true, stage: 1 } });
    location.hash = `case-${id}`;
  };

  return (
    <div className="page order">
      <h1>ثبت زمین</h1>
      <ol className="stages">{STAGES.map((s, i) => <li key={s} data-state={i < stage ? "done" : i === stage ? "now" : ""} aria-current={i === stage ? "step" : undefined}><i>{fa(i + 1)}</i><span>{s}</span></li>)}</ol>
      <div className="two">
        <section className="card">
          {stage === 0 && <Login />}
          {stage === 1 && (
            <>
              <h2>کدام خدمت؟</h2>
              <div className="options">
                {SERVICES.map((s) => (
                  <label key={s.id}><input type="radio" name="service" checked={d.service === s.id} onChange={() => setDraft({ service: s.id })} /><span><b>{s.name}</b><small>{s.group}، {s.sla}</small></span></label>
                ))}
              </div>
              {service.parts && <>
                <h3>در {service.name} کدام کمک را لازم دارید؟<NewDot id="parts" /></h3>
                <div className="options">{service.parts.map((x) => (
                  <label key={x}><input type="checkbox" checked={d.parts.includes(x)} onChange={() => setDraft({ parts: d.parts.includes(x) ? d.parts.filter((y) => y !== x) : [...d.parts, x] })} /><span><b>{x}</b></span></label>
                ))}</div>
              </>}
              <div className="do"><button className="btn" onClick={() => go(2)}>ادامه</button></div>
            </>
          )}
          {stage === 2 && (
            <>
              <h2>زمین کجاست؟</h2>
              <SearchBox v={v} id="order-search" hint="شماره‌ی قطعه یا مختصات" onPick={(h: Hit) => { if (h.code) setDraft({ land: { code: h.code } }); else location.hash = `map-${Math.round(h.x)}x${Math.round(h.y)}`; }} />
              <p>یا <a href="#map">از نقشه انتخاب کنید</a> یا <a href="#map-draw">محدوده را رسم کنید</a>؛ انتخابتان به همین‌جا برمی‌گردد.</p>
              {land && <p className="picked"><b>{landTitle(land)}</b> انتخاب شده است، {num(land.area)} متر مربع.</p>}
              <div className="do"><button className="btn" disabled={!land} onClick={() => go(3)}>ادامه</button><button className="btn line" onClick={() => go(1)}>برگشت</button></div>
            </>
          )}
          {stage === 3 && (
            <>
              <h2>مدارک {service.name}</h2>
              <p>هر کدام را ندارید، «زمینا تهیه کند» را بزنید. فایل‌ها در این نسخه جایی فرستاده نمی‌شوند و فقط نامشان ثبت می‌شود.</p>
              {[...service.must, ...service.may].map((k, i) => <Doc key={k} name={k} must={i < service.must.length} />)}
              <label className="fieldset" htmlFor="note">توضیح برای کارشناس<textarea id="note" rows={3} value={d.note} onChange={(e) => setDraft({ note: e.target.value })} /></label>
              {missing.length > 0 && <p role="status">{num(missing.length)} مدرک الزامی مانده است.</p>}
              <div className="do"><button className="btn" disabled={missing.length > 0} onClick={() => go(4)}>ادامه</button><button className="btn line" onClick={() => go(2)}>برگشت</button></div>
            </>
          )}
          {stage === 4 && (
            <>
              <h2>بازبینی درخواست</h2>
              <dl className="facts">
                <div><dt>خدمت</dt><dd>{service.name}</dd></div>{service.parts && <div><dt>کمک‌ها</dt><dd>{service.parts.filter((x) => d.parts.includes(x)).join("، ") || "انتخاب نشده"}</dd></div>}<div><dt>زمان انجام</dt><dd>{service.sla}</dd></div>
                <div><dt>زمین</dt><dd>{land ? landTitle(land) : "انتخاب نشده"}</dd></div><div><dt>موبایل</dt><dd><bdi>{fa(d.phone)}</bdi></dd></div>
                <div><dt>مدارک شما</dt><dd>{num(Object.values(d.docs).filter((x) => x.have === "yes").length)} مورد</dd></div><div><dt>به عهده‌ی زمینا</dt><dd>{num(Object.values(d.docs).filter((x) => x.have === "zamina").length)} مورد</dd></div>
              </dl>
              <p>ثبت درخواست رایگان است. {service.free ? "بررسی رایگان بلافاصله آماده می‌شود." : "پس از غربالگری، زمینا قیمت را اعلام می‌کند."}</p>
              <div className="do"><button className="btn" disabled={!land} onClick={submit}>ثبت درخواست</button><button className="btn line" onClick={() => go(3)}>برگشت</button></div>
            </>
          )}
        </section>
        <aside className="card aside">
          {land ? <><Plot v={v} land={land} tint="now" /><b>{landTitle(land)}</b><p>{num(land.area)} متر مربع{land.road && `، ${land.road}`}</p></> : <p>زمین که انتخاب شود، نقشه‌اش این‌جا می‌آید.</p>}
          {stage > 1 && <p><b>{service.name}</b><br />{service.sla}</p>}
        </aside>
      </div>
    </div>
  );
}

function Login() {
  const [phone, setPhone] = useState("");
  const [sent, setSent] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const ask = (e: FormEvent) => {
    e.preventDefault();
    const p = en(phone).replace(/\s/g, "");
    if (!/^09\d{9}$/.test(p)) return setError("شماره باید ۱۱ رقم باشد و با ۰۹ شروع شود.");
    setError(""); setPhone(p); setSent(String(Math.floor(10000 + Math.random() * 90000)));
  };
  const check = (e: FormEvent) => {
    e.preventDefault();
    if (en(code) !== sent) return setError("کد درست نیست.");
    setDraft({ phone, verified: true, stage: 1 });
  };
  return sent ? (
    <form onSubmit={check}>
      <h2>کد ورود</h2>
      <p>پیامک هنوز وصل نیست. کد نمایشی: <b>{fa(sent)}</b></p>
      <label className="fieldset" htmlFor="login-code">کد پنج رقمی<input id="login-code" inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value)} /></label>
      {error && <p className="bad" role="alert">{error}</p>}
      <div className="do"><button className="btn">ورود</button><button type="button" className="btn line" onClick={() => { setSent(""); setError(""); }}>تغییر شماره</button></div>
    </form>
  ) : (
    <form onSubmit={ask}>
      <h2>با شماره‌ی موبایل وارد شوید</h2>
      <p>خبر قیمت، مدارک و گزارش با همین شماره می‌آید.</p>
      <label className="fieldset" htmlFor="login-phone">شماره‌ی موبایل<input id="login-phone" type="tel" dir="ltr" autoComplete="tel" placeholder="۰۹۱۲۳۴۵۶۷۸۹" value={phone} onChange={(e) => setPhone(e.target.value)} /></label>
      {error && <p className="bad" role="alert">{error}</p>}
      <div className="do"><button className="btn">گرفتن کد</button></div>
    </form>
  );
}

function Doc({ name, must }: { name: string; must: boolean }) {
  const { draft } = useStore();
  const x = draft.docs[name];
  const put = (docs: typeof draft.docs) => setDraft({ docs });
  return (
    <div className="doc">
      <div><b>{name}</b><small>{must ? "الزامی" : "اختیاری"}{x?.file && `، ${x.file}`}</small></div>
      <label className="btn line small file" data-on={x?.have === "yes"}>{x?.have === "yes" ? "عوض کردن فایل" : "دارم، بارگذاری"}
        <input type="file" onChange={(e) => { const f = e.target.files?.[0]; if (f) put({ ...draft.docs, [name]: { have: "yes", file: f.name } }); }} />
      </label>
      <button className="btn line small" aria-pressed={x?.have === "zamina"} onClick={() => { const { [name]: _, ...rest } = draft.docs; put(x?.have === "zamina" ? rest : { ...rest, [name]: { have: "zamina" } }); }}>زمینا تهیه کند</button>
    </div>
  );
}
