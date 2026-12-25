"use client";

import "@neshan-maps-platform/maplibre-sdk/style.css";
import type sdkTypes from "@neshan-maps-platform/maplibre-sdk";
import { useEffect, useRef, useState, type RefObject } from "react";
import { IRAN, type Point } from "@/lib/geo";

type Sdk = typeof sdkTypes;
type NeshanMap = InstanceType<Sdk["Map"]>;
type Marker = InstanceType<Sdk["Marker"]>;
type GeoJson = InstanceType<Sdk["GeoJSONSource"]>;

export type Target = Point & { zoom: number; pin: boolean; accuracy?: number };

const KEY = process.env.NEXT_PUBLIC_NESHAN_MAP_KEY;
const STYLE = "https://static.neshan.org/sdk/maplibre/styles/light.json";
const WHOLE_IRAN: [number, number, number, number] = [IRAN.west, IRAN.south, IRAN.east, IRAN.north];

/** A ring of points around the reported position, as wide as the phone's own error. */
function circle({ lat, lng }: Point, metres: number) {
  const ring = Array.from({ length: 65 }, (_, i) => {
    const angle = (i / 64) * 2 * Math.PI;
    const dLat = (metres / 111320) * Math.sin(angle);
    return [lng + ((metres / 111320) * Math.cos(angle)) / Math.cos((lat * Math.PI) / 180), lat + dLat];
  });
  return { type: "Feature" as const, properties: {}, geometry: { type: "Polygon" as const, coordinates: [ring] } };
}
const NOTHING = { type: "FeatureCollection" as const, features: [] };

/** Keeps the target clear of the search panel, which is beside the free part of the map or above it. */
function freeArea(box: HTMLElement) {
  const panel = document.getElementById("land-panel")?.getBoundingClientRect();
  if (!panel) return { top: 0, right: 0, bottom: 0, left: 0 };
  const map = box.getBoundingClientRect();
  return panel.left - map.left > map.width * 0.3
    ? { top: 0, right: map.right - panel.left, bottom: 0, left: 0 }
    : { top: Math.min(panel.bottom - map.top, map.height - 160), right: 0, bottom: 0, left: 0 };
}
function wholeIran(box: HTMLElement) {
  const free = freeArea(box);
  return { top: free.top + 16, right: free.right + 16, bottom: 16, left: 16 };
}

export function MapCanvas({ target, center }: { target: Target | null; center: RefObject<Point> }) {
  const box = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<NeshanMap | null>(null);
  const [problem, setProblem] = useState<"no-key" | "failed" | null>(KEY ? null : "no-key");
  const pin = useRef<Marker | null>(null);

  useEffect(() => {
    if (!KEY) return;
    let made: NeshanMap | undefined;
    let gone = false;
    import("@neshan-maps-platform/maplibre-sdk")
      .then(({ default: sdk }) => {
        if (gone || !box.current) return;
        made = new sdk.Map({
          container: box.current,
          style: STYLE,
          apiKey: KEY,
          bounds: WHOLE_IRAN,
          fitBoundsOptions: { padding: wholeIran(box.current) },
          // Neshan's terms: its logo stays in view, so it goes where the panel never is.
          copyRightPosition: "bottom-left",
          minZoom: 3,
          dragRotate: false,
          pitchWithRotate: false,
          locale: { "NavigationControl.ZoomIn": "بزرگ‌تر", "NavigationControl.ZoomOut": "کوچک‌تر", "Map.Title": "نقشه" },
        });
        made.touchZoomRotate.disableRotation();
        made.addControl(new sdk.NavigationControl({ showCompass: false }), "bottom-left");
        const live = made;
        let loaded = false;
        live.on("load", () => {
          loaded = true;
          live.addSource("accuracy", { type: "geojson", data: NOTHING });
          live.addLayer({ id: "accuracy", type: "fill", source: "accuracy", paint: { "fill-color": "#0f324b", "fill-opacity": 0.14 } });
          setProblem(null);
          setMap(live);
        });
        live.on("moveend", () => {
          const { lat, lng } = live.getCenter();
          center.current = { lat, lng };
        });
        live.on("error", ({ error }) => {
          const status = (error as Error & { status?: number }).status;
          console.error("map:", error.message);
          // One lost tile is not a broken map; no style, or a refused key, is.
          if (!loaded || (status && [401, 403, 480, 481, 483, 484, 485].includes(status))) setProblem("failed");
        });
      })
      .catch((error: unknown) => {
        console.error("map:", error);
        setProblem("failed");
      });
    return () => {
      gone = true;
      made?.remove();
    };
  }, [center]);

  useEffect(() => {
    if (!map || !box.current) return;
    let gone = false;
    pin.current?.remove();
    pin.current = null;
    void map.getSource<GeoJson>("accuracy")?.setData(target?.accuracy ? circle(target, target.accuracy) : NOTHING);
    if (!target) return;
    if (target.pin) {
      void import("@neshan-maps-platform/maplibre-sdk").then(({ default: sdk }) => {
        if (!gone) pin.current = new sdk.Marker({ color: "#dc7328", scale: 1.2 }).setLngLat(target).addTo(map);
      });
    }
    map.flyTo({ center: target, zoom: target.zoom, padding: freeArea(box.current), maxDuration: 3000 });
    return () => {
      gone = true;
    };
  }, [map, target]);

  // Turning a phone or tablet moves the panel, which could then cover the place.
  useEffect(() => {
    const element = box.current;
    if (!map || !element) return;
    let width = element.clientWidth;
    const refit = () => {
      if (element.clientWidth === width) return;
      width = element.clientWidth;
      if (target) map.jumpTo({ center: target, padding: freeArea(element) });
      else if (map.getZoom() < 6) map.fitBounds(WHOLE_IRAN, { padding: wholeIran(element), animate: false });
    };
    map.on("resize", refit);
    return () => {
      map.off("resize", refit);
    };
  }, [map, target]);

  return (
    <>
      {/* The library sets its own position on the box, so the size comes from the parent. */}
      <div className="absolute inset-0">
        <div ref={box} dir="ltr" className="size-full" />
      </div>
      {problem && (
        <p role="status" className="absolute inset-x-14 bottom-10 mx-auto w-fit rounded-xl bg-white px-4 py-3 text-center shadow-lg side:right-[min(30rem,55vw)]">
          {problem === "no-key" ? "کلید نقشه‌ی نشان هنوز تنظیم نشده است." : "نقشه‌ی نشان بار نشد. اتصال اینترنت را ببینید و صفحه را دوباره باز کنید."}
        </p>
      )}
    </>
  );
}
