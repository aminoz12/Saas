"use client";

import { useEffect, useMemo, useState } from "react";
import { CircleDollarSign, CreditCard, HandCoins, WalletCards } from "lucide-react";
import {
  AdminEmptyState,
  AdminMetricCard,
  AdminPageHeader,
  AdminSectionCard,
  DataTable,
  StatusBadge,
} from "@/components/admin/AdminPrimitives";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { createClient } from "@/lib/supabase/client";
import { useAuth } from "@/components/providers/AuthProvider";
import {
  formatCurrency,
  formatDateTime,
  getCreatedTimestamp,
  toNumber,
} from "@/lib/admin/format";
import type {
  AdminClientRow,
  AdminCreditNoteRow,
  AdminOrderRow,
  AdminSalesReturnRow,
} from "@/lib/admin/types";

export default function AdminFinancesPage() {
  const { profile } = useAuth();
  const organizationId = profile?.organization_id;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [paymentFilter, setPaymentFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [orders, setOrders] = useState<AdminOrderRow[]>([]);
  const [credits, setCredits] = useState<AdminCreditNoteRow[]>([]);
  const [returns, setReturns] = useState<AdminSalesReturnRow[]>([]);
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
      const [ordersResult, creditsResult, returnsResult, clientsResult] = await Promise.all([
        sb.from("orders").select("*").eq("organization_id", organizationId),
        sb
          .from("credit_notes")
          .select("*")
          .eq("organization_id", organizationId),
        sb
          .from("sales_returns")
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

      if (ordersResult.error || creditsResult.error || returnsResult.error || clientsResult.error) {
        setError(
          ordersResult.error?.message ??
            creditsResult.error?.message ??
            returnsResult.error?.message ??
            clientsResult.error?.message ??
            "Erreur inconnue",
        );
        setLoading(false);
        return;
      }

      setOrders((ordersResult.data ?? []) as AdminOrderRow[]);
      setCredits((creditsResult.data ?? []) as AdminCreditNoteRow[]);
      setReturns((returnsResult.data ?? []) as AdminSalesReturnRow[]);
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

  const filteredOrders = useMemo(() => {
    const query = search.trim().toLowerCase();
    return orders.filter((order) => {
      if (paymentFilter !== "ALL" && order.statut_paiement !== paymentFilter) {
        return false;
      }

      if (!query) {
        return true;
      }

      const client = order.client_id ? clientMap.get(order.client_id) : null;
      return (
        (order.ref_demande ?? "").toLowerCase().includes(query) ||
        (client?.name ?? "").toLowerCase().includes(query) ||
        (order.client_phone ?? "").toLowerCase().includes(query)
      );
    });
  }, [clientMap, orders, paymentFilter, search]);

  const totals = useMemo(
    () => ({
      revenue: orders.reduce((sum, order) => sum + toNumber(order.montant_total), 0),
      collected: orders.reduce((sum, order) => sum + toNumber(order.montant_paye) + toNumber(order.avance_payee), 0),
      due: orders.reduce((sum, order) => sum + toNumber(order.solde_restant), 0),
      credits: credits.reduce((sum, credit) => sum + toNumber(credit.amount), 0),
    }),
    [credits, orders],
  );

  const clientBalances = useMemo(() => {
    const map = new Map<string, number>();
    filteredOrders.forEach((order) => {
      if (!order.client_id) {
        return;
      }
      map.set(order.client_id, (map.get(order.client_id) ?? 0) + toNumber(order.solde_restant));
    });
    return Array.from(map.entries())
      .map(([clientId, balance]) => ({ clientId, balance }))
      .sort((left, right) => right.balance - left.balance)
      .slice(0, 8);
  }, [filteredOrders]);

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Phase 2 ready"
        title="Finances & paiements"
        description="Synthèse du chiffre d’affaires, des encaissements, des soldes restants et des avoirs disponibles."
      />

      {error ? (
        <AdminEmptyState title="Impossible de charger les données financières" description={error} />
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <AdminMetricCard
          label="CA total"
          value={formatCurrency(totals.revenue)}
          help="Somme des montants de commande."
          icon={CircleDollarSign}
          tone="info"
        />
        <AdminMetricCard
          label="Total encaissé"
          value={formatCurrency(totals.collected)}
          help="Montants payés + avances enregistrées."
          icon={HandCoins}
          tone="success"
        />
        <AdminMetricCard
          label="Total dû"
          value={formatCurrency(totals.due)}
          help="Solde restant encore à recouvrer."
          icon={CreditCard}
          tone="warning"
        />
        <AdminMetricCard
          label="Avoirs en cours"
          value={formatCurrency(totals.credits)}
          help="Montant total des avoirs émis."
          icon={WalletCards}
          tone="neutral"
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.1fr_0.9fr]">
        <AdminSectionCard
          title="Liste paiements"
          description="Filtrez les commandes par statut paiement et client."
        >
          <div className="mb-4 grid gap-3 md:grid-cols-[1fr_220px]">
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Référence, client, téléphone…"
            />
            <Select value={paymentFilter} onChange={(event) => setPaymentFilter(event.target.value)}>
              <option value="ALL">Tous paiements</option>
              <option value="NON_PAYÉ">NON_PAYÉ</option>
              <option value="PARTIEL">PARTIEL</option>
              <option value="PAYÉ">PAYÉ</option>
            </Select>
          </div>

          {loading ? (
            <AdminEmptyState title="Chargement des paiements" description="Le module financier se charge." />
          ) : filteredOrders.length === 0 ? (
            <AdminEmptyState
              title="Aucune commande trouvée"
              description="Ajustez le filtre paiement ou la recherche."
            />
          ) : (
            <DataTable headers={["Commande", "Client", "Paiement", "Payé", "Solde", "Date"]}>
              {filteredOrders.map((order) => {
                const client = order.client_id ? clientMap.get(order.client_id) : null;
                return (
                  <tr key={order.id} className="border-b border-zinc-100 dark:border-zinc-900">
                    <td className="py-3 pr-4 font-mono text-xs">
                      {order.ref_demande ?? order.id.slice(0, 8)}
                    </td>
                    <td className="py-3 pr-4">
                      {client?.name ?? order.client_phone ?? "Client comptoir"}
                    </td>
                    <td className="py-3 pr-4">
                      <StatusBadge value={order.statut_paiement} />
                    </td>
                    <td className="py-3 pr-4">{formatCurrency(toNumber(order.montant_paye) + toNumber(order.avance_payee))}</td>
                    <td className="py-3 pr-4 font-medium">{formatCurrency(order.solde_restant)}</td>
                    <td className="py-3 text-zinc-500">
                      {formatDateTime(getCreatedTimestamp(order) ?? order.date_commande)}
                    </td>
                  </tr>
                );
              })}
            </DataTable>
          )}
        </AdminSectionCard>

        <div className="grid gap-4">
          <AdminSectionCard
            title="Soldes clients"
            description="Top clients avec reste à payer sur la sélection."
          >
            {clientBalances.length === 0 ? (
              <AdminEmptyState
                title="Aucun solde client"
                description="Les restes à payer remonteront ici automatiquement."
              />
            ) : (
              <div className="space-y-3">
                {clientBalances.map((entry) => (
                  <div
                    key={entry.clientId}
                    className="rounded-2xl border border-zinc-200 bg-white px-4 py-4 dark:border-zinc-800 dark:bg-zinc-900/60"
                  >
                    <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                      {clientMap.get(entry.clientId)?.name ?? entry.clientId.slice(0, 8)}
                    </p>
                    <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                      Solde: {formatCurrency(entry.balance)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </AdminSectionCard>

          <AdminSectionCard
            title="Avoirs & retours"
            description="Derniers avoirs émis et retours enregistrés."
          >
            <div className="space-y-3">
              {credits.slice(0, 4).map((credit) => (
                <div
                  key={credit.id}
                  className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-4 dark:border-emerald-900/50 dark:bg-emerald-950/30"
                >
                  <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                    Avoir {formatCurrency(credit.amount)}
                  </p>
                  <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                    Client {clientMap.get(credit.client_id)?.name ?? credit.client_id.slice(0, 8)} •{" "}
                    {formatDateTime(getCreatedTimestamp(credit))}
                  </p>
                </div>
              ))}
              {returns.slice(0, 4).map((row) => (
                <div
                  key={row.id}
                  className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-4 dark:border-amber-900/50 dark:bg-amber-950/30"
                >
                  <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">{row.reason}</p>
                  <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                    Retour enregistré le {formatDateTime(getCreatedTimestamp(row))}
                  </p>
                </div>
              ))}
              {credits.length === 0 && returns.length === 0 ? (
                <AdminEmptyState
                  title="Aucun avoir ni retour"
                  description="Les mouvements financiers annexes remonteront ici."
                />
              ) : null}
            </div>
          </AdminSectionCard>
        </div>
      </div>
    </div>
  );
}
