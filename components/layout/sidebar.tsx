"use client";

import type { Route } from "next";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarDays,
  CheckSquare,
  LayoutDashboard,
  ShieldCheck,
  Target,
  TrendingUp,
  BarChart3
} from "lucide-react";

import { useActiveClient } from "@/lib/client-context";
import { cn } from "@/lib/utils";

export const navigation: Array<{
  href: Route;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { href: "/", label: "Overview", icon: LayoutDashboard },
  { href: "/campaigns", label: "Campaigns", icon: Target },
  { href: "/calendar", label: "Calendar", icon: CalendarDays },
  { href: "/approvals", label: "Approvals", icon: CheckSquare },
  { href: "/revenue-modeling", label: "Reporting", icon: BarChart3 },
  { href: "/performance", label: "Performance", icon: TrendingUp },
  { href: "/web-analytics", label: "Web Analytics", icon: BarChart3 },
  { href: "/settings", label: "Settings", icon: ShieldCheck }
];

export function Sidebar() {
  const pathname = usePathname();
  const { clients, activeClient } = useActiveClient();

  return (
    <aside className="sticky top-0 hidden h-screen w-[16rem] flex-col border-r border-[color:var(--surface-border-soft)] bg-[color:var(--surface-sidebar)] lg:flex">
      <div className="flex-1 overflow-y-auto px-3 py-4">
        <div className="space-y-7">
          <div>
            <p className="px-3 text-[0.66rem] uppercase tracking-[0.26em] text-muted-foreground">
              Neighborhood Media OS
            </p>
            <div className="mt-3 flex justify-center rounded-[1rem] border border-[color:var(--surface-border-soft)] bg-[color:var(--surface-soft)] px-3 py-4">
              <Image
                alt="Neighborhood Media logo"
                className="h-auto w-auto max-w-[170px] object-contain"
                height={120}
                priority
                src="/neighborhood-media-mark.svg"
                width={120}
              />
            </div>
            <p className="mt-3 px-3 text-[0.68rem] uppercase tracking-[0.18em] text-muted-foreground">
              {clients.length} active client workspace{clients.length === 1 ? "" : "s"}
            </p>
          </div>
          <div>
            <p className="mb-2 px-3 text-[0.68rem] uppercase tracking-[0.24em] text-muted-foreground">
              Workspace
            </p>
            <nav className="space-y-1">
            {navigation.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;

              return (
                <Link
                  className={cn(
                    "group flex items-center gap-3 rounded-[1.1rem] px-4 py-3 text-sm transition duration-200",
                    active
                      ? pathname === "/" && activeClient.id === "client-r40-lic" ? "bg-[#e0efe1] text-[#175d30]" : "bg-[var(--app-accent-soft)] text-foreground"
                      : "text-foreground/72 hover:bg-accent/20 hover:text-foreground"
                  )}
                  href={item.href}
                  key={item.href}
                >
                  <span
                    className={cn(
                      "flex h-8 w-8 items-center justify-center rounded-full transition",
                      active
                        ? "bg-[var(--app-accent-panel)] text-foreground"
                        : "bg-accent/16 text-muted-foreground group-hover:bg-accent/22 group-hover:text-foreground"
                    )}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <span>{item.label}</span>
                </Link>
              );
            })}
            </nav>
          </div>
        </div>
      </div>

    </aside>
  );
}
