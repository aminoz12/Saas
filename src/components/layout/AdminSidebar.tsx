"use client";

import {
  ChevronDown,
  LogOut,
  Menu,
  ShieldCheck,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useAuth } from "@/components/providers/AuthProvider";
import { ADMIN_NAV, isAdminRouteActive } from "@/lib/admin/navigation";
import { cn } from "@/lib/utils";

export function AdminSidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { logout, profile } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});

  const title = useMemo(
    () => profile?.display_name ?? "Administrateur",
    [profile],
  );

  return (
    <>
      <div className="flex items-center justify-between border-b border-zinc-200 bg-white px-4 py-3 lg:hidden dark:border-zinc-800 dark:bg-zinc-950">
        <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
          Pièces Auto — Admin
        </span>
        <button
          type="button"
          className="rounded-lg p-2 text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
          aria-label="Ouvrir le menu"
          onClick={() => setMobileOpen(true)}
        >
          <Menu className="h-5 w-5" />
        </button>
      </div>

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex min-h-screen w-72 flex-col border-r border-zinc-200 bg-white text-zinc-800 transition-transform lg:static lg:translate-x-0 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100",
          mobileOpen ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-zinc-200 px-4 dark:border-zinc-800">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold">
              <ShieldCheck className="h-4 w-4 text-blue-600 dark:text-emerald-400" />
              Espace admin
            </div>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              Vision globale, pilotage et contrôle.
            </p>
          </div>
          <button
            type="button"
            className="rounded-lg p-1 text-zinc-500 hover:bg-zinc-100 lg:hidden dark:text-zinc-400 dark:hover:bg-zinc-800"
            onClick={() => setMobileOpen(false)}
            aria-label="Fermer le menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
          <p className="text-xs uppercase tracking-[0.2em] text-zinc-400">Session</p>
          <p className="mt-1 text-sm font-medium text-zinc-900 dark:text-zinc-100">{title}</p>
        </div>

        <nav className="flex flex-1 flex-col gap-3 overflow-y-auto px-3 py-4">
          {ADMIN_NAV.map((group) => {
            const groupActive = group.items.some((item) =>
              isAdminRouteActive(pathname, item.href),
            );
            const isOpen = openGroups[group.id] ?? groupActive;

            return (
              <div key={group.id} className="rounded-2xl border border-zinc-200/80 bg-zinc-50/50 p-2 dark:border-zinc-800 dark:bg-zinc-900/40">
                <button
                  type="button"
                  onClick={() =>
                    setOpenGroups((prev) => ({ ...prev, [group.id]: !isOpen }))
                  }
                  className={cn(
                    "flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm font-medium transition",
                    groupActive
                      ? "text-zinc-950 dark:text-zinc-50"
                      : "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800/80",
                  )}
                >
                  <span>{group.label}</span>
                  <ChevronDown
                    className={cn("h-4 w-4 transition-transform", isOpen && "rotate-180")}
                  />
                </button>

                {isOpen ? (
                  <div className="mt-1 space-y-1 px-1 pb-1">
                    {group.items.map((item) => {
                      const active = isAdminRouteActive(pathname, item.href);
                      const Icon = item.icon;

                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={() => setMobileOpen(false)}
                          className={cn(
                            "flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition",
                            active
                              ? "bg-blue-100 font-medium text-blue-700 dark:bg-emerald-600/20 dark:text-emerald-300"
                              : "text-zinc-700 hover:bg-white dark:text-zinc-300 dark:hover:bg-zinc-800/80",
                          )}
                        >
                          <Icon className="h-4 w-4 shrink-0 opacity-80" />
                          {item.label}
                        </Link>
                      );
                    })}
                  </div>
                ) : null}
              </div>
            );
          })}
        </nav>

        <div className="mt-auto shrink-0 border-t border-zinc-200 p-2 dark:border-zinc-800">
          <button
            type="button"
            onClick={async () => {
              await logout();
              router.replace("/login");
            }}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            <LogOut className="h-4 w-4" />
            Déconnexion
          </button>
        </div>
      </aside>

      {mobileOpen ? (
        <button
          type="button"
          className="fixed inset-0 z-30 bg-black/40 lg:hidden"
          aria-label="Fermer le menu admin"
          onClick={() => setMobileOpen(false)}
        />
      ) : null}
    </>
  );
}
