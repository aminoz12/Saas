"use client";

import { useFormContext } from "react-hook-form";
import { Card, CardDescription, CardTitle } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import type { OrderFormValues } from "@/lib/order-schema";

export function ConsigneBlSection() {
  const { register } = useFormContext<OrderFormValues>();

  return (
    <Card>
      <CardTitle>Consigne & bon de livraison</CardTitle>
      <CardDescription>
        Le statut global de workflow est géré automatiquement (PENDING →
        TO_COLLECT si livraison).
      </CardDescription>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Label htmlFor="consigne">Consigne</Label>
          <textarea
            id="consigne"
            rows={3}
            className="min-h-[88px] w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 shadow-sm placeholder:text-zinc-400 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
            {...register("consigne")}
          />
        </div>
        <div className="flex items-end gap-2 pb-2">
          <label className="flex cursor-pointer items-center gap-2 text-sm text-zinc-700 dark:text-zinc-200">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-zinc-300 text-emerald-600 focus:ring-emerald-500"
              {...register("bl")}
            />
            BL (bon de livraison)
          </label>
        </div>
        <div>
          <Label htmlFor="date_bl">Date BL</Label>
          <Input id="date_bl" type="date" {...register("date_bl")} />
        </div>
      </div>
    </Card>
  );
}
