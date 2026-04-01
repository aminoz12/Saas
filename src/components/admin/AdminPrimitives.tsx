import type { LucideIcon } from "lucide-react";
import { ArrowRight, TrendingDown, TrendingUp } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/Badge";
import { Card, CardDescription, CardTitle } from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { cn } from "@/lib/utils";

export function AdminPageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
      <div className="space-y-2">
        {eyebrow ? (
          <p className="text-xs font-semibold uppercase tracking-[0.24em] text-blue-600 dark:text-emerald-300">
            {eyebrow}
          </p>
        ) : null}
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
            {title}
          </h1>
          <p className="mt-2 max-w-3xl text-sm text-zinc-500 dark:text-zinc-400">
            {description}
          </p>
        </div>
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function AdminMetricCard({
  label,
  value,
  help,
  icon: Icon,
  trend,
  tone = "neutral",
}: {
  label: string;
  value: string;
  help: string;
  icon: LucideIcon;
  trend?: { value: string; direction: "up" | "down" | "flat" };
  tone?: "neutral" | "info" | "success" | "warning" | "danger";
}) {
  return (
    <Card
      className={cn(
        "relative overflow-hidden",
        tone === "info" && "border-blue-200/80 dark:border-blue-900/40",
        tone === "success" && "border-emerald-200/80 dark:border-emerald-900/40",
        tone === "warning" && "border-amber-200/80 dark:border-amber-900/40",
        tone === "danger" && "border-red-200/80 dark:border-red-900/40",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-zinc-600 dark:text-zinc-300">{label}</p>
          <p className="mt-3 text-2xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
            {value}
          </p>
        </div>
        <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-2.5 dark:border-zinc-800 dark:bg-zinc-900">
          <Icon className="h-5 w-5 text-zinc-700 dark:text-zinc-200" />
        </div>
      </div>
      <div className="mt-4 flex items-center justify-between gap-3">
        <p className="text-xs text-zinc-500 dark:text-zinc-400">{help}</p>
        {trend ? (
          <Badge
            variant={
              trend.direction === "up"
                ? "success"
                : trend.direction === "down"
                  ? "danger"
                  : "neutral"
            }
            className="gap-1"
          >
            {trend.direction === "up" ? (
              <TrendingUp className="h-3.5 w-3.5" />
            ) : trend.direction === "down" ? (
              <TrendingDown className="h-3.5 w-3.5" />
            ) : null}
            {trend.value}
          </Badge>
        ) : null}
      </div>
    </Card>
  );
}

export function AdminSectionCard({
  title,
  description,
  actions,
  children,
  className,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Card className={className}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <CardTitle>{title}</CardTitle>
          {description ? <CardDescription>{description}</CardDescription> : null}
        </div>
        {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
      </div>
      <div className="mt-5">{children}</div>
    </Card>
  );
}

export function AdminEmptyState({
  title,
  description,
  href,
  actionLabel,
}: {
  title: string;
  description: string;
  href?: string;
  actionLabel?: string;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-zinc-300 bg-zinc-50/80 px-5 py-8 text-center dark:border-zinc-800 dark:bg-zinc-950/40">
      <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">{title}</p>
      <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">{description}</p>
      {href && actionLabel ? (
        <Link
          href={href}
          className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-blue-600 hover:text-blue-700 dark:text-emerald-300 dark:hover:text-emerald-200"
        >
          {actionLabel}
          <ArrowRight className="h-4 w-4" />
        </Link>
      ) : null}
    </div>
  );
}

export function ProgressBar({
  value,
  max,
  tone = "info",
}: {
  value: number;
  max: number;
  tone?: "info" | "success" | "warning" | "danger";
}) {
  const ratio = max <= 0 ? 0 : Math.max(0, Math.min(100, (value / max) * 100));

  return (
    <div className="h-2 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
      <div
        className={cn(
          "h-full rounded-full transition-[width]",
          tone === "info" && "bg-blue-500 dark:bg-emerald-400",
          tone === "success" && "bg-emerald-500 dark:bg-emerald-400",
          tone === "warning" && "bg-amber-500",
          tone === "danger" && "bg-red-500",
        )}
        style={{ width: `${ratio}%` }}
      />
    </div>
  );
}

export function AdminLoadingGrid() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {Array.from({ length: 4 }).map((_, index) => (
        <Card key={index} className="space-y-4">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-8 w-24" />
          <Skeleton className="h-3 w-full" />
        </Card>
      ))}
    </div>
  );
}

export function statusVariant(value: string | null | undefined) {
  const normalized = (value ?? "").toUpperCase();

  if (
    normalized.includes("PAYÉ") ||
    normalized.includes("DELIVERED") ||
    normalized.includes("LIVRÉ") ||
    normalized.includes("ACTIVE") ||
    normalized.includes("ADMIN")
  ) {
    return "success" as const;
  }

  if (
    normalized.includes("PARTIEL") ||
    normalized.includes("PENDING") ||
    normalized.includes("TO_COLLECT") ||
    normalized.includes("EN_ATTENTE") ||
    normalized.includes("EN_COURS")
  ) {
    return "warning" as const;
  }

  if (
    normalized.includes("CANCEL") ||
    normalized.includes("BLOQU") ||
    normalized.includes("NON_PAY") ||
    normalized.includes("INACTIVE")
  ) {
    return "danger" as const;
  }

  if (normalized.includes("TRANSIT") || normalized.includes("LIVR")) {
    return "info" as const;
  }

  return "neutral" as const;
}

export function StatusBadge({
  value,
  className,
}: {
  value: string | null | undefined;
  className?: string;
}) {
  return (
    <Badge variant={statusVariant(value)} className={className}>
      {value ?? "—"}
    </Badge>
  );
}

export function DataTable({
  headers,
  children,
}: {
  headers: string[];
  children: React.ReactNode;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] text-left text-sm">
        <thead>
          <tr className="border-b border-zinc-200 text-xs uppercase tracking-wide text-zinc-500 dark:border-zinc-800">
            {headers.map((header) => (
              <th key={header} className="px-0 py-3 pr-4 font-medium">
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}
