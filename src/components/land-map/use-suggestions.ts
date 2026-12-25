import { useEffect, useState, type RefObject } from "react";
import { formatPoint, type Point } from "@/lib/geo";
import { readLandQuery } from "@/lib/land-query";
import type { Place } from "@/lib/neshan";
import { findProvinces } from "@/lib/provinces";

export type Suggestion = Place & { pin: boolean };
export type Suggestions = { items: Suggestion[]; note: string | null; busy: boolean; mustPick: boolean };

const NOTES = {
  outside: "این مختصات بیرون از ایران است. ترتیب عددها و زون را ببینید.",
  "short-link": "از این لینک مختصات پیدا نشد. لینک را باز کنید و نشانی کامل یا خود مختصات را اینجا بگذارید.",
  record: "با پلاک ثبتی و کد پستی هنوز نمی‌توانیم زمین را پیدا کنیم. نام روستا یا شهر، یا مختصات روی سند را بنویسید.",
} as const;
const ERRORS: Record<string, string> = {
  "no-key": "جستجوی نام محل هنوز وصل نشده است. استان یا مختصات را بنویسید.",
  limit: "جستجوها زیاد شد. یک دقیقه‌ی دیگر دوباره بزنید.",
};

/** What can be answered without the network: provinces, coordinates, map links. */
export function localSuggestions(query: string): Omit<Suggestions, "busy" | "mustPick"> & { remote: string | null } {
  const read = readLandQuery(query);
  if (read.kind === "points") {
    const items = read.points.map((p) => ({
      ...p,
      title: formatPoint(p),
      detail: p.zone ? `مختصات UTM، زون ${p.zone.toLocaleString("fa")}` : "مختصات جغرافیایی",
      zoom: 17,
      pin: true,
    }));
    return { items, note: items.length > 1 ? "زون روی سند نوشته شده است. همان را انتخاب کنید." : null, remote: null };
  }
  if (read.kind === "text") {
    const items = findProvinces(read.text).map((p) => ({ ...p, title: `استان ${p.name}`, detail: "", zoom: 7.5, pin: false }));
    return { items, note: null, remote: read.text.length > 1 ? read.text : null };
  }
  return { items: [], note: read.kind === "empty" ? null : NOTES[read.kind], remote: null };
}

export function useSuggestions(query: string, center: RefObject<Point>): Suggestions {
  const [reply, setReply] = useState<{ query: string; items: Suggestion[]; note: string | null } | null>(null);
  const local = localSuggestions(query);
  const { remote } = local;

  useEffect(() => {
    if (!remote) return;
    const stop = new AbortController();
    const timer = setTimeout(async () => {
      const { lat, lng } = center.current;
      const params = new URLSearchParams({ term: remote, lat: String(lat), lng: String(lng) });
      try {
        const response = await fetch(`/api/places?${params}`, { signal: stop.signal });
        const body = (await response.json()) as { places?: Place[]; error?: string };
        const items = (body.places ?? []).map((place) => ({ ...place, pin: true }));
        const failed = ERRORS[body.error ?? ""] ?? "جستجو انجام نشد. دوباره امتحان کنید.";
        setReply({ query: remote, items, note: response.ok ? null : failed });
      } catch {
        if (!stop.signal.aborted) setReply({ query: remote, items: [], note: "جستجو انجام نشد. اتصال اینترنت را ببینید." });
      }
    }, 350);
    return () => {
      clearTimeout(timer);
      stop.abort();
    };
  }, [remote, center]);

  if (!remote) return { items: local.items, note: local.note, busy: false, mustPick: local.items.length > 1 };
  const done = reply?.query === remote ? reply : null;
  const items = [...local.items, ...(done?.items ?? [])];
  return { items, mustPick: false, busy: !done, note: done ? (done.note ?? (items.length ? null : "جایی با این نام پیدا نشد.")) : null };
}
