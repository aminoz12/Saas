"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { FormProvider, useForm, type Resolver } from "react-hook-form";
import { useAuth } from "@/components/providers/AuthProvider";
import { Button } from "@/components/ui/Button";
import { createOrderWithLines, createQuoteRow } from "@/lib/data/orders";
import { createClient } from "@/lib/supabase/client";
import type { SupplierDto } from "@/lib/types/api";
import {
  defaultOrderValues,
  orderFormSchema,
  toCreateOrderPayload,
  type OrderFormValues,
} from "@/lib/order-schema";
import { ConsigneBlSection } from "./sections/ConsigneBlSection";
import { ClientSection } from "./sections/ClientSection";
import { DeliverySection } from "./sections/DeliverySection";
import { OrderDetailsSection } from "./sections/OrderDetailsSection";
import { PaymentSection } from "./sections/PaymentSection";
import { ProductSection } from "./sections/ProductSection";

type Props = {
  mode?: "order" | "quote";
};

export function OrderForm({ mode = "order" }: Props) {
  const { user, profile } = useAuth();
  const router = useRouter();
  const [suppliers, setSuppliers] = useState<SupplierDto[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const sbrowser = useMemo(() => createClient(), []);

  const form = useForm<OrderFormValues>({
    resolver: zodResolver(orderFormSchema) as Resolver<OrderFormValues>,
    defaultValues: defaultOrderValues(),
    mode: "onTouched",
  });

  const loadSuppliers = useCallback(async () => {
    if (!profile?.organization_id) {
      return;
    }
    const { data } = await sbrowser
      .from("suppliers")
      .select("id,name,code")
      .eq("organization_id", profile.organization_id)
      .order("name");
    setSuppliers((data ?? []) as SupplierDto[]);
  }, [profile?.organization_id, sbrowser]);

  useEffect(() => {
    void loadSuppliers();
  }, [loadSuppliers]);

  const onSubmit = form.handleSubmit(async (values) => {
    if (!user?.id || !profile?.organization_id) {
      return;
    }
    setSaving(true);
    setError(null);
    const payload = toCreateOrderPayload(values);
    try {
      if (mode === "quote") {
        const q = await createQuoteRow(
          sbrowser,
          user.id,
          profile.organization_id,
          payload,
        );
        router.push(`/caissier/devis?created=${encodeURIComponent(q.ref)}`);
        return;
      }
      const order = await createOrderWithLines(
        sbrowser,
        user.id,
        profile.organization_id,
        payload,
      );
      router.push(
        `/caissier/nouvelle-commande?created=${encodeURIComponent(order.ref_demande)}`,
      );
    } catch (e: unknown) {
      const raw =
        e && typeof e === "object" && e !== null && "message" in e
          ? String((e as { message: string }).message)
          : "Erreur à l'enregistrement";
      if (raw.includes("orders_vendeur_id_fkey")) {
        setError(
          "Le vendeur connecté n'existe pas dans la contrainte SQL de orders. Réexécutez supabase/schema.sql (bloc de correction orders_vendeur_id_fkey), reconnectez-vous puis réessayez.",
        );
      } else {
        setError(raw);
      }
    } finally {
      setSaving(false);
    }
  });

  return (
    <FormProvider {...form}>
      <form onSubmit={onSubmit} className="space-y-6">
        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/50 dark:text-red-200">
            {error}
          </div>
        )}
        <OrderDetailsSection />
        <ClientSection />
        <ProductSection suppliers={suppliers} />
        <PaymentSection />
        <DeliverySection />
        <ConsigneBlSection />
        <div className="flex flex-wrap gap-3">
          <Button type="submit" disabled={saving}>
            {saving
              ? "Enregistrement…"
              : mode === "quote"
                ? "Enregistrer le devis"
                : "Créer la commande"}
          </Button>
          <Button
            type="button"
            variant="secondary"
            onClick={() => form.reset(defaultOrderValues())}
            disabled={saving}
          >
            Réinitialiser
          </Button>
        </div>
      </form>
    </FormProvider>
  );
}
