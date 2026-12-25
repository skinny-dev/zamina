import { useState, type FormEvent } from "react";
import { Info } from "lucide-react";
import { en, fa } from "@/land";
import { login } from "@/store";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";

export function Login() {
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
    login(phone);
  };
  return (
    <Card className="mx-auto w-full max-w-sm">
      <CardHeader><CardTitle>{sent ? "کد ورود را بنویسید" : "ورود با موبایل"}</CardTitle><CardDescription>{sent ? <>کد به شماره‌ی <bdi>{fa(phone)}</bdi> مربوط است.</> : "خبر قیمت، مدارک و گزارش با همین شماره می‌آید."}</CardDescription></CardHeader>
      <CardContent>
        {sent ? (
          <form onSubmit={check}><FieldGroup className="gap-5">
            <Alert><Info /><AlertTitle>پیامک هنوز وصل نیست</AlertTitle><AlertDescription><span>کد نمایشی: <Badge variant="secondary" id="demo-code">{fa(sent)}</Badge></span></AlertDescription></Alert>
            <Field data-invalid={!!error}><FieldLabel htmlFor="login-code">کد پنج رقمی</FieldLabel>
              <div dir="ltr"><InputOTP id="login-code" maxLength={5} value={code} onChange={setCode} containerClassName="justify-center"><InputOTPGroup>{[0, 1, 2, 3, 4].map((i) => <InputOTPSlot key={i} index={i} className="size-11" />)}</InputOTPGroup></InputOTP></div>
              {error && <FieldError>{error}</FieldError>}
            </Field>
            <Field><Button type="submit" disabled={code.length < 5}>ورود</Button><Button type="button" variant="ghost" onClick={() => { setSent(""); setCode(""); setError(""); }}>تغییر شماره</Button></Field>
          </FieldGroup></form>
        ) : (
          <form onSubmit={ask}><FieldGroup className="gap-5">
            <Field data-invalid={!!error}><FieldLabel htmlFor="login-phone">شماره‌ی موبایل</FieldLabel><Input id="login-phone" type="tel" dir="ltr" autoComplete="tel" aria-invalid={!!error} placeholder="۰۹۱۲۳۴۵۶۷۸۹" value={phone} onChange={(e) => setPhone(e.target.value)} />{error && <FieldError>{error}</FieldError>}</Field>
            <Button type="submit">گرفتن کد</Button>
          </FieldGroup></form>
        )}
      </CardContent>
    </Card>
  );
}
