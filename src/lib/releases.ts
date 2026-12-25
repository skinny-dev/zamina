/**
 * Design rule: whatever is new or changed since the latest release carries a small dot.
 * On each release, set LATEST_RELEASE to its version. Give a feature the version it will ship in.
 * Before the first release nothing is marked, because there is nothing to compare with.
 */
export const LATEST_RELEASE: string | null = "0.1.0";

export const FEATURES = {
  staff: "0.1.0",
  mapSearch: "0.2.0",
  mapHere: "0.2.0",
} as const satisfies Record<string, string>;
export type Feature = keyof typeof FEATURES;

const parts = (version: string) => version.split(".").map(Number);

export function isNewer(version: string, than: string | null): boolean {
  if (than === null) return false;
  const [a, b] = [parts(version), parts(than)];
  const i = [0, 1, 2].find((n) => (a[n] ?? 0) !== (b[n] ?? 0));
  return i !== undefined && (a[i] ?? 0) > (b[i] ?? 0);
}

export const isNew = (feature: Feature) => isNewer(FEATURES[feature], LATEST_RELEASE);
