"use client";

import { useActionState, useEffect, useState } from "react";
import { loginAction, type LoginState } from "./actions";

/** The server sends the wait with each code; a wrong code must not restart the clock. */
function useWait(state: LoginState) {
  const [until, setUntil] = useState(0);
  const [left, setLeft] = useState(0);
  useEffect(() => {
    if (state.waitSeconds) setUntil(Date.now() + state.waitSeconds * 1000);
  }, [state]);
  useEffect(() => {
    const tick = () => setLeft(Math.max(0, Math.ceil((until - Date.now()) / 1000)));
    tick();
    const timer = setInterval(tick, 500);
    return () => clearInterval(timer);
  }, [until]);
  return left;
}

const clock = (seconds: number) =>
  `${Math.floor(seconds / 60).toLocaleString("fa-IR")}:${(seconds % 60).toLocaleString("fa-IR", { minimumIntegerDigits: 2 })}`;

export function LoginForm() {
  const [state, action, pending] = useActionState(loginAction, { step: "phone", phone: "" });
  const wait = useWait(state);
  const error = state.error && (
    <p id="error" role="alert" className="mt-2 font-bold text-danger">
      {state.error}
    </p>
  );

  if (state.step === "phone")
    return (
      <form action={action} key="phone">
        <h1 className="text-3xl font-extrabold">ورود به زمینا</h1>
        <p className="mt-2">یک کد به موبایل شما پیامک می‌شود. اگر حساب ندارید همان لحظه ساخته می‌شود.</p>
        <label htmlFor="phone" className="mt-8 mb-2 block font-bold">
          شماره‌ی موبایل
        </label>
        <input
          id="phone"
          name="phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          dir="ltr"
          required
          defaultValue={state.phone}
          placeholder="0912 000 0000"
          aria-invalid={!!state.error}
          aria-describedby={state.error ? "error" : undefined}
          className="field"
        />
        {error}
        <button name="intent" value="send" disabled={pending} className="btn btn-main mt-5 w-full">
          دریافت کد
        </button>
      </form>
    );

  return (
    <form action={action} key="code">
      <h1 className="text-3xl font-extrabold">کد پیامک‌شده را بنویسید</h1>
      <input type="hidden" name="phone" value={state.phone} />
      <label htmlFor="code" className="mt-8 mb-2 block font-bold">
        کد ۵ رقمی که به <bdi dir="ltr">{state.phone}</bdi> فرستادیم
      </label>
      <input
        id="code"
        name="code"
        inputMode="numeric"
        autoComplete="one-time-code"
        dir="ltr"
        autoFocus
        maxLength={5}
        aria-invalid={!!state.error}
        aria-describedby={state.error ? "error" : undefined}
        className="field text-center text-2xl font-bold tracking-[0.4em]"
      />
      {error}
      <button name="intent" value="verify" disabled={pending} className="btn btn-main mt-5 w-full">
        ورود
      </button>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-6">
        <button name="intent" value="change" disabled={pending} className="min-h-11 cursor-pointer underline underline-offset-4">
          تغییر شماره
        </button>
        {wait > 0 ? (
          <span className="text-navy-soft">ارسال دوباره تا {clock(wait)}</span>
        ) : (
          <button name="intent" value="send" disabled={pending} className="min-h-11 cursor-pointer underline underline-offset-4">
            ارسال دوباره‌ی کد
          </button>
        )}
      </div>
    </form>
  );
}
