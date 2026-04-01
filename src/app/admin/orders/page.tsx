"use client";

import { useEffect, useMemo, useState } from "react";
import {
  FileDown,
  FolderSearch,
  HandCoins,
  ShieldAlert,
  Truck,
} from "lucide-react";
import {
  AdminEmptyState,
  AdminMetricCard,
  AdminPageHeader,
  AdminSectionCard,
  DataTable,
  StatusBadge,
} from "@/components/admin/AdminPrimitives";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { useAuth } from "@/components/providers/AuthProvider";
import { CANAL_VENTE, STATUT_PAIEMENT } from "@/lib/constants/enums";
import { createClient } from "@/lib/supabase/client";
import { downloadCsv } from "@/lib/admin/export";
import {
  formatCurrency,
  formatDate,
  formatDateTime,
  getCreatedTimestamp,
  pickDisplayName,
  toNumber,
} from "@/lib/admin/format";
import type {
  AdminClientRow,
  AdminOrderLineRow,
  AdminOrderRow,
  AdminProfileRow,
} from "@/lib/admin/types";

const WORKFLOW_OPTIONS = [
  "ALL",
  "PENDING",
  "TO_COLLECT",
  "IN_TRANSIT",
  "DELIVERED",
] as const;

type OrderDraft = {
  workflow_status: string;
  statut_paiement: string;
  canal_vente: string;
  montant_paye: number;
  consigne: string;
};

function getOrderTimestamp(order: AdminOrderRow) {
  return new Date(getCreatedTimestamp(order) ?? order.date_commande ?? 0).getTime();
}

