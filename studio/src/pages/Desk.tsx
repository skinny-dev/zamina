import { useState } from "react";
import { fa, type Village } from "../land";
import { ROLE, serviceOf, STATUS, type Case, type Role } from "../flow";
import { act, useStore } from "../store";
import { en } from "../land";
import { Row } from "./Cases";

const ROLES: Role[] = ["admin", "expert", "senior"];

export function Desk({ v }: { v: Village }) {
  const { cases } = useStore();
  const linked = cases.find((c) => c.id === location.hash.split("-")[1]);
  const turn = linked && STATUS[linked.status].turn;
  const [role, setRole] = useState<Role>(turn && turn !== "customer" ? turn : "admin");
  const mine = cases.filter((c) => STATUS[c.status].turn === role);
  return (
    <div className="page">
      <h1>میز زمینا</h1>
      <p>نمای داخلی تیم. در این نسخه نقش را خودتان عوض می‌کنید تا یک پرونده را تا آخر جلو ببرید.</p>
      <div className="seg" role="group" aria-label="نقش">{ROLES.map((r) => <button key={r} aria-pressed={role === r} onClick={() => setRole(r)}>{ROLE[r]} ({fa(cases.filter((c) => STATUS[c.status].turn === r).length)})</button>)}</div>
      {mine.length === 0 && <p className="card">کاری در صف {ROLE[role]} نیست.</p>}
      {mine.map((c) => <section className="card job" key={c.id}><Row v={v} c={c} href={`#case-${c.id}`} /><Job key={c.status} c={c} /></section>)}
    </div>
  );
}

function Job({ c }: { c: Case }) {
  const [text, setText] = useState(c.status === "work" ? (c.opinion ?? "") : "");
  const price = +en(text).replace(/\D/g, "");
  const field = (label: string, rows = 0) => (
    <label className="fieldset" htmlFor={`job-${c.id}`}>{label}
      {rows ? <textarea id={`job-${c.id}`} rows={rows} value={text} onChange={(e) => setText(e.target.value)} /> : <input id={`job-${c.id}`} value={text} onChange={(e) => setText(e.target.value)} />}
    </label>
  );
  const track = () => `ZM-${String(1000 + Math.floor(Math.random() * 9000))}-${c.id}`;
  switch (c.status) {
    case "quote": return <>{field("قیمت به تومان")}<div className="do"><button className="btn" disabled={!price} onClick={() => act(c.id, { type: "quote", price })}>اعلام قیمت</button></div></>;
    case "assign": return <>{field("نام کارشناس")}<div className="do"><button className="btn" disabled={!text.trim()} onClick={() => act(c.id, { type: "assign", expert: text.trim() })}>ارجاع پرونده</button></div></>;
    case "review": return <>{field("اگر مدرکی کم است، نامش")}<div className="do"><button className="btn" onClick={() => act(c.id, { type: "docsOk" })}>مدارک کافی است</button><button className="btn line" disabled={!text.trim()} onClick={() => act(c.id, { type: "askDocs", ask: text.trim() })}>درخواست مدرک</button></div></>;
    case "work": return <>{c.returned && <p className="bad">برای اصلاح برگشته: {c.returned}</p>}{field("نظر کارشناس", 4)}<div className="do"><button className="btn" disabled={!text.trim()} onClick={() => act(c.id, { type: "submit", opinion: text.trim() })}>فرستادن برای کارشناس ارشد</button></div></>;
    case "senior": return <><p>{c.opinion}</p>{field("ایراد، اگر برمی‌گردد")}<div className="do"><button className="btn" onClick={() => act(c.id, { type: "approve" })}>تأیید گزارش</button><button className="btn line" disabled={!text.trim()} onClick={() => act(c.id, { type: "return", reason: text.trim() })}>برگشت برای اصلاح</button></div></>;
    case "offices": return <><p>{serviceOf(c.service).offices.join("، ")}</p><div className="do"><button className="btn" onClick={() => act(c.id, { type: "officesDone" })}>پاسخ اداره‌ها رسید</button></div></>;
    case "report": return <div className="do"><button className="btn" onClick={() => act(c.id, { type: "deliver", track: track() })}>صدور گزارش و کد رهگیری</button></div>;
    default: return null;
  }
}
