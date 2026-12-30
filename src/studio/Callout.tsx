import { useEffect, useReducer, useState, type ReactNode } from "react";
import type { View } from "@/studio/Sketch";

/** What a bubble says, and the point on the map it stands on. */
export type Tip = { x: number; y: number; body: ReactNode };

/** A bubble tied to a place on the map. Phones leave it out, because the card below already says the same. */
export function Callout({ view, tip }: { view: View; tip: Tip }) {
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  const [busy, setBusy] = useState(false);
  useEffect(() => view.watch((b) => { setBusy(b); redraw(); }), [view]);
  const [x, y] = view.to(tip.x, tip.y);
  return (
    <div dir="rtl" data-callout className="absolute z-400 flex -translate-x-1/2 -translate-y-full flex-col items-center max-md:hidden" style={{ left: x, top: y, visibility: busy ? "hidden" : undefined }}>
      <div className="w-60 rounded-md border bg-background p-4 shadow-lift">{tip.body}</div>
      <span className="h-5 w-0.5 bg-brand" /><span className="-mb-1 size-2.5 rounded-full bg-brand" />
    </div>
  );
}
