"use client";

import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { formatPoint, inIran, type Point } from "@/lib/geo";
import { MapCanvas, type Target } from "./map-canvas";
import { useSuggestions, type Suggestion } from "./use-suggestions";

type Chosen = Target & { title: string; detail: string };

const GEO_ERRORS: Record<number, string> = {
  1: "اجازه‌ی موقعیت داده نشد. آن را در تنظیمات مرورگر باز کنید یا نام محل را بنویسید.",
  2: "گوشی موقعیت را پیدا نکرد. GPS را روشن کنید و دوباره بزنید.",
  3: "پیدا کردن موقعیت طول کشید. در فضای باز دوباره بزنید.",
};

/** `heading`, `searchDot` and `hereDot` come from the server page, so the text is in the HTML. */
export function LandMap({ heading, searchDot, hereDot }: { heading: ReactNode; searchDot: ReactNode; hereDot: ReactNode }) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const center = useRef<Point>({ lat: 35.7, lng: 51.4 });
  const request = useRef(0);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [chosen, setChosen] = useState<Chosen | null>(null);
  const [locating, setLocating] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const { items, note, busy, mustPick } = useSuggestions(query, center);
  const listed = open && items.length > 0;

  function show(next: Chosen | null) {
    request.current++;
    setChosen(next);
    setLocating(false);
    setMessage(null);
    setCopied(false);
    setOpen(false);
    setActive(-1);
  }

  /** Coordinates alone say little, so the address is added when Neshan has one. */
  async function addAddress(place: Chosen) {
    const mine = request.current;
    try {
      const response = await fetch(`/api/address?lat=${place.lat}&lng=${place.lng}`);
      const { address } = (await response.json()) as { address?: string | null };
      if (address && mine === request.current) setChosen((now) => now && { ...now, detail: address });
    } catch {
      // The place is already on the map; the address is an extra.
    }
  }

  function choose(item: Suggestion) {
    const place = { title: item.title, detail: item.detail, lat: item.lat, lng: item.lng, zoom: item.zoom, pin: item.pin };
    show(place);
    setQuery(item.title);
    input.current?.blur();
    if (item.pin && item.title === formatPoint(item)) void addAddress(place);
  }

  function submit() {
    // UTM without a zone fits several places: the visitor has to say which one, we don't guess.
    const item = active < 0 && mustPick ? undefined : items[Math.max(active, 0)];
    if (item) choose(item);
    else {
      setOpen(true);
      input.current?.focus();
    }
  }

  function locate() {
    show(null);
    setQuery("");
    if (!navigator.geolocation) return setMessage("این مرورگر موقعیت را نمی‌دهد. نام محل را بنویسید.");
    setLocating(true);
    const mine = request.current;
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (mine !== request.current) return;
        const here = { lat: coords.latitude, lng: coords.longitude };
        if (!inIran(here)) {
          show(null);
          return setMessage("موقعیت شما بیرون از ایران نشان داده می‌شود. اگر VPN روشن است خاموشش کنید و دوباره بزنید.");
        }
        const metres = Math.max(1, Math.round(coords.accuracy));
        const place = {
          ...here,
          title: "شما اینجایید",
          detail: "",
          zoom: metres > 1000 ? 13 : metres > 100 ? 15.5 : 17.5,
          pin: true,
          accuracy: metres,
        };
        show(place);
        void addAddress(place);
      },
      (error) => {
        if (mine !== request.current) return;
        show(null);
        setMessage(GEO_ERRORS[error.code] ?? GEO_ERRORS[2]!);
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 10000 },
    );
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Escape") {
      setOpen(false);
      setActive(-1);
    } else if ((event.key === "ArrowDown" || event.key === "ArrowUp") && items.length) {
      event.preventDefault();
      setOpen(true);
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActive((now) => (now < 0 ? (step > 0 ? 0 : items.length - 1) : (now + step + items.length) % items.length));
    }
  }

  async function copy() {
    if (!chosen) return;
    try {
      await navigator.clipboard.writeText(formatPoint(chosen));
      setCopied(true);
    } catch {
      setMessage("کپی نشد. مختصات را نگه دارید و خودتان کپی کنید.");
    }
  }

  return (
    <>
      <MapCanvas target={chosen} center={center} />
      <div
        id="land-panel"
        className="absolute inset-x-3 top-20 z-10 mx-auto max-w-2xl rounded-2xl bg-navy p-4 text-sand shadow-xl md:top-28 md:p-6 side:right-6 side:left-auto side:mx-0 side:w-[min(26rem,50vw)] short:top-20 short:right-3 short:p-3"
      >
        {heading}
        <form
          role="search"
          className="relative mt-3 md:mt-5 short:mt-0"
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
          }}
        >
          <label htmlFor={`${id}-q`} className="flex items-center font-bold text-white md:text-lg short:text-base">
            زمین کجاست؟
            {searchDot}
          </label>
          <div className="mt-2 flex items-center gap-1 rounded-xl bg-white p-1 text-navy focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-orange">
            <input
              ref={input}
              id={`${id}-q`}
              type="text"
              inputMode="search"
              enterKeyHint="search"
              autoComplete="off"
              maxLength={2000}
              placeholder="استان، روستا یا مختصات"
              role="combobox"
              aria-expanded={listed}
              aria-controls={`${id}-list`}
              aria-autocomplete="list"
              aria-activedescendant={listed && active >= 0 ? `${id}-${active}` : undefined}
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setOpen(true);
                setActive(-1);
              }}
              onFocus={() => setOpen(true)}
              onKeyDown={onKeyDown}
              className="min-h-11 min-w-0 flex-1 bg-transparent px-3 text-base outline-none placeholder:text-navy-soft"
            />
            {query && (
              <button
                type="button"
                aria-label="پاک کردن"
                onClick={() => {
                  setQuery("");
                  show(null);
                  input.current?.focus();
                }}
                className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-lg hover:bg-sand-soft"
              >
                <Icon d="M6 6l12 12M18 6L6 18" />
              </button>
            )}
            <button aria-label="جستجو" className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-lg bg-orange text-ink">
              <Icon d="M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13ZM15.5 15.5L20.5 20.5" />
            </button>
          </div>
          {open && query.trim() && (items.length > 0 || note || busy) && (
            <div className="absolute inset-x-0 top-full z-20 mt-2 max-h-80 overflow-y-auto rounded-xl bg-white p-1.5 text-navy shadow-2xl">
              <ul id={`${id}-list`} role="listbox" aria-label="پیشنهادها">
                {items.map((item, i) => (
                  <li
                    key={`${item.title}-${item.lat}-${item.lng}`}
                    id={`${id}-${i}`}
                    role="option"
                    aria-selected={i === active}
                    // Keep the focus in the field, so the list is still there when the click lands.
                    onPointerDown={(event) => event.preventDefault()}
                    onClick={() => choose(item)}
                    className="cursor-pointer rounded-lg px-3 py-2 hover:bg-sand-soft aria-selected:bg-sand"
                  >
                    <bdi className="block font-bold">{item.title}</bdi>
                    {item.detail && <span className="block truncate text-sm text-navy-soft">{item.detail}</span>}
                  </li>
                ))}
              </ul>
              {(note || busy) && (
                <p role="status" className="px-3 py-2 text-sm text-navy-soft">
                  {note ?? "در حال جستجو…"}
                </p>
              )}
            </div>
          )}
        </form>
        <button
          type="button"
          onClick={locate}
          disabled={locating}
          className="btn mt-3 w-full short:mt-2 gap-2 border-2 border-sand/50 text-white hover:bg-white/10"
        >
          <Icon d="M12 18.5a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13ZM12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3" />
          {locating ? "در حال پیدا کردن شما…" : "الان سر زمینم"}
          {hereDot}
        </button>
        <div aria-live="polite">
          {message && <p className="mt-3 text-sm text-white">{message}</p>}
          {chosen && (
            <div className="mt-3 border-t border-sand/25 pt-3 short:mt-2 short:pt-1">
              <p className="font-bold text-white">
                <bdi>{chosen.title}</bdi>
              </p>
              {chosen.detail && <p className="text-sm">{chosen.detail}</p>}
              {chosen.accuracy && (
                <p className="text-sm">
                  خطای موقعیت تا {chosen.accuracy.toLocaleString("fa")} متر
                  {chosen.accuracy > 100 && "؛ برای دقت بیشتر GPS گوشی را روشن کنید"}
                </p>
              )}
              {chosen.pin && (
                <p className="mt-1 flex items-center justify-between gap-2 text-sm">
                  {chosen.title === formatPoint(chosen) ? <span>مختصات</span> : <bdi dir="ltr">{formatPoint(chosen)}</bdi>}
                  <button type="button" onClick={copy} className="min-h-11 cursor-pointer px-2 font-bold text-white underline underline-offset-4">
                    {copied ? "کپی شد" : "کپی مختصات"}
                  </button>
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  );
}

function Icon({ d }: { d: string }) {
  return (
    <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
      <path d={d} />
    </svg>
  );
}
