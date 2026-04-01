"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Boxes, PackagePlus, Warehouse } from "lucide-react";
import Link from "next/link";
import {
  AdminEmptyState,
  AdminMetricCard,
  AdminPageHeader,
  AdminSectionCard,
  DataTable,
  ProgressBar,
} from "@/components/admin/AdminPrimitives";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { createClient } from "@/lib/supabase/client";
import { useAuth } from "@/components/providers/AuthProvider";
import {
  formatDateTime,
  formatNumber,
  getCreatedTimestamp,
  toNumber,
} from "@/lib/admin/format";
import type { AdminOrderLineRow, AdminOrderRow, AdminStockItemRow } from "@/lib/admin/types";

const LOW_STOCK_LIMIT = 5;

export default function AdminProductsPage() {
  const { profile } = useAuth();
  const organizationId = profile?.organization_id;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [items, setItems] = useState<AdminStockItemRow[]>([]);
  const [lines, setLines] = useState<AdminOrderLineRow[]>([]);
  const [orders, setOrders] = useState<AdminOrderRow[]>([]);

  useEffect(() => {
    if (!organizationId) {
      return;
    }

    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);
      const sb = createClient();
      const [itemsResult, linesResult, ordersResult] = await Promise.all([
        sb
          .from("stock_items")
          .select("*")
          .eq("organization_id", organizationId),
        sb
          .from("order_lines")
          .select("*")
          .eq("organization_id", organizationId),
        sb
          .from("orders")
          .select("*")
          .eq("organization_id", organizationId),
      ]);

      if (cancelled) {
        return;
      }

      if (itemsResult.error || linesResult.error || ordersResult.error) {
        setError(
          itemsResult.error?.message ??
            linesResult.error?.message ??
            ordersResult.error?.message ??
            "Erreur inconnue",
        );
        setLoading(false);
        return;
      }

      setItems((itemsResult.data ?? []) as AdminStockItemRow[]);
      setLines((linesResult.data ?? []) as AdminOrderLineRow[]);
      setOrders((ordersResult.data ?? []) as AdminOrderRow[]);
      setLoading(false);
    }

    void load();

    return () => {
      cancelled = true;
    };
  }, [organizationId]);

  const filteredItems = useMemo(() => {
    const query = search.trim().toLowerCase();
    return [...items]
      .sort((left, right) => left.name.localeCompare(right.name))
      .filter((item) => {
        if (!query) {
          return true;
        }
        return (
          item.name.toLowerCase().includes(query) ||
          item.sku.toLowerCase().includes(query)
        );
      });
  }, [items, search]);

  const lowStock = useMemo(
    () => filteredItems.filter((item) => item.quantity_on_hand <= LOW_STOCK_LIMIT),
    [filteredItems],
  );

  const orderMap = useMemo(() => new Map(orders.map((order) => [order.id, order])), [orders]);
  const recentMovements = useMemo(
    () =>
      [...lines]
        .sort((left, right) => {
          const leftOrder = orderMap.get(left.order_id);
          const rightOrder = orderMap.get(right.order_id);
          const leftDate = new Date(getCreatedTimestamp(leftOrder) ?? leftOrder?.date_commande ?? 0).getTime();
          const rightDate = new Date(getCreatedTimestamp(rightOrder) ?? rightOrder?.date_commande ?? 0).getTime();
          return rightDate - leftDate;
        })
        .slice(0, 8),
    [lines, orderMap],
  );

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Phase 2 ready"
        title="Stock & produits"
        description="Suivi des articles stockés avec barre visuelle, alertes basées sur `quantity_on_hand` et aperçu des sorties récentes."
        actions={
          <Link href="/caissier/retour-au-stock">
            <Button type="button" variant="secondary">
              <PackagePlus className="h-4 w-4" />
              Ajustement stock
            </Button>
          </Link>
        }
      />

      {error ? (
        <AdminEmptyState title="Impossible de charger le stock" description={error} />
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <AdminMetricCard
          label="Articles suivis"
          value={String(filteredItems.length)}
          help="Références présentes dans `stock_items`."
          icon={Boxes}
          tone="info"
        />
        <AdminMetricCard
          label="Quantité totale"
          value={formatNumber(filteredItems.reduce((sum, item) => sum + item.quantity_on_hand, 0))}
          help="Volume actuellement disponible."
          icon={Warehouse}
          tone="success"
        />
        <AdminMetricCard
          label="Stock faible"
          value={String(lowStock.length)}
          help={`Articles avec quantity_on_hand <= ${LOW_STOCK_LIMIT}.`}
          icon={AlertTriangle}
          tone={lowStock.length > 0 ? "danger" : "neutral"}
        />
        <AdminMetricCard
          label="Sorties récentes"
          value={String(recentMovements.length)}
          help="Dernières lignes de commande remontées."
          icon={PackagePlus}
          tone="warning"
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.15fr_0.85fr]">
        <AdminSectionCard
          title="Catalogue stocké"
          description="Recherche par nom ou SKU."
        >
          <div className="mb-4">
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Nom produit ou SKU"
            />
          </div>

          {loading ? (
            <AdminEmptyState
              title="Chargement des produits"
              description="Le catalogue stocké arrive dans quelques instants."
            />
          ) : filteredItems.length === 0 ? (
            <AdminEmptyState
              title="Aucun article trouvé"
              description="Affinez la recherche ou créez un premier article côté caisse."
            />
          ) : (
            <DataTable headers={["Produit", "SKU", "Stock", "Niveau", "Barre visuelle"]}>
              {filteredItems.map((item) => {
                const tone =
                  item.quantity_on_hand <= LOW_STOCK_LIMIT
                    ? "danger"
                    : item.quantity_on_hand <= LOW_STOCK_LIMIT * 2
                      ? "warning"
                      : "success";
                const level =
                  item.quantity_on_hand <= LOW_STOCK_LIMIT
                    ? "Bas"
                    : item.quantity_on_hand <= LOW_STOCK_LIMIT * 2
                      ? "Sous surveillance"
                      : "Confortable";

                return (
                  <tr key={item.id} className="border-b border-zinc-100 dark:border-zinc-900">
                    <td className="py-3 pr-4 font-medium">{item.name}</td>
                    <td className="py-3 pr-4 font-mono text-xs">{item.sku}</td>
                    <td className="py-3 pr-4">{formatNumber(item.quantity_on_hand)}</td>
                    <td className="py-3 pr-4">{level}</td>
                    <td className="py-3">
                      <div className="space-y-2">
                        <ProgressBar
                          value={item.quantity_on_hand}
                          max={Math.max(LOW_STOCK_LIMIT * 4, item.quantity_on_hand, 1)}
                          tone={tone}
                        />
                        {item.quantity_on_hand <= LOW_STOCK_LIMIT ? (
                          <Badge variant="danger">Bas stock</Badge>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </DataTable>
          )}
        </AdminSectionCard>

        <div className="grid gap-4">
        <AdminSectionCard
          title="Alertes de réappro"
          description={`Priorité aux références avec quantity_on_hand <= ${LOW_STOCK_LIMIT}.`}
        >
            {lowStock.length === 0 ? (
              <AdminEmptyState
                title="Aucune tension stock"
                description="Les références critiques apparaîtront ici."
              />
            ) : (
              <div className="space-y-3">
                {lowStock.slice(0, 8).map((item) => (
                  <div
                    key={item.id}
                    className="rounded-2xl border border-red-200 bg-red-50 px-4 py-4 dark:border-red-900/50 dark:bg-red-950/30"
                  >
                    <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">{item.name}</p>
                    <p className="mt-1 text-xs text-zinc-500">
                      {item.sku} • stock {formatNumber(item.quantity_on_hand)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </AdminSectionCard>

          <AdminSectionCard
            title="Mouvements récents"
            description="Sorties observées via les dernières lignes de commande."
          >
            {recentMovements.length === 0 ? (
              <AdminEmptyState
                title="Aucun mouvement récent"
                description="Le flux de stock apparaîtra ici au fur et à mesure."
              />
            ) : (
              <div className="space-y-3">
                {recentMovements.map((line) => (
                  <div
                    key={line.id}
                    className="rounded-2xl border border-zinc-200 bg-white px-4 py-4 dark:border-zinc-800 dark:bg-zinc-900/60"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                          {line.nom_produit}
                        </p>
                        <p className="text-xs text-zinc-500">{line.reference}</p>
                      </div>
                      <Badge variant="warning">- {formatNumber(toNumber(line.quantity))}</Badge>
                    </div>
                    <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">
                      Mouvement détecté sur la commande{" "}
                      {formatDateTime(
                        getCreatedTimestamp(orderMap.get(line.order_id)) ??
                          orderMap.get(line.order_id)?.date_commande,
                      )}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </AdminSectionCard>
        </div>
      </div>
    </div>
  );
}
