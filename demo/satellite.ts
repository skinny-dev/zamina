/** The demo carries its own photo, because a published page may not load pictures from other sites. Nine large tiles, all of one zoom. */
export const SATELLITE = { url: "./tiles/{x}-{y}.jpg", credit: "Contains modified Copernicus Sentinel data 2026", closest: 15, leaflet: { minNativeZoom: 15, tileSize: 1024, zoomOffset: -2 } };
