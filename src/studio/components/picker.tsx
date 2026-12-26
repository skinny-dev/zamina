import { Check, MousePointerClick, PenTool, type LucideIcon } from "lucide-react";
import { fa } from "@/studio/land";
import { cn } from "@/studio/lib/utils";
import { NewDot } from "@/studio/components/land";
import { Field, FieldContent, FieldDescription, FieldLabel, FieldTitle } from "@/studio/components/ui/field";
import { RadioGroup, RadioGroupItem } from "@/studio/components/ui/radio-group";

const STEPS = ["انتخاب زمین", "بررسی رایگان", "ثبت درخواست"];

/** Where the person is on the way from the map to an order. */
export const PickSteps = ({ now }: { now: number }) => (
  <ol aria-label="قدم‌ها" className="flex items-center gap-2 border-b px-4 py-3 text-xs">
    {STEPS.map((s, i) => (
      <li key={s} aria-current={i === now ? "step" : undefined} className={cn("flex items-center gap-1.5 whitespace-nowrap not-last:flex-1", i === now ? "font-semibold" : "text-muted-foreground")}>
        <span className={cn("grid size-5 shrink-0 place-items-center rounded-full border", i < now && "border-primary bg-primary text-primary-foreground", i === now && "border-brand bg-brand/15 text-foreground")}>{i < now ? <Check className="size-3" /> : fa(i + 1)}</span>
        {s}{i < STEPS.length - 1 && <span className="h-px min-w-2 flex-1 bg-border" />}
      </li>
    ))}
  </ol>
);

const WAYS: [id: "parcel" | "draw", title: string, text: string, icon: LucideIcon][] = [
  ["parcel", "انتخاب قطعه", "روی نقشه روی زمین بزنید؛ مرزش خودکار مشخص می‌شود.", MousePointerClick],
  ["draw", "رسم محدوده", "گوشه‌های زمین را یکی‌یکی روی نقشه بزنید.", PenTool],
];

/** The first step: how to point at the land. */
export const Picker = ({ drawing, onDraw }: { drawing: boolean; onDraw: (on: boolean) => void }) => (
  <section className="grid gap-3 p-4">
    <div className="grid gap-0.5"><h1 className="flex items-center gap-1.5 text-lg font-semibold">زمین را انتخاب کنید<NewDot id="pick" /></h1><p className="text-sm text-muted-foreground max-md:hidden">جستجو کنید یا یکی از این دو راه را بردارید.</p></div>
    <RadioGroup value={drawing ? "draw" : "parcel"} onValueChange={(x) => onDraw(x === "draw")} aria-label="راه انتخاب زمین" className="grid-cols-2 gap-2 md:grid-cols-1 md:gap-3">
      {WAYS.map(([id, title, text, Icon]) => (
        <FieldLabel key={id} htmlFor={`way-${id}`} className="has-data-[state=checked]:border-brand has-data-[state=checked]:bg-brand/5"><Field orientation="horizontal" className="p-3! md:p-4!">
          <Icon className="size-4 shrink-0 md:mt-0.5 md:size-5 md:self-start" />
          <FieldContent><FieldTitle>{title}</FieldTitle><FieldDescription className="text-xs leading-5 max-md:hidden">{text}</FieldDescription></FieldContent>
          <RadioGroupItem value={id} id={`way-${id}`} />
        </Field></FieldLabel>
      ))}
    </RadioGroup>
    {drawing && <p className="text-sm leading-6 text-muted-foreground max-md:hidden">گوشه‌ها را می‌شود کشید و نقطه‌ی وسط هر ضلع گوشه‌ی تازه می‌سازد. با زدن گوشه‌ی اول، رسم تمام می‌شود.</p>}
  </section>
);
