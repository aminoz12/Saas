"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AlertTriangle,
  Boxes,
  CircleDollarSign,
  PackageOpen,
  ShoppingCart,
  Truck,
} from "lucide-react";
import {
  AdminEmptyState,
  AdminLoadingGrid,
  AdminMetricCard,
  AdminPageHeader,
  AdminSectionCard,
  DataTable,
  StatusBadge,
} from "@/components/admin/AdminPrimitives";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { useAuth } from "@/components/providers/AuthProvider";
import { createClient } from "@/lib/supabase/client";
import {
  addDays,
  formatCurrency,
  formatDate,
  formatDateTime,
  formatPercent,
  getCreatedTimestamp,
  getUpdatedTimestamp,
  toNumber,
} from "@/lib/admin/format";
import type {
  AdminClientRow,
  AdminDeliveryTaskRow,
  AdminOrderLineRow,
  AdminOrderRow,
  AdminProfileRow,
  AdminStockItemRow,
} from "@/lib/admin/types";

type PeriodKey = "day" | "week" | "month";

const PERIOD_LABELS: Record<PeriodKey, string> = {
  day: "Jour",
  week: "Semaine",
  month: "Mois",
};

const PIE_COLORS = ["#2563eb", "#059669", "#d97706", "#9333ea", "#dc2626"];
const LOW_STOCK_LIMIT = 5;

function getOrderMoment(order: AdminOrderRow) {
  return new Date(getCreatedTimestamp(order) ?? order.date_commande ?? 0);
}

function normalizeStatus(status: string | null | undefined) {
  return (status ?? "—").toUpperCase();
}

