"use client";

import dynamic from "next/dynamic";

/** The app draws maps and reads the address bar's #, so it runs in the browser only. */
export const Studio = dynamic(() => import("@/studio/App").then((m) => m.App), {
  ssr: false,
  loading: () => (
    <main className="mx-auto max-w-6xl px-4 py-8 md:px-6 md:py-10">
      <h1 className="text-2xl font-bold md:text-3xl">زمینا</h1>
      <p className="mt-1.5 text-muted-foreground">در حال باز شدن…</p>
    </main>
  ),
});
