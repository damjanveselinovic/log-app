"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentType } from "react";
import { AwardIcon, CalendarIcon, SettingsIcon, StatsIcon, TodayIcon } from "@/components/ui/icons";
import { cx } from "@/lib/cx";

type NavItem = { href: string; label: string; icon: ComponentType<{ size?: number }> };

export const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Today", icon: TodayIcon },
  { href: "/calendar", label: "Calendar", icon: CalendarIcon },
  { href: "/stats", label: "Stats", icon: StatsIcon },
  { href: "/achievements", label: "Achievements", icon: AwardIcon },
  { href: "/settings", label: "Settings", icon: SettingsIcon },
];

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/" || pathname.startsWith("/day/");
  // Trips and the photo map are opened from the Calendar.
  if (href === "/calendar" && (pathname.startsWith("/trips") || pathname === "/map")) return true;
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Highlights the current tab. Render inside <Suspense> with <BottomNavBar /> as fallback. */
export function BottomNav() {
  return <BottomNavBar pathname={usePathname()} />;
}

/** The bar itself; without a pathname (prerendered shell) no tab is highlighted. */
export function BottomNavBar({ pathname = null }: { pathname?: string | null }) {
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-separator bg-bar pb-[env(safe-area-inset-bottom)] backdrop-blur-bar backdrop-saturate-150"
    >
      <ul className="mx-auto grid h-nav max-w-page grid-cols-5">
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const active = pathname !== null && isActive(pathname, href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cx(
                  "flex h-full flex-col items-center justify-center gap-0.5 text-tab font-medium transition-colors duration-200",
                  active ? "text-accent" : "text-label-2 active:text-label",
                )}
              >
                <Icon size={26} />
                <span>{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
