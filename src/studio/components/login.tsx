import { useEffect, useState, type FormEvent } from "react";
import { FlaskConical, Info, LoaderCircle } from "lucide-react";
import { en, fa } from "@/studio/land";
import { ROLE_LABEL } from "@/lib/roles";
import { askCode, login, useStore } from "@/studio/store";
import { cn } from "@/studio/lib/utils";
import { TESTERS } from "@/studio/testers";
import { NewDot } from "@/studio/components/land";
import { Alert, AlertDescription, AlertTitle } from "@/studio/components/ui/alert";
import { Badge } from "@/studio/components/ui/badge";
import { Button } from "@/studio/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/studio/components/ui/card";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/studio/components/ui/field";
import { Input } from "@/studio/components/ui/input";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/studio/components/ui/input-otp";

/** The online demo, which has no server behind it: demo/server.ts. */
const DEMO = !!process.env.NEXT_PUBLIC_DEMO;

export function Login({ level = 2 }: { /** Of its headings on the page. */ level?: number }) {
  const { local } = useStore();
  const [phone, setPhone] = useState("");
  const [sent, setSent] = useState<{ phone: string; code?: string } | null>(null);
  const [code, setCode] = useState("");
  const [wait, setWait] = useState(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [back, setBack] = useState(false); // came back to change the number
  useEffect(() => { if (!wait) return; const t = setTimeout(() => setWait(wait - 1), 1000); return () => clearTimeout(t); }, [wait]);

  const run = async (work: () => Promise<void>) => {
    setBusy(true); setError("");
    try { await work(); } catch (e) { setError((e as Error).message); }
    setBusy(false);
  };
  const ask = (to: string, fill = false) => run(async () => {
    const answer = await askCode(to);
    setSent(answer); setWait(answer.code ? 0 : answer.wait); setCode(fill ? (answer.code ?? "") : "");
  });
  const miss = (why: string, id: string) => { setError(why); document.getElementById(id)?.focus(); };
  const check = (e: FormEvent) => { e.preventDefault(); if (busy || !sent) return; if (code.length < 5) return miss("هر پنج رقم کد را بنویسید.", "login-code"); void run(() => login(sent.phone, en(code)).catch((x) => { setCode(""); throw x; })); };
  const spin = busy && <LoaderCircle className="animate-spin" />;
  return (
    <div className="@container"><div className={cn("grid items-start gap-4", local && !sent ? "@2xl:grid-cols-2" : "@2xl:max-w-md")}>
      <Card>
        <CardHeader><CardTitle role="heading" aria-level={level} className="flex items-center gap-1.5">{sent ? "کد ورود را بنویسید" : "ورود با موبایل"}<NewDot id="login" /></CardTitle><CardDescription>{sent ? <>کد به شماره‌ی <bdi>{fa(sent.phone)}</bdi> مربوط است.</> : "خبر قیمت، مدارک و گزارش با همین شماره می‌آید."}</CardDescription></CardHeader>
        <CardContent>
          {sent ? (
            <form onSubmit={check}><FieldGroup className="gap-5">
              {sent.code && <Alert><Info /><AlertTitle>پیامک هنوز وصل نیست</AlertTitle><AlertDescription><span>کد شما: <Badge variant="secondary" id="demo-code">{fa(sent.code)}</Badge></span></AlertDescription></Alert>}
              <Field data-invalid={!!error}><FieldLabel htmlFor="login-code">کد پنج رقمی</FieldLabel>
                <div dir="ltr"><InputOTP id="login-code" autoFocus aria-invalid={!!error} aria-describedby={error ? "login-error" : undefined} maxLength={5} value={code} onChange={setCode} autoComplete="one-time-code" containerClassName="justify-center"><InputOTPGroup>{[0, 1, 2, 3, 4].map((i) => <InputOTPSlot key={i} index={i} className="size-11" />)}</InputOTPGroup></InputOTP></div>
                {error && <FieldError id="login-error">{error}</FieldError>}
              </Field>
              <Field><Button type="submit" aria-disabled={busy}>{spin}ورود</Button>
                <Button type="button" variant="outline" disabled={busy || wait > 0} onClick={() => ask(sent.phone)}>{wait > 0 ? `کد تازه تا ${fa(wait)} ثانیه‌ی دیگر` : "فرستادن کد تازه"}</Button>
                <Button type="button" variant="ghost" onClick={() => { setSent(null); setCode(""); setError(""); setBack(true); }}>تغییر شماره</Button></Field>
            </FieldGroup></form>
          ) : (
            <form onSubmit={(e) => { e.preventDefault(); if (busy) return; if (!phone.trim()) return miss("شماره‌ی موبایلتان را بنویسید.", "login-phone"); void ask(phone); }}><FieldGroup className="gap-5">
              <Field data-invalid={!!error}><FieldLabel htmlFor="login-phone">شماره‌ی موبایل</FieldLabel><Input id="login-phone" autoFocus={back} aria-describedby={error ? "login-error" : undefined} type="tel" dir="ltr" autoComplete="tel" aria-invalid={!!error} placeholder="۰۹۱۲۳۴۵۶۷۸۹" value={phone} onChange={(e) => setPhone(e.target.value)} />{error && <FieldError id="login-error">{error}</FieldError>}</Field>
              <Button type="submit" aria-disabled={busy}>{spin}گرفتن کد</Button>
            </FieldGroup></form>
          )}
        </CardContent>
      </Card>
      {local && !sent && (
        <Card className="gap-4">
          <CardHeader><CardTitle role="heading" aria-level={level} className="flex items-center gap-2 text-base"><FlaskConical className="size-4" />حساب‌های آزمایشی</CardTitle><CardDescription>{DEMO ? "برای دیدن هر طرف کار، از حساب خارج شوید و با نقش دیگر وارد شوید. همه‌چیز فقط در همین مرورگر می‌ماند." : "فقط روی کامپیوتر خودتان دیده می‌شوند. برای دیدن دو طرف کار، هر نقش را در یک مرورگر یا پنجره‌ی ناشناس باز کنید."}</CardDescription></CardHeader>
          <CardContent className="grid grid-cols-2 gap-2">{TESTERS.map((t) => <Button key={t.phone} variant="outline" size="sm" disabled={busy} onClick={() => ask(t.phone, true)}>{ROLE_LABEL[t.role]}</Button>)}</CardContent>
        </Card>
      )}
    </div></div>
  );
}