export default function AdminOrdersPage() {
  const { profile } = useAuth();
  const organizationId = profile?.organization_id;
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [orders, setOrders] = useState<AdminOrderRow[]>([]);
  const [orderLines, setOrderLines] = useState<AdminOrderLineRow[]>([]);
  const [profiles, setProfiles] = useState<AdminProfileRow[]>([]);
  const [clients, setClients] = useState<AdminClientRow[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [workflowFilter, setWorkflowFilter] = useState<(typeof WORKFLOW_OPTIONS)[number]>("ALL");
  const [paymentFilter, setPaymentFilter] = useState("ALL");
  const [channelFilter, setChannelFilter] = useState("ALL");
  const [sellerFilter, setSellerFilter] = useState("ALL");
  const [drafts, setDrafts] = useState<Record<string, OrderDraft>>({});

  useEffect(() => {
    if (!organizationId) {
      return;
    }

    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);
      const sb = createClient();

      const [ordersResult, linesResult, profilesResult, clientsResult] = await Promise.all([
        sb.from("orders").select("*").eq("organization_id", organizationId),
        sb
          .from("order_lines")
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

      if (ordersResult.error || linesResult.error || profilesResult.error || clientsResult.error) {
        setError(
          ordersResult.error?.message ??
            linesResult.error?.message ??
            profilesResult.error?.message ??
            clientsResult.error?.message ??
            "Erreur inconnue",
        );
        setLoading(false);
        return;
      }

      const loadedOrders = (ordersResult.data ?? []) as AdminOrderRow[];
      setOrders(loadedOrders);
      setOrderLines((linesResult.data ?? []) as AdminOrderLineRow[]);
      setProfiles((profilesResult.data ?? []) as AdminProfileRow[]);
      setClients((clientsResult.data ?? []) as AdminClientRow[]);
      setSelectedId((current) => current ?? loadedOrders[0]?.id ?? null);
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
  const sellerMap = useMemo(
    () => new Map(profiles.map((entry) => [entry.user_id, entry])),
    [profiles],
  );

  const filteredOrders = useMemo(() => {
    const query = search.trim().toLowerCase();

    return [...orders]
      .sort((left, right) => getOrderTimestamp(right) - getOrderTimestamp(left))
      .filter((order) => {
        if (workflowFilter !== "ALL" && order.workflow_status !== workflowFilter) {
          return false;
        }
        if (paymentFilter !== "ALL" && order.statut_paiement !== paymentFilter) {
          return false;
        }
        if (channelFilter !== "ALL" && (order.canal_vente ?? "") !== channelFilter) {
          return false;
        }
        if (sellerFilter !== "ALL" && (order.vendeur_id ?? "") !== sellerFilter) {
          return false;
        }

        const isoDate = (getCreatedTimestamp(order) ?? order.date_commande ?? "").slice(0, 10);
        if (dateFrom && isoDate && isoDate < dateFrom) {
          return false;
        }
        if (dateTo && isoDate && isoDate > dateTo) {
          return false;
        }

        if (!query) {
          return true;
        }

        const client = order.client_id ? clientMap.get(order.client_id) : null;
        return (
          (order.ref_demande ?? "").toLowerCase().includes(query) ||
          (client?.name ?? "").toLowerCase().includes(query) ||
          (order.client_phone ?? "").toLowerCase().includes(query) ||
          (order.client_email ?? "").toLowerCase().includes(query) ||
          (order.immatriculation ?? "").toLowerCase().includes(query)
        );
      });
  }, [
    channelFilter,
    clientMap,
    dateFrom,
    dateTo,
    orders,
    paymentFilter,
    search,
    sellerFilter,
    workflowFilter,
  ]);

  const selectedOrder =
    filteredOrders.find((order) => order.id === selectedId) ??
    orders.find((order) => order.id === selectedId) ??
    null;

  const draft = selectedOrder
    ? drafts[selectedOrder.id] ?? {
        workflow_status: selectedOrder.workflow_status ?? "PENDING",
        statut_paiement: selectedOrder.statut_paiement ?? "NON_PAYÉ",
        canal_vente: selectedOrder.canal_vente ?? CANAL_VENTE[0],
        montant_paye: toNumber(selectedOrder.montant_paye),
        consigne: selectedOrder.consigne ?? "",
      }
    : null;

  const selectedOrderLines = useMemo(
    () =>
      selectedOrder
        ? orderLines.filter((line) => line.order_id === selectedOrder.id)
        : [],
    [orderLines, selectedOrder],
  );

  const sellerOptions = useMemo(
    () =>
      profiles
        .filter((entry) => entry.role === "CAISSIER" || entry.role === "ADMIN")
        .sort((left, right) =>
          pickDisplayName(left.display_name, left.user_id).localeCompare(
            pickDisplayName(right.display_name, right.user_id),
          ),
        ),
    [profiles],
  );

  const channelOptions = useMemo(
    () =>
      Array.from(
        new Set(orders.map((order) => order.canal_vente).filter(Boolean) as string[]),
      ).sort(),
    [orders],
  );

  const summary = useMemo(
    () => ({
      count: filteredOrders.length,
      revenue: filteredOrders.reduce((sum, order) => sum + toNumber(order.montant_total), 0),
      unpaid: filteredOrders.filter((order) => order.statut_paiement !== "PAYÉ").length,
      blocked: filteredOrders.filter((order) => order.workflow_status === "PENDING").length,
    }),
    [filteredOrders],
  );

  async function updateSelectedOrder(payload: Record<string, unknown>, success: string) {
    if (!selectedOrder) {
      return;
    }

    setSaving(true);
    setMessage(null);
    const sb = createClient();
    const { error: updateError } = await sb.from("orders").update(payload).eq("id", selectedOrder.id);

    if (updateError) {
      setMessage(updateError.message);
      setSaving(false);
      return;
    }

    setOrders((current) =>
      current.map((order) =>
        order.id === selectedOrder.id ? ({ ...order, ...payload } as AdminOrderRow) : order,
      ),
    );
    setMessage(success);
    setSaving(false);
  }

  async function saveDraft() {
    if (!selectedOrder || !draft) {
      return;
    }

    const total = toNumber(selectedOrder.montant_total);
    const advance = toNumber(selectedOrder.avance_payee);
    const soldeRestant = Math.max(0, total - draft.montant_paye - advance);
    const today = new Date().toISOString().slice(0, 10);

    await updateSelectedOrder(
      {
        workflow_status: draft.workflow_status,
        statut_paiement: draft.statut_paiement,
        canal_vente: draft.canal_vente,
        montant_paye: draft.montant_paye,
        solde_restant: soldeRestant,
        consigne: draft.consigne.trim() || null,
        ...(draft.workflow_status === "DELIVERED"
          ? { statut_livreur: "LIVRÉ", bl: true, date_bl: today }
          : {}),
      },
      "Commande mise à jour par l’admin.",
    );
  }

  async function markPaid() {
    if (!selectedOrder) {
      return;
    }

    const total = toNumber(selectedOrder.montant_total);
    const advance = toNumber(selectedOrder.avance_payee);

    await updateSelectedOrder(
      {
        statut_paiement: "PAYÉ",
        montant_paye: Math.max(0, total - advance),
        solde_restant: 0,
      },
      "Commande marquée comme payée.",
    );
  }

  function exportFilteredOrders() {
    downloadCsv(
      "admin-orders.csv",
      filteredOrders.map((order) => ({
        ref_demande: order.ref_demande,
        client:
          (order.client_id ? clientMap.get(order.client_id)?.name : null) ??
          order.client_phone ??
          "",
        canal_vente: order.canal_vente,
        workflow_status: order.workflow_status,
        statut_paiement: order.statut_paiement,
        montant_total: toNumber(order.montant_total).toFixed(2),
        montant_paye: toNumber(order.montant_paye).toFixed(2),
        solde_restant: toNumber(order.solde_restant).toFixed(2),
        vendeur: order.vendeur_id
          ? pickDisplayName(sellerMap.get(order.vendeur_id)?.display_name, order.vendeur_id)
          : "",
        date_commande: getCreatedTimestamp(order) ?? order.date_commande,
      })),
    );
  }

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Phase 1"
        title="Toutes les commandes"
        description="Vue admin avec filtres avancés, export et overrides métier sur les commandes de l’organisation."
        actions={
          <Button type="button" variant="secondary" onClick={exportFilteredOrders}>
            <FileDown className="h-4 w-4" />
            Export CSV
          </Button>
        }
      />

      {error ? (
        <AdminEmptyState title="Impossible de charger les commandes" description={error} />
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <AdminMetricCard
          label="Commandes filtrées"
          value={String(summary.count)}
          help="Volume courant selon les filtres actifs."
          icon={FolderSearch}
          tone="info"
        />
        <AdminMetricCard
          label="Montant filtré"
          value={formatCurrency(summary.revenue)}
          help="Somme du panier sur la sélection affichée."
          icon={HandCoins}
          tone="success"
        />
        <AdminMetricCard
          label="Paiements ouverts"
          value={String(summary.unpaid)}
          help="Commandes NON_PAYÉ ou PARTIEL."
          icon={ShieldAlert}
          tone="warning"
        />
        <AdminMetricCard
          label="Blocages PENDING"
          value={String(summary.blocked)}
          help="Commandes à surveiller ou réassigner."
          icon={Truck}
          tone={summary.blocked > 0 ? "danger" : "neutral"}
        />
      </div>

      <AdminSectionCard
        title="Filtres avancés"
        description="Par date, statut, vendeur, canal, paiement et recherche libre."
      >
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-6">
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Client, réf, email, téléphone…"
          />
          <Input type="date" value={dateFrom} onChange={(event) => setDateFrom(event.target.value)} />
          <Input type="date" value={dateTo} onChange={(event) => setDateTo(event.target.value)} />
          <Select
            value={workflowFilter}
            onChange={(event) =>
              setWorkflowFilter(event.target.value as (typeof WORKFLOW_OPTIONS)[number])
            }
          >
            {WORKFLOW_OPTIONS.map((value) => (
              <option key={value} value={value}>
                {value === "ALL" ? "Tous workflows" : value}
              </option>
            ))}
          </Select>
          <Select value={paymentFilter} onChange={(event) => setPaymentFilter(event.target.value)}>
            <option value="ALL">Tous paiements</option>
            {STATUT_PAIEMENT.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </Select>
          <Select value={channelFilter} onChange={(event) => setChannelFilter(event.target.value)}>
            <option value="ALL">Tous canaux</option>
            {[...CANAL_VENTE, ...channelOptions.filter((value) => !CANAL_VENTE.includes(value as never))].map(
              (value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ),
            )}
          </Select>
          <Select value={sellerFilter} onChange={(event) => setSellerFilter(event.target.value)}>
            <option value="ALL">Tous vendeurs</option>
            {sellerOptions.map((entry) => (
              <option key={entry.user_id} value={entry.user_id}>
                {pickDisplayName(entry.display_name, entry.user_id.slice(0, 8))}
              </option>
            ))}
          </Select>
        </div>
      </AdminSectionCard>

      <div className="grid gap-4 xl:grid-cols-[1.25fr_0.75fr]">
        <AdminSectionCard
          title="Résultats"
          description="Cliquez une ligne pour ouvrir la fiche admin détaillée."
        >
          {loading ? (
            <AdminEmptyState
              title="Chargement des commandes"
              description="Les résultats arrivent dans quelques instants."
            />
          ) : filteredOrders.length === 0 ? (
            <AdminEmptyState
              title="Aucune commande trouvée"
              description="Ajustez les filtres pour élargir la recherche."
            />
          ) : (
            <DataTable
              headers={[
                "Référence",
                "Client",
                "Vendeur",
                "Workflow",
                "Paiement",
                "Montant",
                "Date",
              ]}
            >
              {filteredOrders.map((order) => {
                const client = order.client_id ? clientMap.get(order.client_id) : null;
                const seller = order.vendeur_id ? sellerMap.get(order.vendeur_id) : null;

                return (
                  <tr
                    key={order.id}
                    className="cursor-pointer border-b border-zinc-100 transition hover:bg-zinc-50 dark:border-zinc-900 dark:hover:bg-zinc-900/60"
                    onClick={() => setSelectedId(order.id)}
                  >
                    <td className="py-3 pr-4 font-mono text-xs">
                      {order.ref_demande ?? order.id.slice(0, 8)}
                    </td>
                    <td className="py-3 pr-4">
                      {client?.name ?? order.client_phone ?? order.client_email ?? "Comptoir"}
                    </td>
                    <td className="py-3 pr-4">
                      {seller
                        ? pickDisplayName(seller.display_name, seller.user_id.slice(0, 8))
                        : "—"}
                    </td>
                    <td className="py-3 pr-4">
                      <StatusBadge value={order.workflow_status} />
                    </td>
                    <td className="py-3 pr-4">
                      <StatusBadge value={order.statut_paiement} />
                    </td>
                    <td className="py-3 pr-4 font-medium">{formatCurrency(order.montant_total)}</td>
                    <td className="py-3 text-zinc-500">
                      {formatDate(getCreatedTimestamp(order) ?? order.date_commande)}
                    </td>
                  </tr>
                );
              })}
            </DataTable>
          )}
        </AdminSectionCard>

        <AdminSectionCard
          title="Fiche admin"
          description="Override workflow, paiement et notes métier."
        >
          {!selectedOrder || !draft ? (
            <AdminEmptyState
              title="Sélectionnez une commande"
              description="La fiche détaillée s’ouvrira ici avec ses actions admin."
            />
          ) : (
            <div className="space-y-5">
              <div className="rounded-2xl border border-zinc-200 bg-zinc-50 px-4 py-4 dark:border-zinc-800 dark:bg-zinc-900/40">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                      {selectedOrder.ref_demande ?? selectedOrder.id.slice(0, 8)}
                    </p>
                    <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                      {selectedOrder.client_id
                        ? clientMap.get(selectedOrder.client_id)?.name
                        : selectedOrder.client_phone ?? selectedOrder.client_email ?? "Client non lié"}
                    </p>
                  </div>
                  <StatusBadge value={selectedOrder.workflow_status} />
                </div>
                <div className="mt-3 grid gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                  <p>
                    Créée le {formatDateTime(getCreatedTimestamp(selectedOrder) ?? selectedOrder.date_commande)}
                  </p>
                  <p>Montant total: {formatCurrency(selectedOrder.montant_total)}</p>
                  <p>Solde restant: {formatCurrency(selectedOrder.solde_restant)}</p>
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="workflow_status">Workflow</Label>
                  <Select
                    id="workflow_status"
                    value={draft.workflow_status}
                    onChange={(event) =>
                      selectedOrder &&
                      setDrafts((current) => ({
                        ...current,
                        [selectedOrder.id]: {
                          ...(draft ?? {
                            workflow_status: selectedOrder.workflow_status ?? "PENDING",
                            statut_paiement: selectedOrder.statut_paiement ?? "NON_PAYÉ",
                            canal_vente: selectedOrder.canal_vente ?? CANAL_VENTE[0],
                            montant_paye: toNumber(selectedOrder.montant_paye),
                            consigne: selectedOrder.consigne ?? "",
                          }),
                          workflow_status: event.target.value,
                        },
                      }))
                    }
                  >
                    {WORKFLOW_OPTIONS.filter((value) => value !== "ALL").map((value) => (
                      <option key={value} value={value}>
                        {value}
                      </option>
                    ))}
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="statut_paiement">Statut paiement</Label>
                  <Select
                    id="statut_paiement"
                    value={draft.statut_paiement}
                    onChange={(event) =>
                      selectedOrder &&
                      setDrafts((current) => ({
                        ...current,
                        [selectedOrder.id]: {
                          ...(draft ?? {
                            workflow_status: selectedOrder.workflow_status ?? "PENDING",
                            statut_paiement: selectedOrder.statut_paiement ?? "NON_PAYÉ",
                            canal_vente: selectedOrder.canal_vente ?? CANAL_VENTE[0],
                            montant_paye: toNumber(selectedOrder.montant_paye),
                            consigne: selectedOrder.consigne ?? "",
                          }),
                          statut_paiement: event.target.value,
                        },
                      }))
                    }
                  >
                    {STATUT_PAIEMENT.map((value) => (
                      <option key={value} value={value}>
                        {value}
                      </option>
                    ))}
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="canal_vente">Canal de vente</Label>
                  <Select
                    id="canal_vente"
                    value={draft.canal_vente}
                    onChange={(event) =>
                      selectedOrder &&
                      setDrafts((current) => ({
                        ...current,
                        [selectedOrder.id]: {
                          ...(draft ?? {
                            workflow_status: selectedOrder.workflow_status ?? "PENDING",
                            statut_paiement: selectedOrder.statut_paiement ?? "NON_PAYÉ",
                            canal_vente: selectedOrder.canal_vente ?? CANAL_VENTE[0],
                            montant_paye: toNumber(selectedOrder.montant_paye),
                            consigne: selectedOrder.consigne ?? "",
                          }),
                          canal_vente: event.target.value,
                        },
                      }))
                    }
                  >
                    {[...new Set([...CANAL_VENTE, ...channelOptions])].map((value) => (
                      <option key={value} value={value}>
                        {value}
                      </option>
                    ))}
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="montant_paye">Montant payé</Label>
                  <Input
                    id="montant_paye"
                    type="number"
                    min={0}
                    step={0.01}
                    value={draft.montant_paye}
                    onChange={(event) =>
                      selectedOrder &&
                      setDrafts((current) => ({
                        ...current,
                        [selectedOrder.id]: {
                          ...(draft ?? {
                            workflow_status: selectedOrder.workflow_status ?? "PENDING",
                            statut_paiement: selectedOrder.statut_paiement ?? "NON_PAYÉ",
                            canal_vente: selectedOrder.canal_vente ?? CANAL_VENTE[0],
                            montant_paye: toNumber(selectedOrder.montant_paye),
                            consigne: selectedOrder.consigne ?? "",
                          }),
                          montant_paye: Number.parseFloat(event.target.value) || 0,
                        },
                      }))
                    }
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="consigne">Notes admin / consigne</Label>
                <Textarea
                  id="consigne"
                  value={draft.consigne}
                  onChange={(event) =>
                    selectedOrder &&
                    setDrafts((current) => ({
                      ...current,
                      [selectedOrder.id]: {
                        ...(draft ?? {
                          workflow_status: selectedOrder.workflow_status ?? "PENDING",
                          statut_paiement: selectedOrder.statut_paiement ?? "NON_PAYÉ",
                          canal_vente: selectedOrder.canal_vente ?? CANAL_VENTE[0],
                          montant_paye: toNumber(selectedOrder.montant_paye),
                          consigne: selectedOrder.consigne ?? "",
                        }),
                        consigne: event.target.value,
                      },
                    }))
                  }
                />
              </div>

              {message ? <p className="text-sm text-zinc-600 dark:text-zinc-300">{message}</p> : null}

              <div className="flex flex-wrap gap-2">
                <Button type="button" onClick={() => void saveDraft()} disabled={saving}>
                  {saving ? "Enregistrement…" : "Sauvegarder"}
                </Button>
                <Button type="button" variant="secondary" onClick={() => void markPaid()} disabled={saving}>
                  Marquer payée
                </Button>
              </div>

              <div className="space-y-2 rounded-2xl border border-red-200 bg-red-50 p-4 dark:border-red-900/50 dark:bg-red-950/30">
                <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                  Limite du schéma courant
                </p>
                <p className="text-sm text-zinc-600 dark:text-zinc-300">
                  `workflow_status` ne définit pas d’état d’annulation dans `schema.sql`. Utilisez le champ
                  `consigne` ci-dessus pour tracer une demande ou un motif interne.
                </p>
              </div>

              <div className="space-y-3">
                <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">Lignes de commande</p>
                {selectedOrderLines.length === 0 ? (
                  <AdminEmptyState
                    title="Aucune ligne"
                    description="Cette commande n’a pas encore de lignes associées."
                  />
                ) : (
                  selectedOrderLines.map((line) => (
                    <div
                      key={line.id}
                      className="rounded-xl border border-zinc-200 bg-white px-3 py-3 dark:border-zinc-800 dark:bg-zinc-900/60"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                            {line.nom_produit}
                          </p>
                          <p className="text-xs text-zinc-500">{line.reference}</p>
                        </div>
                        <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                          x{line.quantity}
                        </p>
                      </div>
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
