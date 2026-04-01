"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { usePathname } from "next/navigation";
import { getAdminBreadcrumbs } from "@/lib/admin/navigation";

export function AdminBreadcrumb() {
  const pathname = usePathname();
  const crumbs = getAdminBreadcrumbs(pathname);

  return (
    <nav
      aria-label="Fil d'ariane"
      className="flex flex-wrap items-center gap-2 text-sm text-zinc-500 dark:text-zinc-400"
    >
      {crumbs.map((crumb, index) => (
        <span key={`${crumb.label}-${index}`} className="inline-flex items-center gap-2">
          {index > 0 ? <ChevronRight className="h-4 w-4" /> : null}
          {crumb.href ? (
            <Link
              href={crumb.href}
              className="transition hover:text-zinc-900 dark:hover:text-zinc-100"
            >
              {crumb.label}
            </Link>
          ) : (
            <span className="font-medium text-zinc-900 dark:text-zinc-100">{crumb.label}</span>
          )}
        </span>
      ))}
    </nav>
  );
}
