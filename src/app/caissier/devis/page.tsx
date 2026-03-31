"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { OrderForm } from "@/components/orders/OrderForm";

function DevisInner() {
  const sp = useSearchParams();
  const created = sp.get("created");

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h2 className="text-xl font-semibold tracking-tight">Devis</h2>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Même structure que la commande — enregistrement via{" "}
          <code className="rounded bg-zinc-100 px-1 dark:bg-zinc-900">
            POST /quotes
          </code>
          , conversion ultérieure possible.
        </p>
      </div>
      {created && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-100">
          Devis enregistré :{" "}
          <span className="font-mono font-semibold">{created}</span>
        </div>
      )}
      <OrderForm mode="quote" />
    </div>
  );
}

export default function DevisPage() {
  return (
    <Suspense
      fallback={
        <div className="p-6 text-sm text-zinc-500">Chargement du formulaire…</div>
      }
    >
      <DevisInner />
    </Suspense>
  );
}
