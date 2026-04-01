"use client";

import { useEffect, useMemo, useState } from "react";
import { BarChart3, FileSpreadsheet, PackageCheck, UsersRound } from "lucide-react";
import {
  AdminEmptyState,
  AdminMetricCard,
  AdminPageHeader,
  AdminSectionCard,
} from "@/components/admin/AdminPrimitives";
import { Button } from "@/components/ui/Button";
import { createClient } from "@/lib/supabase/client";
import { useAuth } from "@/components/providers/AuthProvider";
import { downloadCsv } from "@/lib/admin/export";
import { formatCurrency, getCreatedTimestamp, toNumber } from "@/lib/admin/format";
import type {
  AdminClientRow,
  AdminOrderLineRow,
  AdminOrderRow,
  AdminProfileRow,
  AdminStockItemRow,
} from "@/lib/admin/types";

export default function AdminReportsPage() {
  const { profile } = useAuth();
  const organizationId = profile?.organization_id;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [orders, setOrders] = useState<AdminOrderRow[]>([]);
  const [lines, setLines] = useState<AdminOrderLineRow[]>([]);
  const [clients, setClients] = useState<AdminClientRow[]>([]);
  const [profiles, setProfiles] = useState<AdminProfileRow[]>([]);
  const [stockItems, setStockItems] = useState<AdminStockItemRow[]>([]);

  useEffect(() => {
    if (!organizationId) {
      return;
    }

    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);
      const sb = createClient();
      const [ordersResult, linesResult, clientsResult, profilesResult, stockResult] = await Promise.all([
        sb.from("orders").select("*").eq("organization_id", organizationId),
        sb
          .from("order_lines")
          .select("*")
          .eq("organization_id", organizationId),
        sb.from("clients").select("*").eq("organization_id", organizationId),
        sb
          .from("profiles")
          .select("*")
          .eq("organization_id", organizationId),
        sb
          .from("stock_items")
          .select("*")
          .eq("organization_id", organizationId),
      ]);

      if (cancelled) {
        return;
      }

      if (
        ordersResult.error ||
        linesResult.error ||
        clientsResult.error ||
        profilesResult.error ||
        stockResult.error
      ) {
        setError(
          ordersResult.error?.message ??
            linesResult.error?.message ??
            clientsResult.error?.message ??
            profilesResult.error?.message ??
            stockResult.error?.message ??
            "Erreur inconnue",
        );
        setLoading(false);
        return;
      }

      setOrders((ordersResult.data ?? []) as AdminOrderRow[]);
      setLines((linesResult.data ?? []) as AdminOrderLineRow[]);
      setClients((clientsResult.data ?? []) as AdminClientRow[]);
      setProfiles((profilesResult.data ?? []) as AdminProfileRow[]);
      setStockItems((stockResult.data ?? []) as AdminStockItemRow[]);
      setLoading(false);
    }

    void load();

    return () => {
      cancelled = true;
    };
  }, [organizationId]);

  const sellerMap = useMemo(
    () => new Map(profiles.map((profile) => [profile.user_id, profile.display_name ?? profile.user_id])),
    [profiles],
  );

  const topClients = useMemo(
    () =>
      clients
        .map((client) => ({
          client,
          total: orders
            .filter((order) => order.client_id === client.id)
            .reduce((sum, order) => sum + toNumber(order.montant_total), 0),
        }))
        .sort((left, right) => right.total - left.total)
        .slice(0, 5),
    [clients, orders],
  );

  function exportRevenueReport() {
    downloadCsv(
      "report-ca.csv",
      orders.map((order) => ({
        ref_demande: order.ref_demande,
        date: getCreatedTimestamp(order) ?? order.date_commande,
        canal_vente: order.canal_vente,
        workflow_status: order.workflow_status,
        statut_paiement: order.statut_paiement,
        montant_total: toNumber(order.montant_total).toFixed(2),
        vendeur: order.vendeur_id ? sellerMap.get(order.vendeur_id) : "",
      })),
    );
  }

  function exportStockReport() {
    downloadCsv(
      "report-stock.csv",
      stockItems.map((item) => ({
        sku: item.sku,
        name: item.name,
        quantity_on_hand: item.quantity_on_hand,
        createdAt: getCreatedTimestamp(item) ?? "",
      })),
    );
  }

  function exportOrdersByCashier() {
    const rows = Array.from(
      orders.reduce((accumulator, order) => {
        const sellerId = order.vendeur_id ?? "non_attribué";
        accumulator.set(sellerId, {
          vendeur: sellerMap.get(sellerId) ?? sellerId,
          commandes: (accumulator.get(sellerId)?.commandes ?? 0) + 1,
          montant_total:
            (accumulator.get(sellerId)?.montant_total ?? 0) + toNumber(order.montant_total),
        });
        return accumulator;
      }, new Map<string, { vendeur: string; commandes: number; montant_total: number }>()),
    ).map(([, row]) => row);

    downloadCsv("report-commandes-caissier.csv", rows);
  }

  function exportClientRanking() {
    downloadCsv(
      "report-top-clients.csv",
      topClients.map(({ client, total }) => ({
        client: client.name,
        phone: client.phone,
        email: client.email,
        total_depense: total.toFixed(2),
      })),
    );
  }

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Phase 3 ready"
        title="Rapports & statistiques"
        description="Exports opérationnels au format CSV aujourd’hui, avec structure prête à accueillir PDF/Excel côté backend ou côté front."
      />

      {error ? (
        <AdminEmptyState title="Impossible de charger les rapports" description={error} />
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <AdminMetricCard
          label="CA total"
          value={formatCurrency(orders.reduce((sum, order) => sum + toNumber(order.montant_total), 0))}
          help="Base du rapport financier."
          icon={BarChart3}
          tone="info"
        />
        <AdminMetricCard
          label="Références stock"
          value={String(stockItems.length)}
          help="Base du rapport stock."
          icon={PackageCheck}
          tone="success"
        />
        <AdminMetricCard
          label="Clients analysés"
          value={String(clients.length)}
          help="Base du rapport client."
          icon={UsersRound}
          tone="warning"
        />
        <AdminMetricCard
          label="Lignes exploitées"
          value={String(lines.length)}
          help="Base du rapport produit / volume."
          icon={FileSpreadsheet}
          tone="neutral"
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <AdminSectionCard
          title="Exports disponibles"
          description="Téléchargement immédiat en CSV, facile à ouvrir dans Excel."
        >
          {loading ? (
            <AdminEmptyState title="Préparation des exports" description="Les rapports arrivent." />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              <Button type="button" variant="secondary" onClick={exportRevenueReport}>
                Export CA
              </Button>
              <Button type="button" variant="secondary" onClick={exportStockReport}>
                Export stock
              </Button>
              <Button type="button" variant="secondary" onClick={exportOrdersByCashier}>
                Commandes par caissier
              </Button>
              <Button type="button" variant="secondary" onClick={exportClientRanking}>
                Top clients
              </Button>
            </div>
          )}
        </AdminSectionCard>

        <AdminSectionCard
          title="Prochaine étape PDF / Excel"
          description="Préconisations pour compléter le module reporting."
        >
          <div className="space-y-3 text-sm text-zinc-600 dark:text-zinc-300">
            <p>Pour le PDF: branchez un endpoint NestJS ou une Server Action dédiée avec `pdfmake` ou `react-pdf`.</p>
            <p>Pour Excel riche: utilisez `exceljs` côté backend pour gérer feuilles multiples, styles et formules.</p>
            <p>La structure des rapports admin est déjà découpée par domaine métier: CA, stock, caissiers, clients.</p>
          </div>
        </AdminSectionCard>
      </div>
    </div>
  );
}