export default function AdminDashboardPage() {
  const { profile } = useAuth();
  const organizationId = profile?.organization_id;
  const [period, setPeriod] = useState<PeriodKey>("day");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [orders, setOrders] = useState<AdminOrderRow[]>([]);
  const [orderLines, setOrderLines] = useState<AdminOrderLineRow[]>([]);
  const [stockItems, setStockItems] = useState<AdminStockItemRow[]>([]);
  const [deliveryTasks, setDeliveryTasks] = useState<AdminDeliveryTaskRow[]>([]);
  const [profiles, setProfiles] = useState<AdminProfileRow[]>([]);
  const [clients, setClients] = useState<AdminClientRow[]>([]);

  useEffect(() => {
    if (!organizationId) {
      return;
    }

    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);
      const sb = createClient();

      const [
        ordersResult,
        linesResult,
        stockResult,
        deliveryResult,
        profilesResult,
        clientsResult,
      ] = await Promise.all([
        sb.from("orders").select("*").eq("organization_id", organizationId),
        sb
          .from("order_lines")
          .select("*")
          .eq("organization_id", organizationId),
        sb
          .from("stock_items")
          .select("*")
          .eq("organization_id", organizationId),
        sb
          .from("delivery_tasks")
          .select("*")
          .eq("organization_id", organizationId),
        sb
          .from("profiles")
          .select("*")
          .eq("organization_id", organizationId),
        sb
          .from("clients")
          .select("*")
          .eq("organization_id", organizationId),
      ]);

      if (cancelled) {
        return;
      }

      const failed = [
        ordersResult.error,
        linesResult.error,
        stockResult.error,
        deliveryResult.error,
        profilesResult.error,
        clientsResult.error,
      ].find(Boolean);

      if (failed) {
        setError(failed.message);
        setLoading(false);
        return;
      }

      setOrders((ordersResult.data ?? []) as AdminOrderRow[]);
      setOrderLines((linesResult.data ?? []) as AdminOrderLineRow[]);
      setStockItems((stockResult.data ?? []) as AdminStockItemRow[]);
      setDeliveryTasks((deliveryResult.data ?? []) as AdminDeliveryTaskRow[]);
      setProfiles((profilesResult.data ?? []) as AdminProfileRow[]);
      setClients((clientsResult.data ?? []) as AdminClientRow[]);
      setLoading(false);
    }

    void load();

    return () => {
      cancelled = true;
    };
  }, [organizationId]);

  const clientMap = useMemo(
    () => new Map(clients.map((client) => [client.id, client])),
    [clients],
  );
  const profileMap = useMemo(
    () => new Map(profiles.map((row) => [row.user_id, row])),
    [profiles],
  );

  const sortedOrders = useMemo(
    () =>
      [...orders].sort(
        (left, right) => getOrderMoment(right).getTime() - getOrderMoment(left).getTime(),
      ),
    [orders],
  );

  const now = useMemo(() => new Date(), []);

  const analytics = useMemo(() => {
    const lowStock = stockItems
      .filter((item) => item.quantity_on_hand <= LOW_STOCK_LIMIT)
      .sort((left, right) => left.quantity_on_hand - right.quantity_on_hand);

    const dayStart = new Date(now);
    dayStart.setHours(0, 0, 0, 0);

    const weekStart = addDays(dayStart, -6);
    const monthStart = addDays(dayStart, -29);

    const periods = {
      day: { start: dayStart, previousStart: addDays(dayStart, -1), previousEnd: dayStart },
      week: { start: weekStart, previousStart: addDays(weekStart, -7), previousEnd: weekStart },
      month: {
        start: monthStart,
        previousStart: addDays(monthStart, -30),
        previousEnd: monthStart,
      },
    };

    const computeRevenue = (start: Date, end?: Date) =>
      orders.reduce((sum, order) => {
        const moment = getOrderMoment(order);
        if (Number.isNaN(moment.getTime()) || moment < start) {
          return sum;
        }
        if (end && moment >= end) {
          return sum;
        }
        return sum + toNumber(order.montant_total);
      }, 0);

    const currentRevenue = computeRevenue(periods[period].start);
    const previousRevenue = computeRevenue(periods[period].previousStart, periods[period].previousEnd);
    const revenueTrend =
      previousRevenue > 0
        ? formatPercent((currentRevenue - previousRevenue) / previousRevenue)
        : currentRevenue > 0
          ? "Nouveau"
          : "0%";

    const ordersToday = orders.filter((order) => getOrderMoment(order) >= dayStart).length;
    const deliveryPending = orders.filter((order) =>
      ["TO_COLLECT", "IN_TRANSIT"].includes(normalizeStatus(order.workflow_status)),
    ).length;

    const revenueByDay = Array.from({ length: 30 }).map((_, index) => {
      const day = addDays(dayStart, -29 + index);
      const nextDay = addDays(day, 1);
      const total = orders.reduce((sum, order) => {
        const moment = getOrderMoment(order);
        if (moment >= day && moment < nextDay) {
          return sum + toNumber(order.montant_total);
        }
        return sum;
      }, 0);

      return {
        date: day.toISOString().slice(0, 10),
        label: day.toLocaleDateString("fr-MA", { day: "2-digit", month: "2-digit" }),
        total,
      };
    });

    const channelCounts = orders.reduce(
      (accumulator, order) => {
        const channel = order.canal_vente?.trim() || "AUTRE";
        accumulator.set(channel, (accumulator.get(channel) ?? 0) + 1);
        return accumulator;
      },
      new Map<string, number>(),
    );

    const channelData = Array.from(channelCounts.entries())
      .map(([name, value]) => ({ name, value }))
      .sort((left, right) => right.value - left.value);

    const topProducts = Array.from(
      orderLines.reduce((accumulator, line) => {
        const key = `${line.reference}__${line.nom_produit}`;
        const current = accumulator.get(key) ?? {
          label: `${line.reference} · ${line.nom_produit}`,
          quantity: 0,
        };
        current.quantity += toNumber(line.quantity);
        accumulator.set(key, current);
        return accumulator;
      }, new Map<string, { label: string; quantity: number }>()),
    )
      .map(([, value]) => value)
      .sort((left, right) => right.quantity - left.quantity)
      .slice(0, 5);

    const activeDeliveries = deliveryTasks
      .filter((task) => normalizeStatus(task.workflow_status) !== "DELIVERED")
      .slice(0, 6);

    const partialPayments = sortedOrders
      .filter((order) => normalizeStatus(order.statut_paiement) === "PARTIEL")
      .filter((order) => getOrderMoment(order) <= addDays(now, -7))
      .slice(0, 5);

    const blockedOrders = sortedOrders
      .filter((order) => normalizeStatus(order.workflow_status) === "PENDING")
      .filter((order) => getOrderMoment(order) <= addDays(now, -1))
      .slice(0, 5);

    return {
      currentRevenue,
      revenueTrend,
      ordersToday,
      deliveryPending,
      lowStock,
      revenueByDay,
      channelData,
      topProducts,
      activeDeliveries,
      partialPayments,
      blockedOrders,
      latestOrders: sortedOrders.slice(0, 10),
    };
  }, [deliveryTasks, now, orderLines, orders, period, sortedOrders, stockItems]);

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Phase 1"
        title="Dashboard admin"
        description="Vue consolidée du chiffre d’affaires, du stock, des livraisons et des alertes critiques du système."
        actions={
          <>
            {(["day", "week", "month"] as const).map((value) => (
              <Button
                key={value}
                type="button"
                variant={period === value ? "primary" : "secondary"}
                onClick={() => setPeriod(value)}
              >
                {PERIOD_LABELS[value]}
              </Button>
            ))}
          </>
        }
      />

      {error ? (
        <AdminEmptyState
          title="Le dashboard n’a pas pu charger les données"
          description={error}
        />
      ) : null}

      {loading ? (
        <AdminLoadingGrid />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <AdminMetricCard
            label={`Chiffre d'affaires ${PERIOD_LABELS[period].toLowerCase()}`}
            value={formatCurrency(analytics.currentRevenue)}
            help="Montant total des commandes sur la période sélectionnée."
            icon={CircleDollarSign}
            trend={{ value: analytics.revenueTrend, direction: analytics.currentRevenue > 0 ? "up" : "flat" }}
            tone="info"
          />
          <AdminMetricCard
            label="Commandes aujourd’hui"
            value={String(analytics.ordersToday)}
            help="Nombre de commandes créées depuis minuit."
            icon={ShoppingCart}
            tone="success"
          />
          <AdminMetricCard
            label="En attente de livraison"
            value={String(analytics.deliveryPending)}
            help="Commandes au statut TO_COLLECT ou IN_TRANSIT."
            icon={Truck}
            tone="warning"
          />
          <AdminMetricCard
            label="Stock faible"
            value={String(analytics.lowStock.length)}
            help={`Articles avec quantity_on_hand <= ${LOW_STOCK_LIMIT}.`}
            icon={Boxes}
            tone={analytics.lowStock.length > 0 ? "danger" : "neutral"}
          />
        </div>
      )}

      <div className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
        <AdminSectionCard
          title="Courbe CA sur 30 jours"
          description="Tendance journalière du chiffre d’affaires."
        >
          {analytics.revenueByDay.length === 0 ? (
            <AdminEmptyState
              title="Pas encore de ventes à tracer"
              description="La courbe apparaîtra dès que des commandes seront disponibles."
            />
          ) : (
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={analytics.revenueByDay}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#d4d4d8" />
                  <XAxis dataKey="label" stroke="#71717a" fontSize={12} />
                  <YAxis stroke="#71717a" fontSize={12} />
                  <Tooltip formatter={(value) => formatCurrency(toNumber(value))} />
                  <Line
                    type="monotone"
                    dataKey="total"
                    stroke="#2563eb"
                    strokeWidth={3}
                    dot={{ r: 2 }}
                    activeDot={{ r: 5 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </AdminSectionCard>

        <div className="grid gap-4">
          <AdminSectionCard
            title="Répartition canal de vente"
            description="Canaux les plus utilisés sur l’ensemble des commandes."
          >
            {analytics.channelData.length === 0 ? (
              <AdminEmptyState
                title="Aucun canal disponible"
                description="Le graphique se remplira dès la première commande."
              />
            ) : (
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={analytics.channelData}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={55}
                      outerRadius={88}
                      paddingAngle={4}
                    >
                      {analytics.channelData.map((entry, index) => (
                        <Cell key={entry.name} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value) => toNumber(value)} />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
          </AdminSectionCard>

          <AdminSectionCard
            title="Top 5 produits vendus"
            description="Classement basé sur les quantités de lignes de commande."
          >
            {analytics.topProducts.length === 0 ? (
              <AdminEmptyState
                title="Pas encore de produits vendus"
                description="Le classement apparaîtra après les premières ventes."
              />
            ) : (
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics.topProducts} layout="vertical" margin={{ left: 24 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#d4d4d8" />
                    <XAxis type="number" stroke="#71717a" fontSize={12} />
                    <YAxis
                      type="category"
                      dataKey="label"
                      stroke="#71717a"
                      width={120}
                      fontSize={12}
                    />
                    <Tooltip formatter={(value) => toNumber(value)} />
                    <Bar dataKey="quantity" fill="#059669" radius={[0, 8, 8, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </AdminSectionCard>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.2fr_0.8fr]">
        <AdminSectionCard
          title="Dernières commandes"
          description="Les 10 dernières commandes avec leurs statuts métier et paiement."
        >
          <DataTable
            headers={["Référence", "Client", "Canal", "Workflow", "Paiement", "Montant", "Date"]}
          >
            {analytics.latestOrders.map((order) => {
              const client = order.client_id ? clientMap.get(order.client_id) : null;
              return (
                <tr
                  key={order.id}
                  className="border-b border-zinc-100 dark:border-zinc-900"
                >
                  <td className="py-3 pr-4 font-mono text-xs">
                    {order.ref_demande ?? order.id.slice(0, 8)}
                  </td>
                  <td className="py-3 pr-4">
                    {client?.name ?? order.client_phone ?? order.client_email ?? "Client comptoir"}
                  </td>
                  <td className="py-3 pr-4">{order.canal_vente ?? "—"}</td>
                  <td className="py-3 pr-4">
                    <StatusBadge value={order.workflow_status} />
                  </td>
                  <td className="py-3 pr-4">
                    <StatusBadge value={order.statut_paiement} />
                  </td>
                  <td className="py-3 pr-4 font-medium">{formatCurrency(order.montant_total)}</td>
                  <td className="py-3 text-zinc-500">
                    {formatDateTime(getCreatedTimestamp(order) ?? order.date_commande)}
                  </td>
                </tr>
              );
            })}
          </DataTable>
        </AdminSectionCard>

        <AdminSectionCard
          title="Livreurs / tâches en cours"
          description="Vue opérationnelle des tâches livraison non terminées."
        >
          <div className="space-y-3">
            {analytics.activeDeliveries.length === 0 ? (
              <AdminEmptyState
                title="Aucune livraison en cours"
                description="Les tâches livraison actives remonteront ici automatiquement."
              />
            ) : (
              analytics.activeDeliveries.map((task) => {
                const order = orders.find((entry) => entry.id === task.order_id);
                const driver =
                  task.assigned_livreur_id && profileMap.has(task.assigned_livreur_id)
                    ? profileMap.get(task.assigned_livreur_id)?.display_name
                    : "Affectation à connecter";

                return (
                  <div
                    key={task.id}
                    className="rounded-2xl border border-zinc-200/80 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-900/50"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                          {driver || "Livreur"}
                        </p>
                        <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                          Commande {order?.ref_demande ?? task.order_id.slice(0, 8)}
                        </p>
                      </div>
                      <StatusBadge value={task.workflow_status} />
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                      <Badge variant="outline">
                        Client {order?.client_phone ?? order?.client_email ?? "non renseigné"}
                      </Badge>
                      <Badge variant="outline">
                        Mise à jour{" "}
                        {formatDateTime(getUpdatedTimestamp(task) ?? getCreatedTimestamp(task))}
                      </Badge>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </AdminSectionCard>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <AdminSectionCard
          title="Alertes stock"
          description={`Articles avec quantity_on_hand <= ${LOW_STOCK_LIMIT}.`}
          className="xl:col-span-1"
        >
          <div className="space-y-3">
            {analytics.lowStock.length === 0 ? (
              <AdminEmptyState
                title="Aucune alerte stock"
                description="Tous les articles sont au-dessus du repère bas stock."
              />
            ) : (
              analytics.lowStock.slice(0, 6).map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-3 py-3 dark:border-red-900/50 dark:bg-red-950/30"
                >
                  <div>
                    <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                      {item.name}
                    </p>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">{item.sku}</p>
                  </div>
                  <Badge variant="danger">
                    {item.quantity_on_hand} en stock
                  </Badge>
                </div>
              ))
            )}
          </div>
        </AdminSectionCard>

        <AdminSectionCard
          title="Paiements partiels non soldés"
          description="Suivi des commandes PARTIEL depuis plus de 7 jours."
          className="xl:col-span-1"
        >
          <div className="space-y-3">
            {analytics.partialPayments.length === 0 ? (
              <AdminEmptyState
                title="Pas de retard de paiement"
                description="Les soldes partiels critiques seront listés ici."
              />
            ) : (
              analytics.partialPayments.map((order) => (
                <div
                  key={order.id}
                  className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-3 dark:border-amber-900/50 dark:bg-amber-950/30"
                >
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                      {order.ref_demande ?? order.id.slice(0, 8)}
                    </p>
                    <StatusBadge value={order.statut_paiement} />
                  </div>
                  <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                    Solde restant: {formatCurrency(order.solde_restant)} •{" "}
                    {formatDate(getCreatedTimestamp(order) ?? order.date_commande)}
                  </p>
                </div>
              ))
            )}
          </div>
        </AdminSectionCard>

        <AdminSectionCard
          title="Commandes bloquées"
          description="Statut PENDING depuis plus de 24h."
          className="xl:col-span-1"
        >
          <div className="space-y-3">
            {analytics.blockedOrders.length === 0 ? (
              <AdminEmptyState
                title="Aucune commande bloquée"
                description="Le pipeline est fluide pour le moment."
              />
            ) : (
              analytics.blockedOrders.map((order) => (
                <div
                  key={order.id}
                  className="rounded-xl border border-zinc-200 bg-white px-3 py-3 dark:border-zinc-800 dark:bg-zinc-900/70"
                >
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                      {order.ref_demande ?? order.id.slice(0, 8)}
                    </p>
                    <Badge variant="warning" className="gap-1">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      PENDING
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                    {order.client_phone ?? order.client_email ?? "Client non renseigné"} •{" "}
                    {formatDateTime(getCreatedTimestamp(order) ?? order.date_commande)}
                  </p>
                </div>
              ))
            )}
          </div>
        </AdminSectionCard>
      </div>

      <div className="rounded-2xl border border-dashed border-zinc-300 bg-white/60 px-5 py-4 text-sm text-zinc-500 dark:border-zinc-800 dark:bg-zinc-950/40 dark:text-zinc-400">
        <div className="flex items-start gap-3">
          <PackageOpen className="mt-0.5 h-4 w-4 shrink-0 text-blue-600 dark:text-emerald-300" />
          <p>
            Le dashboard est désormais strictement calé sur le schéma courant. Les alertes de stock
            utilisent le niveau observé dans `quantity_on_hand`, et les affectations livraison lisent
            directement `assigned_livreur_id`.
          </p>
        </div>
      </div>
    </div>
  );
}
