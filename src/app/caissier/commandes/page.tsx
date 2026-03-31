"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "@/components/providers/AuthProvider";
import { Button } from "@/components/ui/Button";
import { Card, CardDescription, CardTitle } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import { createClient } from "@/lib/supabase/client";
import { CANAL_VENTE, STATUT_LIVREUR, STATUT_PAIEMENT } from "@/lib/constants/enums";

type OrderRow = {
  id: string;
  ref_demande: string;
  date_commande: string;
  canal_vente?: string | null;
  workflow_status: string;
  statut_paiement: string;
  montant_total: string;
  montant_paye: string;
  avance_payee?: string | null;
  solde_restant: string;
  client_id: string | null;
  client_name?: string | null;
  client_phone: string;
  client_email: string | null;
  vehicle_model: string | null;
  immatriculation: string | null;
  envoyer_au_livreur?: boolean | null;
  date_envoi?: string | null;
  statut_livreur?: string | null;
  consigne?: string | null;
  bl?: boolean | null;
  date_bl?: string | null;
  vendeur_id: string;
  created_at: string | null;
};

type EditOrderDraft = {
  date_commande: string;
  canal_vente: string;
  client_id: string;
  client_phone: string;
  client_email: string;
  immatriculation: string;
  vehicle_model: string;
  statut_paiement: string;
  montant_paye: number;
  avance_payee: number;
  envoyer_au_livreur: boolean;
  date_envoi: string;
  statut_livreur: string;
  consigne: string;
  bl: boolean;
  date_bl: string;
  workflow_status: string;
};

type OrderLine = {
  id: string;
  nom_produit: string;
  reference: string;
  quantity: number;
  prix_vente_unitaire: string;
  supplier_id?: string | null;
  a_commander_pour_livreur?: boolean;
  depuis_magasin?: boolean;
};

type SupplierRow = { id: string; name: string };

const WORKFLOW_FILTERS = ["ALL", "PENDING", "TO_COLLECT", "IN_TRANSIT", "DELIVERED"] as const;

