"use client";

import { Plus, Trash2 } from "lucide-react";
import { useFieldArray, useFormContext } from "react-hook-form";
import { Button } from "@/components/ui/Button";
import { Card, CardDescription, CardTitle } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import { Select } from "@/components/ui/Select";
import type { SupplierDto } from "@/lib/types/api";
import { defaultOrderLine, type OrderFormValues } from "@/lib/order-schema";

type Props = {
  suppliers: SupplierDto[];
};

export function ProductSection({ suppliers }: Props) {
  const { register, control, formState, watch, setValue } =
    useFormContext<OrderFormValues>();
  const { fields, append, remove } = useFieldArray({
    control,
    name: "lines",
  });
  const lines = watch("lines");

  return (
    <Card>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <CardTitle>Produits</CardTitle>
          <CardDescription>
            Lignes indépendantes, extensible (multi-pièces).
          </CardDescription>
        </div>
        <Button
          type="button"
          variant="secondary"
          className="shrink-0"
          onClick={() => append(defaultOrderLine())}
        >
          <Plus className="h-4 w-4" />
          Ligne
        </Button>
      </div>

      <div className="mt-4 space-y-6">
        {fields.map((field, index) => (
          <div
            key={field.id}
            className="rounded-lg border border-zinc-100 p-4 dark:border-zinc-800"
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
                Ligne {index + 1}
              </span>
              {fields.length > 1 && (
                <button
                  type="button"
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                  onClick={() => remove(index)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Retirer
                </button>
              )}
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <div className="sm:col-span-2">
                <Label>Nom produit</Label>
                <Input {...register(`lines.${index}.nom_produit`)} />
                {formState.errors.lines?.[index]?.nom_produit && (
                  <p className="mt-1 text-xs text-red-600">
                    {formState.errors.lines[index]?.nom_produit?.message}
                  </p>
                )}
              </div>
              <div>
                <Label>Référence</Label>
                <Input {...register(`lines.${index}.reference`)} />
              </div>
              <div>
                <Label>Fournisseur</Label>
                <Select
                  {...register(`lines.${index}.fournisseur_id`)}
                  disabled={Boolean(lines?.[index]?.depuis_magasin)}
                >
                  <option value="">—</option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <Label>Quantité</Label>
                <Input
                  type="number"
                  min={1}
                  step={1}
                  {...register(`lines.${index}.quantity`, {
                    valueAsNumber: true,
                  })}
                />
                {formState.errors.lines?.[index]?.quantity && (
                  <p className="mt-1 text-xs text-red-600">
                    {formState.errors.lines[index]?.quantity?.message}
                  </p>
                )}
              </div>
              <div className="flex items-end gap-2 pb-2">
                <label className="flex cursor-pointer items-center gap-2 text-sm text-zinc-700 dark:text-zinc-200">
                  <input
                    type="checkbox"
                    className="h-4 w-4 rounded border-zinc-300 text-emerald-600 focus:ring-emerald-500"
                    {...register(`lines.${index}.a_commander_pour_livreur`)}
                  />
                  À commander pour livreur
                </label>
              </div>
              <div className="flex items-end gap-2 pb-2">
                <label className="flex cursor-pointer items-center gap-2 text-sm text-zinc-700 dark:text-zinc-200">
                  <input
                    type="checkbox"
                    className="h-4 w-4 rounded border-zinc-300 text-blue-600 focus:ring-blue-500"
                    {...register(`lines.${index}.depuis_magasin`, {
                      onChange: (e) => {
                        if ((e.target as HTMLInputElement).checked) {
                          setValue(`lines.${index}.fournisseur_id`, "");
                        }
                      },
                    })}
                  />
                  Depuis magasin (à retourner au stock)
                </label>
              </div>
              <div>
                <Label>Prix achat unitaire</Label>
                <Input
                  type="number"
                  min={0.01}
                  step={0.01}
                  {...register(`lines.${index}.prix_achat_unitaire`, {
                    valueAsNumber: true,
                  })}
                />
                {formState.errors.lines?.[index]?.prix_achat_unitaire && (
                  <p className="mt-1 text-xs text-red-600">
                    {
                      formState.errors.lines[index]?.prix_achat_unitaire
                        ?.message
                    }
                  </p>
                )}
              </div>
              <div>
                <Label>Prix vente unitaire</Label>
                <Input
                  type="number"
                  min={0.01}
                  step={0.01}
                  {...register(`lines.${index}.prix_vente_unitaire`, {
                    valueAsNumber: true,
                  })}
                />
                {formState.errors.lines?.[index]?.prix_vente_unitaire && (
                  <p className="mt-1 text-xs text-red-600">
                    {
                      formState.errors.lines[index]?.prix_vente_unitaire
                        ?.message
                    }
                  </p>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
      {formState.errors.lines &&
        typeof formState.errors.lines.message === "string" && (
          <p className="mt-2 text-xs text-red-600">
            {formState.errors.lines.message}
          </p>
        )}
    </Card>
  );
}
