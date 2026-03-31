"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useFormContext } from "react-hook-form";
import { useAuth } from "@/components/providers/AuthProvider";
import { Card, CardDescription, CardTitle } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import { createClient } from "@/lib/supabase/client";
import type { OrderFormValues } from "@/lib/order-schema";

type ClientRow = {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  immatriculation: string | null;
  vehicle_model: string | null;
};

export function ClientSection() {
  const { register, setValue, watch, formState } =
    useFormContext<OrderFormValues>();
  const { profile } = useAuth();
  const supabase = useMemo(() => createClient(), []);
  const [q, setQ] = useState("");
  const [results, setResults] = useState<ClientRow[]>([]);
  const [loading, setLoading] = useState(false);
  const clientId = watch("client_id");

  const search = useCallback(async () => {
    if (!profile?.organization_id || !q.trim()) {
      setResults([]);
      return;
    }
    setLoading(true);
    const org = profile.organization_id;
    const pat = `%${q.trim()}%`;
    const sel =
      "id,name,phone,email,immatriculation,vehicle_model" as const;
    try {
      const [a, b, c, d] = await Promise.all([
        supabase.from("clients").select(sel).eq("organization_id", org).ilike("name", pat).limit(12),
        supabase.from("clients").select(sel).eq("organization_id", org).ilike("phone", pat).limit(12),
        supabase.from("clients").select(sel).eq("organization_id", org).ilike("email", pat).limit(12),
        supabase.from("clients").select(sel).eq("organization_id", org).ilike("immatriculation", pat).limit(12),
      ]);
      const byId = new Map<string, ClientRow>();
      for (const row of [
        ...(a.data ?? []),
        ...(b.data ?? []),
        ...(c.data ?? []),
        ...(d.data ?? []),
      ] as ClientRow[]) {
        byId.set(row.id, row);
      }
      setResults([...byId.values()].slice(0, 20));
    } finally {
      setLoading(false);
    }
  }, [q, profile?.organization_id, supabase]);

  useEffect(() => {
    const t = setTimeout(search, 280);
    return () => clearTimeout(t);
  }, [search]);

  const selectClient = useMemo(
    () => (c: ClientRow) => {
      setValue("client_id", c.id, { shouldValidate: true });
      setValue("client_phone", c.phone ?? "", { shouldValidate: true });
      setValue("client_email", c.email ?? "", { shouldValidate: true });
      setValue("immatriculation", c.immatriculation ?? "");
      setValue("vehicle_model", c.vehicle_model ?? "");
      setResults([]);
      setQ(c.name);
    },
    [setValue],
  );

  return (
    <Card>
      <CardTitle>Client</CardTitle>
      <CardDescription>
        Recherche et auto-remplissage si le client existe.
      </CardDescription>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Label htmlFor="client_search">Recherche client</Label>
          <Input
            id="client_search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Nom, téléphone, email, immatriculation…"
            autoComplete="off"
          />
          {loading && (
            <p className="mt-1 text-xs text-zinc-500">Recherche…</p>
          )}
          {results.length > 0 && (
            <ul className="mt-2 max-h-44 overflow-auto rounded-lg border border-zinc-200 bg-white text-sm dark:border-zinc-800 dark:bg-zinc-950">
              {results.map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    className="flex w-full flex-col items-start gap-0.5 px-3 py-2 text-left hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                    onClick={() => selectClient(c)}
                  >
                    <span className="font-medium text-zinc-900 dark:text-zinc-50">
                      {c.name}
                    </span>
                    <span className="text-xs text-zinc-500">
                      {[c.phone, c.email].filter(Boolean).join(" · ")}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {clientId ? (
            <p className="mt-2 text-xs text-emerald-700 dark:text-emerald-400">
                    Client lié : {clientId.slice(0, 8)}…
            </p>
          ) : null}
        </div>
        <div>
          <Label htmlFor="client_phone">Téléphone *</Label>
          <Input id="client_phone" {...register("client_phone")} />
          {formState.errors.client_phone && (
            <p className="mt-1 text-xs text-red-600">
              {formState.errors.client_phone.message}
            </p>
          )}
        </div>
        <div>
          <Label htmlFor="client_email">Email</Label>
          <Input id="client_email" type="email" {...register("client_email")} />
          {formState.errors.client_email && (
            <p className="mt-1 text-xs text-red-600">
              {formState.errors.client_email.message as string}
            </p>
          )}
        </div>
        <div>
          <Label htmlFor="immatriculation">Immatriculation</Label>
          <Input id="immatriculation" {...register("immatriculation")} />
        </div>
        <div>
          <Label htmlFor="vehicle_model">Modèle véhicule</Label>
          <Input id="vehicle_model" {...register("vehicle_model")} />
        </div>
      </div>
    </Card>
  );
}
