/** The aerial photo under the lands. Any service with {z}/{x}/{y} tiles in Web Mercator can take its place. */
export const SATELLITE = {
  url: process.env.NEXT_PUBLIC_SATELLITE_URL?.trim() || "https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
  credit: process.env.NEXT_PUBLIC_SATELLITE_CREDIT?.trim() || "Powered by Esri | Esri, Vantor, Earthstar Geographics, and the GIS User Community",
  /** Closer than this the same photo is enlarged: villages often have none sharper. */
  closest: 18,
  /** Extra options of the plain map, for a source whose tiles are not the usual size. */
  leaflet: {},
};
