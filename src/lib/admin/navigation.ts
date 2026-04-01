import type { LucideIcon } from "lucide-react";
import {
  BarChart3,
  Boxes,
  CreditCard,
  LayoutDashboard,
  PackageSearch,
  Settings2,
  ShoppingCart,
  Truck,
  UserRoundSearch,
  Users,
} from "lucide-react";

export type AdminNavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
};

export type AdminNavGroup = {
  id: string;
  label: string;
  items: AdminNavItem[];
};

export const ADMIN_NAV: AdminNavGroup[] = [
  {
    id: "pilotage",
    label: "Pilotage",
    items: [
      { href: "/admin", label: "Dashboard Admin", icon: LayoutDashboard },
      { href: "/admin/orders", label: "Toutes les commandes", icon: ShoppingCart },
      { href: "/admin/finances", label: "Finances & paiements", icon: CreditCard },
      { href: "/admin/reports", label: "Rapports & statistiques", icon: BarChart3 },
    ],
  },
  {
    id: "operations",
    label: "Opérations",
    items: [
      { href: "/admin/users", label: "Gestion utilisateurs", icon: Users },
      { href: "/admin/products", label: "Stock & produits", icon: Boxes },
      { href: "/admin/fournisseurs", label: "Fournisseurs", icon: PackageSearch },
      { href: "/admin/deliveries", label: "Livraisons", icon: Truck },
    ],
  },
  {
    id: "relation-client",
    label: "Relation client",
    items: [{ href: "/admin/clients", label: "Clients (CRM)", icon: UserRoundSearch }],
  },
  {
    id: "systeme",
    label: "Système",
    items: [{ href: "/admin/settings", label: "Paramètres système", icon: Settings2 }],
  },
];

const ROUTE_LABELS = new Map(
  ADMIN_NAV.flatMap((group) => group.items.map((item) => [item.href, item.label] as const)),
);

export function isAdminRouteActive(pathname: string, href: string) {
  if (href === "/admin") {
    return pathname === "/admin";
  }
  return pathname.startsWith(href);
}

export function getAdminPageLabel(pathname: string) {
  if (ROUTE_LABELS.has(pathname)) {
    return ROUTE_LABELS.get(pathname) ?? "Admin";
  }

  const match = ADMIN_NAV.flatMap((group) => group.items).find((item) =>
    isAdminRouteActive(pathname, item.href),
  );

  return match?.label ?? "Admin";
}

export function getAdminBreadcrumbs(pathname: string) {
  if (pathname === "/admin") {
    return [
      { label: "Admin", href: "/admin" },
      { label: "Dashboard Admin" },
    ];
  }

  const current = ADMIN_NAV.flatMap((group) => group.items).find((item) =>
    isAdminRouteActive(pathname, item.href),
  );

  if (!current) {
    return [{ label: "Admin", href: "/admin" }];
  }

  return [
    { label: "Admin", href: "/admin" },
    { label: current.label },
  ];
}
