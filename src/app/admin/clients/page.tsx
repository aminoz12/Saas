"use client";

import { useEffect, useMemo, useState } from "react";
import { CarFront, FileText, NotebookText, Users } from "lucide-react";
import {
  AdminEmptyState,
  AdminMetricCard,
  AdminPageHeader,
  AdminSectionCard,
  DataTable,
  StatusBadge,
} from "@/components/admin/AdminPrimitives";
import { Input } from "@/components/ui/Input";
import { createClient } from "@/lib/supabase/client";
import { useAuth } from "@/components/providers/AuthProvider";
import {
  formatCurrency,
  formatDateTime,
  getCreatedTimestamp,
  getUpdatedTimestamp,
  toNumber,
} from "@/lib/admin/format";
import type {
  AdminClientRow,
  AdminCreditNoteRow,
  AdminOrderRow,
} from "@/lib/admin/types";

type ConsignmentEntryRow = {
  id: string;
  client_id: string;
  description: string;
  quantity: number;
  status: string;
  createdAt?: string | null;
  updatedAt?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
};

export default function AdminClientsPage() {
  const { profile } = useAuth();
  const organizationId = profile?.organization_id;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [clients, setClients] = useState<AdminClientRow[]>([]);
  const [orders, setOrders] = useState<AdminOrderRow[]>([]);
  const [credits, setCredits] = useState<AdminCreditNoteRow[]>([]);
  const [consignments, setConsignments] = useState<ConsignmentEntryRow[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    if (!organizationId) {
      return;
    }

    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);
      const sb = createClient();
      const [clientsResult, ordersResult, creditsResult, consignmentsResult] = await Promise.all([
        sb.from("clients").select("*").eq("organization_id", organizationId),
        sb.from("orders").select("*").eq("organization_id", organizationId),
        sb
          .from("credit_notes")
          .select("*")
          .eq("organization_id", organizationId),
        sb
          .from("consignment_entries")
          .select("*")
          .eq("organization_id", organizationId),
      ]);

      if (cancelled) {
        return;
      }

      if (clientsResult.error || ordersResult.error || creditsResult.error || consignmentsResult.error) {
        setError(
          clientsResult.error?.message ??
            ordersResult.error?.message ??
            creditsResult.error?.message ??
            consignmentsResult.error?.message ??
            "Erreur inconnue",
        );
        setLoading(false);
        return;
      }

      const loadedClients = (clientsResult.data ?? []) as AdminClientRow[];
      setClients(loadedClients);
      setOrders((ordersResult.data ?? []) as AdminOrderRow[]);
      setCredits((creditsResult.data ?? []) as AdminCreditNoteRow[]);
      setConsignments((consignmentsResult.data ?? []) as ConsignmentEntryRow[]);
      setSelectedId((current) => current ?? loadedClients[0]?.id ?? null);
      setLoading(false);
    }

    void load();

    return () => {
      cancelled = true;
    };
  }, [organizationId]);

  const filteredClients = useMemo(() => {
    const query = search.trim().toLowerCase();
    return clients.filter((client) => {
      if (!query) {
        return true;
      }
      return (
        client.name.toLowerCase().includes(query) ||
        (client.phone ?? "").toLowerCase().includes(query) ||
        (client.email ?? "").toLowerCase().includes(query) ||
        (client.immatriculation ?? "").toLowerCase().includes(query)
      );
    });
  }, [clients, search]);

  const selectedClient =
    filteredClients.find((client) => client.id === selectedId) ??
    clients.find((client) => client.id === selectedId) ??
    null;

  const clientOrders = useMemo(
    () =>
      selectedClient
        ? orders
            .filter((order) => order.client_id === selectedClient.id)
            .sort((left, right) => {
              const leftDate = new Date(getCreatedTimestamp(left) ?? left.date_commande ?? 0).getTime();
              const rightDate = new Date(getCreatedTimestamp(right) ?? right.date_commande ?? 0).getTime();
              return rightDate - leftDate;
            })
        : [],
    [orders, selectedClient],
  );

  const clientCredits = useMemo(
    () => (selectedClient ? credits.filter((credit) => credit.client_id === selectedClient.id) : []),
    [credits, selectedClient],
  );
  const clientConsignments = useMemo(
    () =>
      selectedClient
        ? consignments
            .filter((entry) => entry.client_id === selectedClient.id)
            .sort(
              (left, right) =>
                new Date(getUpdatedTimestamp(right) ?? getCreatedTimestamp(right) ?? 0).getTime() -
                new Date(getUpdatedTimestamp(left) ?? getCreatedTimestamp(left) ?? 0).getTime(),
            )
        : [],
    [consignments, selectedClient],
  );

  const stats = useMemo(
    () => ({
      clients: filteredClients.length,
      totalSpent: filteredClients.reduce((sum, client) => {
        const total = orders
          .filter((order) => order.client_id === client.id)
          .reduce((subtotal, order) => subtotal + toNumber(order.montant_total), 0);
        return sum + total;
      }, 0),
      totalCredits: credits.reduce((sum, credit) => sum + toNumber(credit.amount), 0),
      repeatClients: clients.filter((client) => orders.filter((order) => order.client_id === client.id).length > 1)
        .length,
      activeConsignments: consignments.filter((entry) => entry.status.toUpperCase() === "ACTIF").length,
    }),
    [clients, consignments, credits, filteredClients, orders],
  );

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Phase 2 ready"
        title="Clients (CRM)"
        description="Recherche client, historique d’achat, avoirs disponibles et suivi des consignations liées."
      />

      {error ? (
        <AdminEmptyState title="Impossible de charger les clients" description={error} />
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <AdminMetricCard
          label="Clients filtrés"
          value={String(stats.clients)}
          help="Résultat de la recherche CRM."
          icon={Users}
          tone="info"
        />
        <AdminMetricCard
          label="CA cumulé"
          value={formatCurrency(stats.totalSpent)}
          help="Somme des commandes liées aux clients visibles."
          icon={FileText}
          tone="success"
        />
        <AdminMetricCard
          label="Consignations actives"
          value={String(stats.activeConsignments)}
          help="Entrées `consignment_entries` au statut ACTIF."
          icon={NotebookText}
          tone="warning"
        />
        <AdminMetricCard
          label="Clients récurrents"
          value={String(stats.repeatClients)}
          help={`Avoirs cumulés: ${formatCurrency(stats.totalCredits)}.`}
          icon={CarFront}
          tone="neutral"
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_1fr]">
        <AdminSectionCard
          title="Liste clients"
          description="Recherche par nom, téléphone, email ou immatriculation."
        >
          <div className="mb-4">
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Nom, téléphone, email, immatriculation…"
            />
          </div>

          {loading ? (
            <AdminEmptyState title="Chargement des clients" description="Le CRM arrive." />
          ) : filteredClients.length === 0 ? (
            <AdminEmptyState
              title="Aucun client trouvé"
              description="Ajustez la recherche pour afficher des profils."
            />
          ) : (
            <DataTable headers={["Client", "Contact", "Véhicule", "Commandes", "Avoirs"]}>
              {filteredClients.map((client) => {
                const clientOrderCount = orders.filter((order) => order.client_id === client.id).length;
                const clientCreditTotal = credits
                  .filter((credit) => credit.client_id === client.id)
                  .reduce((sum, credit) => sum + toNumber(credit.amount), 0);

                return (
                  <tr
                    key={client.id}
                    className="cursor-pointer border-b border-zinc-100 transition hover:bg-zinc-50 dark:border-zinc-900 dark:hover:bg-zinc-900/60"
                    onClick={() => setSelectedId(client.id)}
                  >
                    <td className="py-3 pr-4">
                      <p className="font-medium text-zinc-900 dark:text-zinc-100">{client.name}</p>
                      <p className="text-xs text-zinc-500">{client.id.slice(0, 8)}</p>
                    </td>
                    <td className="py-3 pr-4">
                      <p>{client.phone ?? "—"}</p>
                      <p className="text-xs text-zinc-500">{client.email ?? "Email non renseigné"}</p>
                    </td>
                    <td className="py-3 pr-4">
                      {client.immatriculation ?? "—"} • {client.vehicle_model ?? "—"}
                    </td>
                    <td className="py-3 pr-4">{clientOrderCount}</td>
                    <td className="py-3">{formatCurrency(clientCreditTotal)}</td>
                  </tr>
                );
              })}
            </DataTable>
          )}
        </AdminSectionCard>

        <AdminSectionCard
          title="Fiche client"
          description="Historique complet, avoirs et consignations connues."
        >
          {!selectedClient ? (
            <AdminEmptyState
              title="Sélectionnez un client"
              description="Sa fiche détaillée s’ouvrira ici."
            />
          ) : (
            <div className="space-y-5">
              <div className="rounded-2xl border border-zinc-200 bg-zinc-50 px-4 py-4 dark:border-zinc-800 dark:bg-zinc-900/40">
                <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">{selectedClient.name}</p>
                <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                  {selectedClient.phone ?? "Téléphone non renseigné"} • {selectedClient.email ?? "Email non renseigné"}
                </p>
                <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                  {selectedClient.immatriculation ?? "Immatriculation non renseignée"} •{" "}
                  {selectedClient.vehicle_model ?? "Modèle non renseigné"}
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-2xl border border-zinc-200 bg-white px-4 py-3 dark:border-zinc-800 dark:bg-zinc-900/60">
                  <p className="text-xs uppercase tracking-wide text-zinc-500">Commandes</p>
                  <p className="mt-2 text-xl font-semibold">{clientOrders.length}</p>
                </div>
                <div className="rounded-2xl border border-zinc-200 bg-white px-4 py-3 dark:border-zinc-800 dark:bg-zinc-900/60">
                  <p className="text-xs uppercase tracking-wide text-zinc-500">Total dépensé</p>
                  <p className="mt-2 text-xl font-semibold">
                    {formatCurrency(clientOrders.reduce((sum, order) => sum + toNumber(order.montant_total), 0))}
                  </p>
                </div>
                <div className="rounded-2xl border border-zinc-200 bg-white px-4 py-3 dark:border-zinc-800 dark:bg-zinc-900/60">
                  <p className="text-xs uppercase tracking-wide text-zinc-500">Avoirs</p>
                  <p className="mt-2 text-xl font-semibold">
                    {formatCurrency(clientCredits.reduce((sum, credit) => sum + toNumber(credit.amount), 0))}
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">Consignations client</p>
                {clientConsignments.length === 0 ? (
                  <AdminEmptyState
                    title="Aucune consignation"
                    description="Cette base ne contient pas encore d’entrée `consignment_entries` pour ce client."
                  />
                ) : (
                  clientConsignments.slice(0, 6).map((entry) => (
                    <div
                      key={entry.id}
                      className="rounded-2xl border border-zinc-200 bg-white px-4 py-4 dark:border-zinc-800 dark:bg-zinc-900/60"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                          {entry.description}
                        </p>
                        <StatusBadge value={entry.status} />
                      </div>
                      <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">
                        Quantité {entry.quantity} • mise à jour le{" "}
                        {formatDateTime(getUpdatedTimestamp(entry) ?? getCreatedTimestamp(entry))}
                      </p>
                    </div>
                  ))
                )}
              </div>

              <div className="space-y-3">
                <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">Historique commandes</p>
                {clientOrders.length === 0 ? (
                  <AdminEmptyState
                    title="Aucune commande pour ce client"
                    description="L’historique se remplira après ses premiers achats."
                  />
                ) : (
                  clientOrders.slice(0, 8).map((order) => (
                    <div
                      key={order.id}
                      className="rounded-2xl border border-zinc-200 bg-white px-4 py-4 dark:border-zinc-800 dark:bg-zinc-900/60"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                          {order.ref_demande ?? order.id.slice(0, 8)}
                        </p>
                        <StatusBadge value={order.workflow_status} />
                      </div>
                      <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">
                        {formatCurrency(order.montant_total)} •{" "}
                        {formatDateTime(getCreatedTimestamp(order) ?? order.date_commande)}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </AdminSectionCard>
      </div>
    </div>
  );
}