export default function CommandesPage() {
  const { profile } = useAuth();
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [search, setSearch] = useState("");
  const [workflowFilter, setWorkflowFilter] = useState<(typeof WORKFLOW_FILTERS)[number]>("ALL");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedOrder, setSelectedOrder] = useState<OrderRow | null>(null);
  const [lines, setLines] = useState<OrderLine[]>([]);
  const [lineEdits, setLineEdits] = useState<Record<string, OrderLine>>({});
  const [suppliers, setSuppliers] = useState<SupplierRow[]>([]);
  const [lineModeSupported, setLineModeSupported] = useState(true);
  const [loadingLines, setLoadingLines] = useState(false);
  const [refundReason, setRefundReason] = useState("Retour client");
  const [refundAmount, setRefundAmount] = useState(0);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [editSaving, setEditSaving] = useState(false);
  const [edit, setEdit] = useState<EditOrderDraft | null>(null);

  function orderDate(o: OrderRow) {
    return o.created_at ?? o.date_commande;
  }

  const loadOrders = useCallback(async () => {
    if (!profile?.organization_id) return;
    setLoading(true);
    setError(null);
    const sb = createClient();
    const baseSelect =
      "id,ref_demande,date_commande,workflow_status,statut_paiement,montant_total,montant_paye,solde_restant,client_id,client_phone,client_email,vehicle_model,immatriculation,vendeur_id,clients(name)";

    const { data: dataWithCreatedAt, error: fetchErr } = await sb
      .from("orders")
      .select(
        `${baseSelect},created_at`,
      )
      .eq("organization_id", profile.organization_id)
      .order("created_at", { ascending: false });

    let data = dataWithCreatedAt;
    if (fetchErr) {
      // Legacy schema fallback: some existing DBs do not have orders.created_at.
      if (fetchErr.message.includes("orders.created_at does not exist")) {
        const { data: dataFallback, error: fallbackErr } = await sb
          .from("orders")
          .select(baseSelect)
          .eq("organization_id", profile.organization_id)
          .order("date_commande", { ascending: false });
        if (fallbackErr) {
          setError(fallbackErr.message);
          setLoading(false);
          return;
        }
        data = (dataFallback ?? []).map((o) => ({ ...o, created_at: null }));
      } else {
        setError(fetchErr.message);
        setLoading(false);
        return;
      }
    }

    const mapped = (data ?? []).map((o) => ({
      ...o,
      client_name:
        o.clients && typeof o.clients === "object" && "name" in o.clients
          ? String((o.clients as { name?: string | null }).name ?? "")
          : null,
    })) as unknown as OrderRow[];

    setOrders(mapped);
    setLoading(false);
  }, [profile?.organization_id]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  useEffect(() => {
    if (!profile?.organization_id) return;
    const sb = createClient();
    void (async () => {
      const { data } = await sb
        .from("suppliers")
        .select("id,name")
        .eq("organization_id", profile.organization_id)
        .order("name");
      setSuppliers((data ?? []) as SupplierRow[]);
    })();
  }, [profile?.organization_id]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (workflowFilter !== "ALL" && o.workflow_status !== workflowFilter) {
        return false;
      }
      if (!q) return true;
      return (
        o.ref_demande.toLowerCase().includes(q) ||
        (o.client_name ?? "").toLowerCase().includes(q) ||
        (o.client_phone ?? "").toLowerCase().includes(q) ||
        (o.immatriculation ?? "").toLowerCase().includes(q)
      );
    });
  }, [orders, search, workflowFilter]);

  async function openDetails(order: OrderRow, opts?: { openEdit?: boolean }) {
    if (!profile?.organization_id) return;
    setSelectedOrder(order);
    setActionMessage(null);
    setRefundAmount(Number(order.solde_restant) || 0);
    setEditOpen(Boolean(opts?.openEdit));
    setEdit(null);
    setLoadingLines(true);
    const sb = createClient();

    // Fetch full order row (works with legacy schemas: no need to enumerate columns).
    const { data: full, error: fullErr } = await sb
      .from("orders")
      .select("*")
      .eq("organization_id", profile.organization_id)
      .eq("id", order.id)
      .maybeSingle();
    if (fullErr) {
      setActionMessage(`Erreur commande: ${fullErr.message}`);
    } else if (full) {
      const merged = { ...order, ...(full as Record<string, unknown>) } as unknown as OrderRow;
      setSelectedOrder(merged);
      setEdit({
        date_commande: String(merged.date_commande ?? "").slice(0, 10),
        canal_vente: String(merged.canal_vente ?? "MAGASIN"),
        client_id: merged.client_id ?? "",
        client_phone: merged.client_phone ?? "",
        client_email: merged.client_email ?? "",
        immatriculation: merged.immatriculation ?? "",
        vehicle_model: merged.vehicle_model ?? "",
        statut_paiement: String(merged.statut_paiement ?? "NON_PAYÉ"),
        montant_paye: parseFloat(String(merged.montant_paye ?? "0")) || 0,
        avance_payee: parseFloat(String(merged.avance_payee ?? "0")) || 0,
        envoyer_au_livreur: Boolean(merged.envoyer_au_livreur),
        date_envoi: merged.date_envoi ? String(merged.date_envoi).slice(0, 10) : "",
        statut_livreur: String(merged.statut_livreur ?? "EN_ATTENTE"),
        consigne: merged.consigne ?? "",
        bl: Boolean(merged.bl),
        date_bl: merged.date_bl ? String(merged.date_bl).slice(0, 10) : "",
        workflow_status: String(merged.workflow_status ?? "PENDING"),
      });
      if (opts?.openEdit) {
        setEditOpen(true);
      }
    }

    const { data: dataWithModes, error: lineErr } = await sb
      .from("order_lines")
      .select(
        "id,nom_produit,reference,quantity,prix_vente_unitaire,supplier_id,a_commander_pour_livreur,depuis_magasin",
      )
      .eq("organization_id", profile.organization_id)
      .eq("order_id", order.id)
      .order("id", { ascending: true });
    let loaded: OrderLine[] = [];
    if (lineErr) {
      if (
        lineErr.message.includes("order_lines.depuis_magasin does not exist") ||
        lineErr.message.includes("order_lines.a_commander_pour_livreur does not exist")
      ) {
        setLineModeSupported(false);
        const { data: basicData, error: basicErr } = await sb
          .from("order_lines")
          .select("id,nom_produit,reference,quantity,prix_vente_unitaire,supplier_id")
          .eq("organization_id", profile.organization_id)
          .eq("order_id", order.id)
          .order("id", { ascending: true });
        if (basicErr) {
          setActionMessage(`Erreur lignes: ${basicErr.message}`);
          setLines([]);
          setLoadingLines(false);
          return;
        }
        loaded = ((basicData ?? []) as OrderLine[]).map((l) => ({
          ...l,
          a_commander_pour_livreur: false,
          depuis_magasin: false,
        }));
      } else {
        setActionMessage(`Erreur lignes: ${lineErr.message}`);
        setLines([]);
        setLoadingLines(false);
        return;
      }
    } else {
      setLineModeSupported(true);
      loaded = (dataWithModes ?? []) as OrderLine[];
    }

    setLines(loaded);
    const edits: Record<string, OrderLine> = {};
    loaded.forEach((l) => {
      edits[l.id] = { ...l };
    });
    setLineEdits(edits);
    setLoadingLines(false);
  }

  async function saveLineModesCore(opts?: { silentSuccess?: boolean }) {
    if (!profile?.organization_id || !selectedOrder) return;
    if (!lineModeSupported) {
      setActionMessage(
        "Votre base n'a pas encore les colonnes 'depuis_magasin' / 'a_commander_pour_livreur'. Exécutez supabase/schema.sql puis réessayez.",
      );
      return;
    }
    const sb = createClient();
    for (const line of lines) {
      const e = lineEdits[line.id];
      if (!e) continue;
      const patch = {
        depuis_magasin: Boolean(e.depuis_magasin),
        a_commander_pour_livreur: Boolean(e.a_commander_pour_livreur),
        supplier_id:
          e.depuis_magasin || !e.supplier_id || e.supplier_id.trim() === ""
            ? null
            : e.supplier_id,
      };
      const { error: upErr } = await sb
        .from("order_lines")
        .update(patch)
        .eq("organization_id", profile.organization_id)
        .eq("order_id", selectedOrder.id)
        .eq("id", line.id);
      if (upErr) {
        setActionMessage(`Erreur ligne ${line.reference}: ${upErr.message}`);
        return false;
      }
    }
    if (!opts?.silentSuccess) {
      setActionMessage("Modes des lignes mis à jour (magasin / fournisseur).");
    }
    await openDetails(selectedOrder, { openEdit: true });
    return true;
  }

  async function saveLineModes() {
    await saveLineModesCore();
  }

  function stripMissingColumnFromError(message: string): string | null {
    // Examples:
    // - Could not find the 'updated_at' column of 'orders' in the schema cache
    // - column orders.created_at does not exist
    const m1 = message.match(/Could not find the '([^']+)' column of 'orders'/i);
    if (m1?.[1]) return m1[1];
    const m2 = message.match(/column\\s+orders\\.([a-zA-Z0-9_]+)\\s+does not exist/i);
    if (m2?.[1]) return m2[1];
    return null;
  }

  async function saveEdits() {
    if (!profile?.organization_id || !selectedOrder || !edit) return;
    setEditSaving(true);
    setActionMessage(null);
    const sb = createClient();

    // Build patch (nulls for empty optional fields).
    const patch: Record<string, unknown> = {
      date_commande: edit.date_commande,
      canal_vente: edit.canal_vente,
      client_id: edit.client_id.trim() || null,
      client_phone: edit.client_phone,
      client_email: edit.client_email.trim() || null,
      immatriculation: edit.immatriculation.trim() || null,
      vehicle_model: edit.vehicle_model.trim() || null,
      statut_paiement: edit.statut_paiement,
      montant_paye: edit.montant_paye,
      avance_payee: edit.avance_payee,
      envoyer_au_livreur: edit.envoyer_au_livreur,
      date_envoi: edit.date_envoi ? new Date(edit.date_envoi).toISOString() : null,
      statut_livreur: edit.statut_livreur,
      consigne: edit.consigne.trim() || null,
      bl: edit.bl,
      date_bl: edit.date_bl || null,
      workflow_status: edit.workflow_status,
    };

    // Retry while removing missing columns for legacy schemas.
    const removed: string[] = [];
    for (let attempt = 0; attempt < 6; attempt += 1) {
      const { error: upErr } = await sb
        .from("orders")
        .update(patch)
        .eq("id", selectedOrder.id)
        .eq("organization_id", profile.organization_id);
      if (!upErr) {
        setActionMessage(
          removed.length
            ? `Commande mise à jour (colonnes ignorées car absentes: ${removed.join(", ")}).`
            : "Commande mise à jour.",
        );
        await saveLineModesCore({ silentSuccess: true });
        setEditOpen(false);
        await loadOrders();
        // refresh selected row
        await openDetails(selectedOrder);
        setEditSaving(false);
        return;
      }
      const missing = stripMissingColumnFromError(upErr.message);
      if (missing && missing in patch) {
        delete patch[missing];
        removed.push(missing);
        continue;
      }
      setActionMessage(upErr.message);
      setEditSaving(false);
      return;
    }

    setActionMessage("Impossible de sauvegarder (trop de colonnes manquantes).");
    setEditSaving(false);
  }

  async function updateWorkflow(status: "PENDING" | "TO_COLLECT" | "IN_TRANSIT" | "DELIVERED") {
    if (!profile?.organization_id || !selectedOrder) return;
    const sb = createClient();
    const { error: firstErr } = await sb
      .from("orders")
      .update({ workflow_status: status })
      .eq("id", selectedOrder.id)
      .eq("organization_id", profile.organization_id);

    if (firstErr) {
      // Stale schema cache on Supabase can still mention updated_at; retry clean once.
      if (firstErr.message.includes("updated_at")) {
        const { error: retryErr } = await sb
          .from("orders")
          .update({ workflow_status: status })
          .eq("id", selectedOrder.id)
          .eq("organization_id", profile.organization_id);
        if (retryErr) {
          setActionMessage(retryErr.message);
          return;
        }
      } else {
        setActionMessage(firstErr.message);
        return;
      }
    }
    setActionMessage(`Statut mis à jour: ${status}`);
    await loadOrders();
    setSelectedOrder((prev) => (prev ? { ...prev, workflow_status: status } : prev));
  }

  async function refundOrder() {
    if (!profile?.organization_id || !selectedOrder) return;
    const sb = createClient();

    const { error: returnErr } = await sb.from("sales_returns").insert({
      organization_id: profile.organization_id,
      order_id: selectedOrder.id,
      reason: refundReason.trim() || "Retour client",
    });

    if (returnErr) {
      setActionMessage(`Erreur retour: ${returnErr.message}`);
      return;
    }

    if (selectedOrder.client_id && refundAmount > 0) {
      const { error: creditErr } = await sb.from("credit_notes").insert({
        organization_id: profile.organization_id,
        client_id: selectedOrder.client_id,
        amount: refundAmount,
        order_id: selectedOrder.id,
      });
      if (creditErr) {
        setActionMessage(`Retour créé, mais erreur avoir: ${creditErr.message}`);
        return;
      }
    }

    setActionMessage("Remboursement enregistré (retour + avoir si montant > 0).");
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div>
        <h2 className="text-xl font-semibold tracking-tight">Toutes les commandes</h2>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Rechercher, consulter les informations, modifier le workflow et traiter un remboursement.
        </p>
      </div>

      <Card>
        <CardTitle>Filtres</CardTitle>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <Label htmlFor="search">Recherche</Label>
            <Input
              id="search"
              placeholder="Réf, client, téléphone, immatriculation"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div>
            <Label htmlFor="wf">Workflow</Label>
            <select
              id="wf"
              value={workflowFilter}
              onChange={(e) =>
                setWorkflowFilter(e.target.value as (typeof WORKFLOW_FILTERS)[number])
              }
              className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 shadow-sm dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
            >
              {WORKFLOW_FILTERS.map((wf) => (
                <option key={wf} value={wf}>
                  {wf === "ALL" ? "Tous" : wf}
                </option>
              ))}
            </select>
          </div>
        </div>
      </Card>

      <Card>
        <div className="flex items-center justify-between">
          <CardTitle>Commandes ({filtered.length})</CardTitle>
          <Button variant="secondary" onClick={() => void loadOrders()} disabled={loading}>
            Rafraîchir
          </Button>
        </div>
        <CardDescription>Triées de la plus récente à la plus ancienne.</CardDescription>
        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-zinc-200 text-xs uppercase text-zinc-500 dark:border-zinc-800">
                <th className="py-2 pr-4">Réf</th>
                <th className="py-2 pr-4">Client</th>
                <th className="py-2 pr-4">Montant</th>
                <th className="py-2 pr-4">Paiement</th>
                <th className="py-2 pr-4">Workflow</th>
                <th className="py-2 pr-4">Date</th>
                <th className="py-2">Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((o) => (
                <tr key={o.id} className="border-b border-zinc-100 dark:border-zinc-900">
                  <td className="py-2 pr-4 font-mono text-xs">{o.ref_demande}</td>
                  <td className="py-2 pr-4">{o.client_name || o.client_phone}</td>
                  <td className="py-2 pr-4 font-mono">{o.montant_total}</td>
                  <td className="py-2 pr-4">
                    <span className="rounded bg-zinc-100 px-2 py-0.5 text-xs dark:bg-zinc-800">
                      {o.statut_paiement}
                    </span>
                  </td>
                  <td className="py-2 pr-4">
                    <span className="rounded bg-blue-50 px-2 py-0.5 text-xs text-blue-700 dark:bg-blue-950/40 dark:text-blue-200">
                      {o.workflow_status}
                    </span>
                  </td>
                  <td className="py-2 pr-4 text-zinc-500">
                    {new Date(orderDate(o)).toLocaleString()}
                  </td>
                  <td className="py-2">
                    <Button variant="secondary" onClick={() => void openDetails(o)}>
                      Voir
                    </Button>
                    <Button
                      className="ml-2"
                      onClick={() => void openDetails(o, { openEdit: true })}
                    >
                      Éditer
                    </Button>
                  </td>
                </tr>
              ))}
              {!loading && filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-4 text-center text-zinc-500">
                    Aucune commande trouvée.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {selectedOrder && (
        <Card>
          <CardTitle>Détails — {selectedOrder.ref_demande}</CardTitle>
          <CardDescription>
            {selectedOrder.client_name || "Client non lié"} • {selectedOrder.client_phone} •{" "}
            {selectedOrder.immatriculation || "Immatriculation non renseignée"}
          </CardDescription>

          <div className="mt-4 grid gap-2 text-sm text-zinc-700 dark:text-zinc-300 sm:grid-cols-2">
            <p>Modele: {selectedOrder.vehicle_model || "—"}</p>
            <p>Email: {selectedOrder.client_email || "—"}</p>
            <p>Total: {selectedOrder.montant_total}</p>
            <p>Reste: {selectedOrder.solde_restant}</p>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <Button
              variant="secondary"
              onClick={() => setEditOpen((v) => !v)}
              disabled={!edit}
            >
              {editOpen ? "Fermer édition" : "Modifier toutes les infos"}
            </Button>
          </div>

          {editOpen && edit && (
            <div className="mt-4 rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
              <h3 className="text-sm font-semibold">Édition commande</h3>
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                <div>
                  <Label>Date commande</Label>
                  <Input
                    type="date"
                    value={edit.date_commande}
                    onChange={(e) =>
                      setEdit((p) => (p ? { ...p, date_commande: e.target.value } : p))
                    }
                  />
                </div>
                <div>
                  <Label>Canal vente</Label>
                  <select
                    value={edit.canal_vente}
                    onChange={(e) =>
                      setEdit((p) => (p ? { ...p, canal_vente: e.target.value } : p))
                    }
                    className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 shadow-sm dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                  >
                    {CANAL_VENTE.map((v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <Label>Workflow</Label>
                  <select
                    value={edit.workflow_status}
                    onChange={(e) =>
                      setEdit((p) => (p ? { ...p, workflow_status: e.target.value } : p))
                    }
                    className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 shadow-sm dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                  >
                    {WORKFLOW_FILTERS.filter((w) => w !== "ALL").map((w) => (
                      <option key={w} value={w}>
                        {w}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <Label>Téléphone client</Label>
                  <Input
                    value={edit.client_phone}
                    onChange={(e) =>
                      setEdit((p) => (p ? { ...p, client_phone: e.target.value } : p))
                    }
                  />
                </div>
                <div>
                  <Label>Email client</Label>
                  <Input
                    value={edit.client_email}
                    onChange={(e) =>
                      setEdit((p) => (p ? { ...p, client_email: e.target.value } : p))
                    }
                  />
                </div>

                <div>
                  <Label>Immatriculation</Label>
                  <Input
                    value={edit.immatriculation}
                    onChange={(e) =>
                      setEdit((p) => (p ? { ...p, immatriculation: e.target.value } : p))
                    }
                  />
                </div>
                <div>
                  <Label>Modèle véhicule</Label>
                  <Input
                    value={edit.vehicle_model}
                    onChange={(e) =>
                      setEdit((p) => (p ? { ...p, vehicle_model: e.target.value } : p))
                    }
                  />
                </div>
                <div>
                  <Label>Client UUID (optionnel)</Label>
                  <Input
                    value={edit.client_id}
                    onChange={(e) =>
                      setEdit((p) => (p ? { ...p, client_id: e.target.value } : p))
                    }
                    placeholder="UUID"
                  />
                </div>

                <div>
                  <Label>Statut paiement</Label>
                  <select
                    value={edit.statut_paiement}
                    onChange={(e) =>
                      setEdit((p) => (p ? { ...p, statut_paiement: e.target.value } : p))
                    }
                    className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 shadow-sm dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                  >
                    {STATUT_PAIEMENT.map((v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <Label>Montant payé</Label>
                  <Input
                    type="number"
                    step={0.01}
                    min={0}
                    value={edit.montant_paye}
                    onChange={(e) =>
                      setEdit((p) =>
                        p ? { ...p, montant_paye: parseFloat(e.target.value) || 0 } : p,
                      )
                    }
                  />
                </div>
                <div>
                  <Label>Avance payée</Label>
                  <Input
                    type="number"
                    step={0.01}
                    min={0}
                    value={edit.avance_payee}
                    onChange={(e) =>
                      setEdit((p) =>
                        p ? { ...p, avance_payee: parseFloat(e.target.value) || 0 } : p,
                      )
                    }
                  />
                </div>

                <div className="sm:col-span-3 flex flex-wrap items-center gap-6">
                  <label className="flex cursor-pointer items-center gap-2 text-sm text-zinc-700 dark:text-zinc-200">
                    <input
                      type="checkbox"
                      className="h-4 w-4 rounded border-zinc-300 text-blue-600 focus:ring-blue-500"
                      checked={edit.envoyer_au_livreur}
                      onChange={(e) =>
                        setEdit((p) => (p ? { ...p, envoyer_au_livreur: e.target.checked } : p))
                      }
                    />
                    Envoyer au livreur
                  </label>
                  <label className="flex cursor-pointer items-center gap-2 text-sm text-zinc-700 dark:text-zinc-200">
                    <input
                      type="checkbox"
                      className="h-4 w-4 rounded border-zinc-300 text-blue-600 focus:ring-blue-500"
                      checked={edit.bl}
                      onChange={(e) =>
                        setEdit((p) => (p ? { ...p, bl: e.target.checked } : p))
                      }
                    />
                    Bon de livraison (BL)
                  </label>
                </div>

                <div>
                  <Label>Date envoi (optionnel)</Label>
                  <Input
                    type="date"
                    value={edit.date_envoi}
                    onChange={(e) =>
                      setEdit((p) => (p ? { ...p, date_envoi: e.target.value } : p))
                    }
                  />
                </div>
                <div>
                  <Label>Statut livreur</Label>
                  <select
                    value={edit.statut_livreur}
                    onChange={(e) =>
                      setEdit((p) => (p ? { ...p, statut_livreur: e.target.value } : p))
                    }
                    className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 shadow-sm dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                  >
                    {STATUT_LIVREUR.map((v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <Label>Date BL (optionnel)</Label>
                  <Input
                    type="date"
                    value={edit.date_bl}
                    onChange={(e) =>
                      setEdit((p) => (p ? { ...p, date_bl: e.target.value } : p))
                    }
                  />
                </div>

                <div className="sm:col-span-3">
                  <Label>Consigne</Label>
                  <Input
                    value={edit.consigne}
                    onChange={(e) =>
                      setEdit((p) => (p ? { ...p, consigne: e.target.value } : p))
                    }
                  />
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                <Button onClick={() => void saveEdits()} disabled={editSaving}>
                  {editSaving ? "Enregistrement…" : "Enregistrer modifications"}
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => {
                    setEditOpen(false);
                  }}
                  disabled={editSaving}
                >
                  Annuler
                </Button>
              </div>
            </div>
          )}

          <div className="mt-4 flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => void updateWorkflow("PENDING")}>
              Mettre PENDING
            </Button>
            <Button variant="secondary" onClick={() => void updateWorkflow("TO_COLLECT")}>
              Mettre TO_COLLECT
            </Button>
            <Button variant="secondary" onClick={() => void updateWorkflow("IN_TRANSIT")}>
              Mettre IN_TRANSIT
            </Button>
            <Button onClick={() => void updateWorkflow("DELIVERED")}>Marquer DELIVERED</Button>
          </div>

          <div className="mt-6 rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
            <h3 className="text-sm font-semibold">Remboursement</h3>
            <p className="mt-1 text-xs text-zinc-500">
              Crée un retour ({`sales_returns`}) et un avoir ({`credit_notes`}) si montant &gt; 0.
            </p>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <Label htmlFor="refund_reason">Motif</Label>
                <Input
                  id="refund_reason"
                  value={refundReason}
                  onChange={(e) => setRefundReason(e.target.value)}
                />
              </div>
              <div>
                <Label htmlFor="refund_amount">Montant avoir</Label>
                <Input
                  id="refund_amount"
                  type="number"
                  min={0}
                  step={0.01}
                  value={refundAmount}
                  onChange={(e) => setRefundAmount(parseFloat(e.target.value) || 0)}
                />
              </div>
            </div>
            <div className="mt-3">
              <Button variant="danger" onClick={() => void refundOrder()}>
                Enregistrer remboursement
              </Button>
            </div>
          </div>

          <div className="mt-6">
            <h3 className="text-sm font-semibold">Lignes de commande</h3>
            {loadingLines ? (
              <p className="mt-2 text-sm text-zinc-500">Chargement des lignes…</p>
            ) : (
              <div className="mt-2 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-zinc-200 text-xs uppercase text-zinc-500 dark:border-zinc-800">
                      <th className="py-2 pr-4">Produit</th>
                      <th className="py-2 pr-4">Référence</th>
                      <th className="py-2 pr-4">Qté</th>
                      {editOpen && (
                        <>
                          <th className="py-2 pr-4">Depuis magasin</th>
                          <th className="py-2 pr-4">À commander</th>
                          <th className="py-2 pr-4">Fournisseur</th>
                        </>
                      )}
                      <th className="py-2">PU vente</th>
                    </tr>
                  </thead>
                  <tbody>
                    {lines.map((l) => (
                      <tr key={l.id} className="border-b border-zinc-100 dark:border-zinc-900">
                        <td className="py-2 pr-4">{l.nom_produit}</td>
                        <td className="py-2 pr-4 font-mono text-xs">{l.reference}</td>
                        <td className="py-2 pr-4">{l.quantity}</td>
                        {editOpen && (
                          <>
                            <td className="py-2 pr-4">
                              <input
                                type="checkbox"
                                checked={Boolean(lineEdits[l.id]?.depuis_magasin)}
                                onChange={(e) =>
                                  setLineEdits((prev) => ({
                                    ...prev,
                                    [l.id]: {
                                      ...prev[l.id],
                                      depuis_magasin: e.target.checked,
                                      supplier_id: e.target.checked ? null : prev[l.id]?.supplier_id,
                                      a_commander_pour_livreur: e.target.checked
                                        ? false
                                        : prev[l.id]?.a_commander_pour_livreur,
                                    },
                                  }))
                                }
                              />
                            </td>
                            <td className="py-2 pr-4">
                              <input
                                type="checkbox"
                                checked={Boolean(lineEdits[l.id]?.a_commander_pour_livreur)}
                                onChange={(e) =>
                                  setLineEdits((prev) => ({
                                    ...prev,
                                    [l.id]: {
                                      ...prev[l.id],
                                      a_commander_pour_livreur: e.target.checked,
                                      depuis_magasin: e.target.checked
                                        ? false
                                        : prev[l.id]?.depuis_magasin,
                                    },
                                  }))
                                }
                              />
                            </td>
                            <td className="py-2 pr-4">
                              <select
                                value={lineEdits[l.id]?.supplier_id ?? ""}
                                onChange={(e) =>
                                  setLineEdits((prev) => ({
                                    ...prev,
                                    [l.id]: { ...prev[l.id], supplier_id: e.target.value || null },
                                  }))
                                }
                                disabled={Boolean(lineEdits[l.id]?.depuis_magasin)}
                                className="w-full rounded-lg border border-zinc-300 bg-white px-2 py-1 text-xs text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                              >
                                <option value="">—</option>
                                {suppliers.map((s) => (
                                  <option key={s.id} value={s.id}>
                                    {s.name}
                                  </option>
                                ))}
                              </select>
                            </td>
                          </>
                        )}
                        <td className="py-2">{l.prix_vente_unitaire}</td>
                      </tr>
                    ))}
                    {lines.length === 0 && (
                      <tr>
                        <td colSpan={editOpen ? 7 : 4} className="py-3 text-center text-zinc-500">
                          Aucune ligne.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
                {!lineModeSupported && (
                  <p className="mt-3 rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                    Édition des modes indisponible: colonnes manquantes dans{" "}
                    <code>order_lines</code>. Exécutez <code>supabase/schema.sql</code>.
                  </p>
                )}
                {editOpen && lines.length > 0 && (
                  <div className="mt-3">
                    <Button
                      variant="secondary"
                      onClick={() => void saveLineModes()}
                      disabled={!lineModeSupported}
                    >
                      Enregistrer modes des lignes
                    </Button>
                  </div>
                )}
              </div>
            )}
          </div>

          {actionMessage && <p className="mt-4 text-sm text-blue-700 dark:text-blue-300">{actionMessage}</p>}
        </Card>
      )}
    </div>
  );
}

