const currencyFormatter = new Intl.NumberFormat("fr-MA", {
  style: "currency",
  currency: "MAD",
  maximumFractionDigits: 2,
});

const numberFormatter = new Intl.NumberFormat("fr-MA");

export function toNumber(value: unknown) {
  if (typeof value === "number") {
    return Number.isFinite(value) ? value : 0;
  }
  if (typeof value === "string") {
    const normalized = value.replace(",", ".").trim();
    const parsed = Number.parseFloat(normalized);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

export function formatCurrency(value: unknown) {
  return currencyFormatter.format(toNumber(value));
}

export function formatNumber(value: unknown) {
  return numberFormatter.format(toNumber(value));
}

export function formatDate(value: string | null | undefined) {
  if (!value) {
    return "—";
  }

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return value;
  }

  return parsed.toLocaleDateString("fr-MA", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function formatDateTime(value: string | null | undefined) {
  if (!value) {
    return "—";
  }

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return value;
  }

  return parsed.toLocaleString("fr-MA", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function getCreatedTimestamp(
  value:
    | {
        createdAt?: string | null;
        created_at?: string | null;
      }
    | null
    | undefined,
) {
  return value?.createdAt ?? value?.created_at ?? null;
}

export function getUpdatedTimestamp(
  value:
    | {
        updatedAt?: string | null;
        updated_at?: string | null;
      }
    | null
    | undefined,
) {
  return value?.updatedAt ?? value?.updated_at ?? null;
}

export function getReceivedTimestamp(
  value:
    | {
        receivedAt?: string | null;
        received_at?: string | null;
      }
    | null
    | undefined,
) {
  return value?.receivedAt ?? value?.received_at ?? null;
}

export function formatPercent(value: number, digits = 0) {
  return `${(value * 100).toFixed(digits)}%`;
}

export function startOfDayIso(date: Date) {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy.toISOString();
}

export function addDays(date: Date, days: number) {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + days);
  return copy;
}

export function pickDisplayName(name: string | null | undefined, fallback: string) {
  const trimmed = name?.trim();
  return trimmed ? trimmed : fallback;
}
