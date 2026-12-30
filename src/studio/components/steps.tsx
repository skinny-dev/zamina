import { Check } from "lucide-react";
import { fa } from "@/studio/land";
import { cn } from "@/studio/lib/utils";
import { Progress } from "@/studio/components/ui/progress";

/** Where a case stands, in one row. Phones get one line and a bar. */
export function Steps({ names, now, done = false }: { names: string[]; now: number; done?: boolean }) {
  return (
    <>
      <div className="grid gap-2 md:hidden">
        <p className="flex justify-between text-sm"><span className="font-semibold">{names[now]}</span><span className="text-muted-foreground">مرحله‌ی {fa(now + 1)} از {fa(names.length)}</span></p>
        <Progress value={((now + (done ? 1 : 0.5)) / names.length) * 100} aria-label="پیشرفت پرونده" aria-valuetext={`${names[now]}، مرحله‌ی ${fa(now + 1)} از ${fa(names.length)}`} />
      </div>
      <ol className="hidden items-center gap-2 overflow-x-auto md:flex xl:gap-3">
        {names.map((n, i) => {
          const past = done || i < now;
          const on = i === now && !past;
          return (
            <li key={n} aria-current={i === now ? "step" : undefined} className={cn("flex items-center gap-2 text-sm not-last:flex-1 xl:gap-3", past || on ? "font-semibold" : "text-muted-foreground")}>
              <span className={cn("grid size-8 shrink-0 place-items-center rounded-full border-2 text-xs", on ? "border-primary bg-primary text-primary-foreground" : past ? "border-primary bg-card text-primary" : "border-input bg-card")}>{past ? <Check className="size-4" aria-label="انجام شد" /> : fa(i + 1)}</span>
              <span className="whitespace-nowrap">{n}</span>
              {i < names.length - 1 && <span className={cn("h-0.5 min-w-2 flex-1", past ? "bg-primary" : "bg-border")} />}
            </li>
          );
        })}
      </ol>
    </>
  );
}
