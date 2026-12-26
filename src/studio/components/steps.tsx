import { Check } from "lucide-react";
import { fa } from "@/studio/land";
import { cn } from "@/studio/lib/utils";
import { Progress } from "@/studio/components/ui/progress";

/** Where an order stands. Phones get one line and a bar. */
export function Steps({ names, now, done = false }: { names: string[]; now: number; done?: boolean }) {
  return (
    <>
      <div className="grid gap-2 md:hidden">
        <p className="flex justify-between text-sm"><span className="font-medium">{names[now]}</span><span className="text-muted-foreground">مرحله‌ی {fa(now + 1)} از {fa(names.length)}</span></p>
        <Progress value={((now + (done ? 1 : 0.5)) / names.length) * 100} aria-label="پیشرفت" />
      </div>
      <ol className="hidden items-center gap-1.5 overflow-x-auto p-1 xl:gap-3 md:flex">
        {names.map((n, i) => {
          const past = done || i < now;
          return (
            <li key={n} aria-current={i === now ? "step" : undefined} className={cn("flex items-center gap-1.5 text-sm not-last:flex-1 xl:gap-3", past || i === now ? "font-medium" : "text-muted-foreground")}>
              <span className={cn("grid size-7 shrink-0 place-items-center rounded-full border text-xs", past && "border-primary bg-primary text-primary-foreground", i === now && !past && "border-primary ring-3 ring-primary/15")}>{past ? <Check className="size-3.5" /> : fa(i + 1)}</span>
              <span className="whitespace-nowrap">{n}</span>
              {i < names.length - 1 && <span className={cn("h-px min-w-2 flex-1 bg-border", past && "bg-primary")} />}
            </li>
          );
        })}
      </ol>
    </>
  );
}
