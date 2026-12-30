import type { ReactNode } from "react";
import { Check, type LucideIcon } from "lucide-react";
import { cn } from "@/studio/lib/utils";

export type Stop = { title: ReactNode; text?: ReactNode; icon: LucideIcon; /** Goes back to this step, once it is done. */ onOpen?: () => void; /** Stands beside the title of a done step. */ end?: ReactNode };

/** The steps under each other on a line, with the work of the current one inside it. In a `sheet`, phones get only that work. */
export const Rail = ({ stops, now, sheet = false, children }: { stops: Stop[]; now: number; sheet?: boolean; children: ReactNode }) => (
  <ol aria-label="قدم‌ها" className="grid">
    {stops.map(({ title, text, icon: Icon, onOpen, end }, i) => {
      const done = i < now, on = i === now;
      const head = <><span className="flex items-center gap-1.5 text-base leading-6 font-bold">{title}</span>{text && <span className="block text-sm leading-6 text-muted-foreground">{text}</span>}</>;
      return (
        <li key={i} aria-current={on ? "step" : undefined} className={cn("grid grid-cols-[2.25rem_minmax(0,1fr)] gap-x-4", sheet && "max-md:block", sheet && !on && "max-md:hidden")}>
          <span className={cn("grid size-9 place-items-center rounded-full border-2 [&_svg]:size-4.5", on ? "border-primary bg-primary text-primary-foreground" : done ? "border-primary bg-card text-primary" : "border-input bg-card text-muted-foreground", sheet && "max-md:hidden")}>{done ? <Check aria-label="انجام شد" /> : <Icon aria-hidden />}</span>
          <div className={cn("flex items-start gap-2 pt-1", !on && !done && "text-muted-foreground", sheet && "max-md:hidden")}>
            {done && onOpen ? <button type="button" onClick={onOpen} className="min-w-0 flex-1 rounded-sm text-start outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50">{head}</button> : <div className="min-w-0 flex-1">{head}</div>}
            {done && end}
          </div>
          <span aria-hidden className={cn("mx-auto my-2 min-h-5 w-0.5", i < stops.length - 1 && (done ? "bg-primary" : "bg-input"), "max-md:hidden")} />
          <div className={cn("min-w-0", on ? "pt-4 pb-6 max-md:col-span-2" : "max-md:h-4")}>{on && children}</div>
        </li>
      );
    })}
  </ol>
);
