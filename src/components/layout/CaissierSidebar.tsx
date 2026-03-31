"use client";

import {
  ArrowLeftRight,
  ClipboardList,
  FolderSearch,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  PackageOpen,
  Receipt,
  RotateCcw,
  ShoppingCart,
  Truck,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useAuth } from "@/components/providers/AuthProvider";
import { cn } from "@/lib/utils";

const nav = [
  { href: "/caissier", label: "Tableau de bord", icon: LayoutDashboard },
  {
    href: "/caissier/nouvelle-commande",
    label: "Nouvelle commande",
    icon: ShoppingCart,
  },
  {
    href: "/caissier/commandes",
    label: "Toutes les commandes",
    icon: FolderSearch,
  },
  { href: "/caissier/retour-au-stock", label: "Retour au stock", icon: Package },
  {
    href: "/caissier/reception-commandes",
    label: "Réception commandes",
    icon: PackageOpen,
  },
  { href: "/caissier/retour", label: "Retour", icon: RotateCcw },
  { href: "/caissier/avoir", label: "Avoir", icon: Receipt },
  { href: "/caissier/consigne", label: "Consigne", icon: ClipboardList },
  { href: "/caissier/bon-de-livraison", label: "Bon de livraison", icon: Truck },
  { href: "/caissier/devis", label: "Devis", icon: FileText },
];

export function CaissierSidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { logout, user, profile } = useAuth();
  const [open, setOpen] = useState(false);

  const title = useMemo(
    () => profile?.display_name ?? user?.email ?? "Caissier",
    [profile, user],
  );

  return (
    <>
      <div className="flex items-center justify-between border-b border-zinc-200 bg-white px-4 py-3 lg:hidden dark:border-zinc-800 dark:bg-zinc-950">
        <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
          Pièces Auto — Caissier
        </span>
        <button
          type="button"
          className="rounded-lg p-2 text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
          aria-label="Menu"
          onClick={() => setOpen(true)}
        >
          <Menu className="h-5 w-5" />
        </button>
      </div>

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex min-h-screen w-64 flex-col border-r border-zinc-200 bg-white text-zinc-800 transition-transform lg:static lg:translate-x-0 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100",
          open ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex h-14 shrink-0 items-center justify-between border-b border-zinc-200 px-4 dark:border-zinc-800">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <ArrowLeftRight className="h-4 w-4 text-blue-600 dark:text-emerald-400" />
            Espace caissier
          </div>
          <button
            type="button"
            className="rounded-lg p-1 text-zinc-500 hover:bg-zinc-100 lg:hidden dark:text-zinc-400 dark:hover:bg-zinc-800"
            onClick={() => setOpen(false)}
            aria-label="Fermer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="shrink-0 px-3 py-3 text-xs text-zinc-500 dark:text-zinc-400">{title}</div>
        <nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto px-2 pb-4">
          {nav.map((item) => {
            const active =
              item.href === "/caissier"
                ? pathname === "/caissier"
                : pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className={cn(
                  "flex items-center gap-2 rounded-lg px-3 py-2 text-sm transition",
                  active
                    ? "bg-blue-100 font-medium text-blue-700 dark:bg-emerald-600/20 dark:text-emerald-300"
                    : "text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800/80",
                )}
              >
                <Icon className="h-4 w-4 shrink-0 opacity-80" />
                {item.label}
              </Link>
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

      {open && (
        <button
          type="button"
          className="fixed inset-0 z-30 bg-black/40 lg:hidden"
          aria-label="Fermer le menu"
          onClick={() => setOpen(false)}
        />
      )}
    </>
  );
}
