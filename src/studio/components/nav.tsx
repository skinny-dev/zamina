import { BadgeCheck, ChevronDown, House, LayoutDashboard, Map as MapIcon, UserRound, type LucideIcon } from "lucide-react";
import { isStaff } from "@/lib/roles";
import { unread, useStore, type Me } from "@/studio/store";
import { cn } from "@/studio/lib/utils";
import { Count, NewDot } from "@/studio/components/land";
import { Button } from "@/studio/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/studio/components/ui/dropdown-menu";

const NAV: [id: string, label: string, icon: LucideIcon][] = [["home", "خانه", House], ["map", "نقشه", MapIcon], ["account", "زمینای من", UserRound], ["verify", "استعلام", BadgeCheck], ["desk", "میز کار", LayoutDashboard]];
export const navFor = (me: Me | null | undefined) => NAV.filter(([id]) => id !== "desk" || (!!me && isStaff(me.role)));

export const Logo = ({ className }: { className?: string }) => (
  <a href="#home" aria-label="زمینا، خانه" className={cn("shrink-0", className)}><img src="/logo-light.svg" alt="" className="h-7 dark:hidden" /><img src="/logo-dark.svg" alt="" className="hidden h-7 dark:block" /></a>
);

/** The map has no header of its own on wide screens: the account and the other sections share this button. */
export function AccountButton({ className }: { className?: string }) {
  const store = useStore();
  return (
    <div className={cn("flex", className)}>
      <Button asChild variant="cta" className="rounded-e-none"><a href="#account">{store.me ? "زمینای من" : "ورود"}<Count n={unread(store)} /></a></Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild><Button variant="cta" size="icon" className="rounded-s-none border-s border-brand-foreground/20" aria-label="بخش‌ها" title="بخش‌ها"><ChevronDown /></Button></DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">{navFor(store.me).map(([id, label, Icon]) => <DropdownMenuItem key={id} asChild><a href={`#${id}`}><Icon />{label}<NewDot id={id} /></a></DropdownMenuItem>)}</DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
