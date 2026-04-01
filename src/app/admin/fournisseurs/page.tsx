"use client";

import { useEffect, useMemo, useState } from "react";
import { Clock3, Factory, PackageSearch, Truck } from "lucide-react";
import {
  AdminEmptyState,
  AdminMetricCard,
  AdminPageHeader,
  AdminSectionCard,
  DataTable,
} from "@/components/admin/AdminPrimitives";
import { Badge } from "@/components/ui/Badge";
import { createClient } from "@/lib/supabase/client";
import { useAuth } from "@/components/providers/AuthProvider";
import {
  formatDateTime,
  getCreatedTimestamp,
  getReceivedTimestamp,
} from "@/lib/admin/format";
import type { AdminOrderLineRow, AdminSupplierRow } from "@/lib/admin/types";

type SupplierReceptionRow = {
  id: string;
  reference: string;
  received: boolean;
  receivedAt?: string | null;
  received_at: string | null;
};

export default function AdminSuppliersPage() {
  const { profile } = useAuth();
  const organizationId = profile?.organization_id;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [suppliers, setSuppliers] = useState<AdminSupplierRow[]>([]);
  const [lines, setLines] = useState<AdminOrderLineRow[]>([]);
  const [receptions, setReceptions] = useState<SupplierReceptionRow[]>([]);

  useEffect(() => {
    if (!organizationId) {
      return;
    }

    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);
      const sb = createClient();
      const [suppliersResult, linesResult, receptionsResult] = await Promise.all([
        sb.from("suppliers").select("*").eq("organization_id", organizationId),
        sb
          .from("order_lines")
          .select("*")
          .eq("organization_id", organizationId),
        sb
          .from("supplier_receptions")
          .select("*")
          .eq("organization_id", organizationId),
      ]);

      if (cancelled) {
        return;
      }

      if (suppliersResult.error || linesResult.error || receptionsResult.error) {
        setError(
          suppliersResult.error?.message ??
            linesResult.error?.message ??
            receptionsResult.error?.message ??
            "Erreur inconnue",
        );
        setLoading(false);
        return;
      }

      setSuppliers((suppliersResult.data ?? []) as AdminSupplierRow[]);
      setLines((linesResult.data ?? []) as AdminOrderLineRow[]);
      setReceptions((receptionsResult.data ?? []) as SupplierReceptionRow[]);
      setLoading(false);
    }

    void load();

    return () => {
      cancelled = true;
    };
  }, [organizationId]);

  const supplierStats = useMemo(
    () =>
      suppliers.map((supplier) => {
        const relatedLines = lines.filter((line) => line.supplier_id === supplier.id);
        return {
          supplier,
          productCount: new Set(relatedLines.map((line) => line.reference)).size,
          orderLineCount: relatedLines.length,
        };
      }),
    [lines, suppliers],
  );

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Phase 2 ready"
        title="Fournisseurs"
        description="Répertoire fournisseurs, volume de produits liés et suivi synthétique des réceptions."
      />

      {error ? (
        <AdminEmptyState title="Impossible de charger les fournisseurs" description={error} />
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <AdminMetricCard
          label="Fournisseurs"
          value={String(suppliers.length)}
          help="Référencés dans la table `suppliers`."
          icon={Factory}
          tone="info"
        />
        <AdminMetricCard
          label="Produits reliés"
          value={String(new Set(lines.map((line) => line.reference)).size)}
          help="Références déjà vues sur des lignes de commande."
          icon={PackageSearch}
          tone="success"
        />
        <AdminMetricCard
          label="Réceptions reçues"
          value={String(receptions.filter((row) => row.received).length)}
          help="Historique `supplier_receptions` au statut reçu."
          icon={Truck}
          tone="warning"
        />
        <AdminMetricCard
          label="Réceptions ouvertes"
          value={String(receptions.filter((row) => !row.received).length)}
          help="Références encore en attente côté fournisseur."
          icon={Clock3}
          tone="neutral"
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.1fr_0.9fr]">
        <AdminSectionCard
          title="Annuaire fournisseurs"
          description="Vue centralisée des fournisseurs réellement décrits dans `suppliers`."
        >
          {loading ? (
            <AdminEmptyState
              title="Chargement des fournisseurs"
              description="L’annuaire se prépare."
            />
          ) : supplierStats.length === 0 ? (
            <AdminEmptyState
              title="Aucun fournisseur"
              description="Créez vos fournisseurs pour piloter les approvisionnements."
            />
          ) : (
            <DataTable headers={["Fournisseur", "Code", "Produits liés", "Lignes", "Créé le"]}>
              {supplierStats.map(({ supplier, productCount, orderLineCount }) => (
                <tr key={supplier.id} className="border-b border-zinc-100 dark:border-zinc-900">
                  <td className="py-3 pr-4">
                    <p className="font-medium text-zinc-900 dark:text-zinc-100">{supplier.name}</p>
                    <p className="text-xs text-zinc-500">{supplier.code ?? supplier.id.slice(0, 8)}</p>
                  </td>
                  <td className="py-3 pr-4">{supplier.code ?? "—"}</td>
                  <td className="py-3 pr-4">{productCount}</td>
                  <td className="py-3 pr-4">{orderLineCount}</td>
                  <td className="py-3 text-zinc-500">{formatDateTime(getCreatedTimestamp(supplier))}</td>
                </tr>
              ))}
            </DataTable>
          )}
        </AdminSectionCard>

        <AdminSectionCard
          title="Réceptions fournisseurs"
          description="Dernières références suivies par le module réception."
        >
          {receptions.length === 0 ? (
            <AdminEmptyState
              title="Aucune réception suivie"
              description="Les bons de commande réceptionnés remonteront ici."
            />
          ) : (
            <div className="space-y-3">
              {receptions
                .slice()
                .sort((left, right) => {
                  const leftDate = new Date(getReceivedTimestamp(left) ?? 0).getTime();
                  const rightDate = new Date(getReceivedTimestamp(right) ?? 0).getTime();
                  return rightDate - leftDate;
                })
                .slice(0, 10)
                .map((row) => (
                  <div
                    key={row.id}
                    className="rounded-2xl border border-zinc-200 bg-white px-4 py-4 dark:border-zinc-800 dark:bg-zinc-900/60"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <p className="font-mono text-sm text-zinc-900 dark:text-zinc-100">{row.reference}</p>
                      <Badge variant={row.received ? "success" : "warning"}>
                        {row.received ? "Reçu" : "En attente"}
                      </Badge>
                    </div>
                    <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">
                      {getReceivedTimestamp(row)
                        ? `Réception validée le ${formatDateTime(getReceivedTimestamp(row))}`
                        : "Pas encore reçu"}
                    </p>
                  </div>
                ))}
            </div>
          )}
        </AdminSectionCard>
      </div>
    </div>
  );
}
