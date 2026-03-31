"use client";

import { useFormContext } from "react-hook-form";
import { Card, CardDescription, CardTitle } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import { Select } from "@/components/ui/Select";
import { STATUT_LIVREUR } from "@/lib/constants/enums";
import type { OrderFormValues } from "@/lib/order-schema";

export function DeliverySection() {
  const { register, watch } = useFormContext<OrderFormValues>();
  const send = watch("envoyer_au_livreur");

  return (
    <Card>
      <CardTitle>Livraison / livreur</CardTitle>
      <CardDescription>
        Si activé, une tâche livreur est créée côté serveur (statut global
        TO_COLLECT).
      </CardDescription>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div className="flex items-end gap-2 pb-2 sm:col-span-2">
          <label className="flex cursor-pointer items-center gap-2 text-sm text-zinc-700 dark:text-zinc-200">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-zinc-300 text-emerald-600 focus:ring-emerald-500"
              {...register("envoyer_au_livreur")}
            />
            Envoyer au livreur
          </label>
        </div>
        <div>
          <Label htmlFor="date_envoi">Date envoi</Label>
          <Input
            id="date_envoi"
            type="datetime-local"
            disabled={!send}
            {...register("date_envoi")}
          />
        </div>
        <div>
          <Label htmlFor="statut_livreur">Statut livreur</Label>
          <Select id="statut_livreur" {...register("statut_livreur")}>
            {STATUT_LIVREUR.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </Select>
        </div>
      </div>
    </Card>
  );
}
