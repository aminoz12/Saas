"use client";

import { useEffect, useMemo, useState } from "react";
import { Building2, ListChecks, ShieldEllipsis, SlidersHorizontal } from "lucide-react";
import {
  AdminEmptyState,
  AdminMetricCard,
  AdminPageHeader,
  AdminSectionCard,
} from "@/components/admin/AdminPrimitives";
import { Badge } from "@/components/ui/Badge";
import { createClient } from "@/lib/supabase/client";
import { useAuth } from "@/components/providers/AuthProvider";
import { formatDateTime } from "@/lib/admin/format";
import type { AdminOrderRow, AdminProfileRow } from "@/lib/admin/types";

type OrganizationRow = {
  id: string;
  name: string;
  slug: string | null;
  subscription_status: string;
  created_at: string;
};

const CONFIG_SURFACES = [
  {
    title: "Organisation",
    columns: ["organizations.name", "organizations.slug", "organizations.subscription_status"],
  },
  {
    title: "Profils",
    columns: ["profiles.display_name", "profiles.role"],
  },
  {
    title: "Commandes",
    columns: ["orders.canal_vente", "orders.workflow_status", "orders.statut_paiement", "orders.consigne"],
  },
  {
    title: "Stock et fournisseurs",
    columns: ["stock_items.quantity_on_hand", "suppliers.code"],
  },
] as const;

export default function AdminSettingsPage() {
  const { profile } = useAuth();
  const organizationId = profile?.organization_id;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [organization, setOrganization] = useState<OrganizationRow | null>(null);
  const [orders, setOrders] = useState<AdminOrderRow[]>([]);
  const [profiles, setProfiles] = useState<AdminProfileRow[]>([]);

  useEffect(() => {
    if (!organizationId) {
      return;
    }

    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);
      const sb = createClient();
      const [organizationResult, ordersResult, profilesResult] = await Promise.all([
        sb
          .from("organizations")
          .select("id,name,slug,subscription_status,created_at")
          .eq("id", organizationId)
          .maybeSingle(),
        sb.from("orders").select("*").eq("organization_id", organizationId),
        sb
          .from("profiles")
          .select("user_id,display_name,role,organization_id,created_at,updated_at")
          .eq("organization_id", organizationId),
      ]);

      if (cancelled) {
        return;
      }

      if (organizationResult.error || ordersResult.error || profilesResult.error) {
        setError(
          organizationResult.error?.message ??
            ordersResult.error?.message ??
            profilesResult.error?.message ??
            "Erreur inconnue",
        );
        setLoading(false);
        return;
      }

      setOrganization((organizationResult.data ?? null) as OrganizationRow | null);
      setOrders((ordersResult.data ?? []) as AdminOrderRow[]);
      setProfiles((profilesResult.data ?? []) as AdminProfileRow[]);
      setLoading(false);
    }

    void load();

    return () => {
      cancelled = true;
    };
  }, [organizationId]);

  const channels = useMemo(
    () =>
      Array.from(
        new Set(orders.map((order) => order.canal_vente?.trim()).filter(Boolean) as string[]),
      ).sort(),
    [orders],
  );

  const roleBreakdown = useMemo(
    () =>
      ["ADMIN", "CAISSIER", "LIVREUR"].map((role) => ({
        role,
        count: profiles.filter((row) => row.role === role).length,
      })),
    [profiles],
  );

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Phase 3 ready"
        title="Paramètres système"
        description="Vue fidèle du schéma courant: organisation, rôles et canaux réellement exposés par `schema.sql`."
      />

      {error ? (
        <AdminEmptyState title="Impossible de charger les paramètres" description={error} />
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <AdminMetricCard
          label="Organisation"
          value={organization?.name ?? "—"}
          help="Nom issu de la table `organizations`."
          icon={Building2}
          tone="info"
        />
        <AdminMetricCard
          label="Rôles actifs"
          value={String(new Set(profiles.map((row) => row.role)).size)}
          help="Rôles visibles dans `profiles`."
          icon={ShieldEllipsis}
          tone="success"
        />
        <AdminMetricCard
          label="Canaux observés"
          value={String(channels.length)}
          help="Valeurs réellement rencontrées dans `orders.canal_vente`."
          icon={ListChecks}
          tone="warning"
        />
        <AdminMetricCard
          label="Mode config"
          value="Lecture seule"
          help="Aucune table dédiée aux paramètres globaux n’est définie dans le schéma."
          icon={SlidersHorizontal}
          tone="neutral"
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_1fr]">
        <AdminSectionCard
          title="Organisation courante"
          description="Informations réellement stockées dans `organizations`."
        >
          {loading ? (
            <AdminEmptyState title="Chargement de l’organisation" description="Les métadonnées arrivent." />
          ) : !organization ? (
            <AdminEmptyState
              title="Organisation introuvable"
              description="Aucune ligne `organizations` n’a été retrouvée pour le profil courant."
            />
          ) : (
            <div className="space-y-4">
              <div className="rounded-2xl border border-zinc-200 bg-white px-4 py-4 dark:border-zinc-800 dark:bg-zinc-900/60">
                <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  {organization.name}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Badge variant="outline">slug: {organization.slug ?? "—"}</Badge>
                  <Badge variant="info">subscription_status: {organization.subscription_status}</Badge>
                </div>
                <p className="mt-3 text-xs text-zinc-500 dark:text-zinc-400">
                  Créée le {formatDateTime(organization.created_at)}
                </p>
              </div>
            </div>
          )}
        </AdminSectionCard>

        <AdminSectionCard
          title="Rôles & canaux"
          description="Synthèse des valeurs réellement utilisées dans l’application."
        >
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              {roleBreakdown.map((row) => (
                <div
                  key={row.role}
                  className="rounded-2xl border border-zinc-200 bg-white px-4 py-4 dark:border-zinc-800 dark:bg-zinc-900/60"
                >
                  <p className="text-xs uppercase tracking-wide text-zinc-500">{row.role}</p>
                  <p className="mt-2 text-2xl font-semibold text-zinc-900 dark:text-zinc-100">
                    {row.count}
                  </p>
                </div>
              ))}
            </div>

            <div className="rounded-2xl border border-dashed border-zinc-300 px-4 py-4 dark:border-zinc-800">
              <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                Canaux de vente détectés
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {channels.length > 0 ? (
                  channels.map((channel) => (
                    <Badge key={channel} variant="info">
                      {channel}
                    </Badge>
                  ))
                ) : (
                  <span className="text-sm text-zinc-500">Aucun canal enregistré pour le moment.</span>
                )}
              </div>
            </div>
          </div>
        </AdminSectionCard>
      </div>

      <AdminSectionCard
        title="Surfaces réellement configurables"
        description="Cette page n’expose que les colonnes présentes dans `schema.sql`."
      >
        <div className="grid gap-4 xl:grid-cols-2">
          {CONFIG_SURFACES.map((surface) => (
            <div
              key={surface.title}
              className="rounded-2xl border border-zinc-200 bg-white px-4 py-4 dark:border-zinc-800 dark:bg-zinc-900/60"
            >
              <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">{surface.title}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {surface.columns.map((column) => (
                  <Badge key={column} variant="outline">
                    {column}
                  </Badge>
                ))}
              </div>
            </div>
          ))}
        </div>
      </AdminSectionCard>
    </div>
  );
}
