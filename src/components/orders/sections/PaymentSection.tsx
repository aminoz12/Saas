"use client";

import { useMemo } from "react";
import { useFormContext, useWatch } from "react-hook-form";
import { Card, CardDescription, CardTitle } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import { Select } from "@/components/ui/Select";
import { STATUT_PAIEMENT } from "@/lib/constants/enums";
import type { OrderFormValues } from "@/lib/order-schema";

export function PaymentSection() {
  const { register, control, formState } = useFormContext<OrderFormValues>();
  const lines = useWatch({ control, name: "lines" });
  const montantPaye = useWatch({ control, name: "montant_paye" }) ?? 0;
  const avance = useWatch({ control, name: "avance_payee" }) ?? 0;

  const { total, remaining } = useMemo(() => {
    const t = (lines ?? []).reduce(
      (sum, l) =>
        sum + (l?.quantity ?? 0) * (l?.prix_vente_unitaire ?? 0),
      0,
    );
    const r = Math.max(0, t - Number(montantPaye) - Number(avance));
    return {
      total: Math.round(t * 100) / 100,
      remaining: Math.round(r * 100) / 100,
    };
  }, [lines, montantPaye, avance]);

  return (
    <Card>
      <CardTitle>Paiement & tarification</CardTitle>
      <CardDescription>
        Totaux recalculés en direct (le serveur valide également).
      </CardDescription>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div className="flex items-end gap-2 pb-2 sm:col-span-2">
          <label className="flex cursor-pointer items-center gap-2 text-sm text-zinc-700 dark:text-zinc-200">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-zinc-300 text-emerald-600 focus:ring-emerald-500"
              {...register("devis")}
            />
            Devis (commande indicative)
          </label>
        </div>
        <div>
          <Label htmlFor="statut_paiement">Statut paiement</Label>
          <Select id="statut_paiement" {...register("statut_paiement")}>
            {STATUT_PAIEMENT.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </Select>
        </div>
        <div>
          <Label>Montant total (auto)</Label>
          <Input
            readOnly
            value={total.toFixed(2)}
            className="bg-zinc-50 font-mono dark:bg-zinc-900"
          />
        </div>
        <div>
          <Label htmlFor="montant_paye">Montant payé</Label>
          <Input
            id="montant_paye"
            type="number"
            min={0}
            step={0.01}
            {...register("montant_paye", { valueAsNumber: true })}
          />
        </div>
        <div>
          <Label htmlFor="avance_payee">Avance payée</Label>
          <Input
            id="avance_payee"
            type="number"
            min={0}
            step={0.01}
            {...register("avance_payee", { valueAsNumber: true })}
          />
        </div>
        <div>
          <Label>Solde restant (auto)</Label>
          <Input
            readOnly
            value={remaining.toFixed(2)}
            className="bg-zinc-50 font-mono dark:bg-zinc-900"
          />
        </div>
      </div>
      {formState.errors.statut_paiement && (
        <p className="mt-2 text-xs text-red-600">
          {formState.errors.statut_paiement.message as string}
        </p>
      )}
    </Card>
  );
}
