import { MousePointerClick, PenTool, type LucideIcon } from "lucide-react";
import { Field, FieldContent, FieldDescription, FieldLabel, FieldTitle } from "@/studio/components/ui/field";
import { RadioGroup, RadioGroupItem } from "@/studio/components/ui/radio-group";

const WAYS: [id: "parcel" | "draw", title: string, text: string, icon: LucideIcon][] = [
  ["parcel", "انتخاب قطعه", "روی نقشه روی زمین بزنید؛ مرزش خودکار مشخص می‌شود.", MousePointerClick],
  ["draw", "رسم محدوده", "گوشه‌های زمین را یکی‌یکی روی نقشه بزنید.", PenTool],
];

/** How to point at the land. */
export const Picker = ({ drawing, onDraw }: { drawing: boolean; onDraw: (on: boolean) => void }) => (
  <div className="grid gap-3">
    <RadioGroup value={drawing ? "draw" : "parcel"} onValueChange={(x) => onDraw(x === "draw")} aria-label="راه انتخاب زمین" className="grid-cols-2 gap-2 md:grid-cols-1 md:gap-3">
      {WAYS.map(([id, title, text, Icon]) => (
        <FieldLabel key={id} htmlFor={`way-${id}`}><Field orientation="horizontal" className="p-3! md:p-4!">
          <Icon className="size-4 shrink-0 md:mt-0.5 md:size-5 md:self-start" />
          <FieldContent><FieldTitle>{title}</FieldTitle><FieldDescription className="text-xs leading-5 max-md:hidden">{text}</FieldDescription></FieldContent>
          <RadioGroupItem value={id} id={`way-${id}`} aria-label={`${title}: ${text}`} />
        </Field></FieldLabel>
      ))}
    </RadioGroup>
    {drawing && <p className="text-sm leading-6 text-muted-foreground max-md:hidden">گوشه‌ها را می‌شود کشید و نقطه‌ی وسط هر ضلع گوشه‌ی تازه می‌سازد. با زدن گوشه‌ی اول، رسم تمام می‌شود.</p>}
  </div>
);
