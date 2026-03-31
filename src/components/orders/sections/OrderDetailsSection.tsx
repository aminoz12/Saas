"use client";

import { useFormContext } from "react-hook-form";
import { useAuth } from "@/components/providers/AuthProvider";
import { Card, CardDescription, CardTitle } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import { Select } from "@/components/ui/Select";
import { CANAL_VENTE } from "@/lib/constants/enums";
import type { OrderFormValues } from "@/lib/order-schema";

export function OrderDetailsSection() {
  const { register, formState } = useFormContext<OrderFormValues>();
  const { user, profile } = useAuth();
  const label =
    profile?.display_name ?? user?.email ?? "—";

  return (
    <Card>
      <CardTitle>Détails commande</CardTitle>
      <CardDescription>
        Référence générée automatiquement à l&apos;enregistrement.
      </CardDescription>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="date_commande">Date commande</Label>
          <Input id="date_commande" type="date" {...register("date_commande")} />
          {formState.errors.date_commande && (
            <p className="mt-1 text-xs text-red-600">
              {formState.errors.date_commande.message}
            </p>
          )}
        </div>
        <div>
          <Label htmlFor="ref_demande">Réf. demande</Label>
          <Input
            id="ref_demande"
            readOnly
            placeholder="Auto"
            className="bg-zinc-50 dark:bg-zinc-900"
            {...register("ref_demande")}
          />
        </div>
        <div>
          <Label>Vendeur</Label>
          <Input
            readOnly
            value={label}
            className="bg-zinc-50 dark:bg-zinc-900"
          />
        </div>
        <div>
          <Label htmlFor="canal_vente">Canal de vente</Label>
          <Select id="canal_vente" {...register("canal_vente")}>
            {CANAL_VENTE.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
        </div>
      </div>
    </Card>
  );
}
