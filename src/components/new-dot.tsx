import { isNew, type Feature } from "@/lib/releases";

export function NewDot({ feature }: { feature: Feature }) {
  if (!isNew(feature)) return null;
  return <span role="img" aria-label="تازه" title="تازه" className="ms-2 inline-block size-2 rounded-full bg-orange" />;
}
