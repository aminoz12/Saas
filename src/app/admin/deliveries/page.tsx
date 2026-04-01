"use client";

import { useEffect, useMemo, useState } from "react";
import { Bike, CheckCircle2, Clock3, Truck } from "lucide-react";
import {
  AdminEmptyState,
  AdminMetricCard,
  AdminPageHeader,
  AdminSectionCard,
  StatusBadge,
} from "@/components/admin/AdminPrimitives";
import { Button } from "@/components/ui/Button";
import { Label } from "@/components/ui/Label";
import { Select } from "@/components/ui/Select";
import { createClient } from "@/lib/supabase/client";
import { useAuth } from "@/components/providers/AuthProvider";
import {
  formatDateTime,
  getCreatedTimestamp,
  getUpdatedTimestamp,
  pickDisplayName,
} from "@/lib/admin/format";
import type {
  AdminDeliveryTaskRow,
  AdminOrderRow,
  AdminProfileRow,
} from "@/lib/admin/types";

const DELIVERY_COLUMNS = ["TO_COLLECT", "IN_TRANSIT", "DELIVERED"] as const;

export default function AdminDeliveriesPage() {
  const { profile } = useAuth();
  const organizationId = profile?.organization_id;
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [tasks, setTasks] = useState<AdminDeliveryTaskRow[]>([]);
  const [orders, setOrders] = useState<AdminOrderRow[]>([]);
  const [drivers, setDrivers] = useState<AdminProfileRow[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [driverDrafts, setDriverDrafts] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!organizationId) {
      return;
    }

    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);
      const sb = createClient();
      const [tasksResult, ordersResult, profilesResult] = await Promise.all([
        sb.from("delivery_tasks").select("*").eq("organization_id", organizationId),
        sb.from("orders").select("*").eq("organization_id", organizationId),
        sb
          .from("profiles")
          .select("*")
          .eq("organization_id", organizationId)
          .eq("role", "LIVREUR"),
      ]);

      if (cancelled) {
        return;
      }

      if (tasksResult.error || ordersResult.error || profilesResult.error) {
        setError(
          tasksResult.error?.message ??
            ordersResult.error?.message ??
            profilesResult.error?.message ??
            "Erreur inconnue",
        );
        setLoading(false);
        return;
      }

      const loadedTasks = (tasksResult.data ?? []) as AdminDeliveryTaskRow[];
      setTasks(loadedTasks);
      setOrders((ordersResult.data ?? []) as AdminOrderRow[]);
      setDrivers((profilesResult.data ?? []) as AdminProfileRow[]);
      setSelectedId((current) => current ?? loadedTasks[0]?.id ?? null);
      setLoading(false);
    }

    void load();

    return () => {
      cancelled = true;
    };
  }, [organizationId]);

  const orderMap = useMemo(
    () => new Map(orders.map((order) => [order.id, order])),
    [orders],
  );
  const driverMap = useMemo(
    () => new Map(drivers.map((driver) => [driver.user_id, driver])),
    [drivers],
  );

  const selectedTask =
    tasks.find((task) => task.id === selectedId) ?? tasks[0] ?? null;
  const selectedDriverId = selectedTask
    ? driverDrafts[selectedTask.id] ?? selectedTask.assigned_livreur_id ?? ""
    : "";

  const tasksByStatus = useMemo(
    () =>
      Object.fromEntries(
        DELIVERY_COLUMNS.map((status) => [
          status,
          tasks.filter((task) => task.workflow_status === status),
        ]),
      ) as Record<(typeof DELIVERY_COLUMNS)[number], AdminDeliveryTaskRow[]>,
    [tasks],
  );

  async function assignDriver() {
    if (!selectedTask) {
      return;
    }

    setSaving(true);
    setMessage(null);
    const sb = createClient();
    const { error: updateError } = await sb
      .from("delivery_tasks")
      .update({ assigned_livreur_id: selectedDriverId || null })
      .eq("id", selectedTask.id);

    if (updateError) {
      setMessage(updateError.message);
      setSaving(false);
      return;
    }

    setTasks((current) =>
      current.map((task) =>
        task.id === selectedTask.id
          ? { ...task, assigned_livreur_id: selectedDriverId || null }
          : task,
      ),
    );
    setMessage("Affectation mise à jour.");
    setSaving(false);
  }

  async function moveStatus(nextStatus: (typeof DELIVERY_COLUMNS)[number]) {
    if (!selectedTask) {
      return;
    }

    setSaving(true);
    setMessage(null);
    const sb = createClient();
    const now = new Date().toISOString();
    const { error: taskError } = await sb
      .from("delivery_tasks")
      .update({ workflow_status: nextStatus, updatedAt: now })
      .eq("id", selectedTask.id);

    if (taskError) {
      setMessage(taskError.message);
      setSaving(false);
      return;
    }

    const order = orderMap.get(selectedTask.order_id);
    if (order) {
      await sb
        .from("orders")
        .update({
          workflow_status: nextStatus,
          statut_livreur:
            nextStatus === "DELIVERED"
              ? "LIVRÉ"
              : nextStatus === "IN_TRANSIT"
                ? "EN_COURS"
                : "EN_ATTENTE",
        })
        .eq("id", order.id);
    }

    setTasks((current) =>
      current.map((task) =>
        task.id === selectedTask.id
          ? { ...task, workflow_status: nextStatus, updatedAt: now }
          : task,
      ),
    );
    setMessage("Statut livraison mis à jour.");
    setSaving(false);
  }

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Phase 3 ready"
        title="Livraisons (vue admin)"
        description="Kanban de suivi, contrôle de statut et préparation de l’affectation livreur."
      />

      {error ? (
        <AdminEmptyState title="Impossible de charger les livraisons" description={error} />
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <AdminMetricCard
          label="Tâches livraison"
          value={String(tasks.length)}
          help="Total des enregistrements `delivery_tasks`."
          icon={Truck}
          tone="info"
        />
        <AdminMetricCard
          label="À collecter"
          value={String(tasksByStatus.TO_COLLECT?.length ?? 0)}
          help="Prêtes pour préparation ou ramassage."
          icon={Clock3}
          tone="warning"
        />
        <AdminMetricCard
          label="En transit"
          value={String(tasksByStatus.IN_TRANSIT?.length ?? 0)}
          help="Livraisons en cours sur le terrain."
          icon={Bike}
          tone="success"
        />
        <AdminMetricCard
          label="Livrées"
          value={String(tasksByStatus.DELIVERED?.length ?? 0)}
          help="Terminées avec succès."
          icon={CheckCircle2}
          tone="neutral"
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.15fr_0.85fr]">
        <AdminSectionCard
          title="Kanban livraisons"
          description="Visualisation des tâches par statut."
        >
          {loading ? (
            <AdminEmptyState title="Chargement des livraisons" description="Le kanban se prépare." />
          ) : tasks.length === 0 ? (
            <AdminEmptyState
              title="Aucune tâche livraison"
              description="Les commandes envoyées au livreur remonteront ici."
            />
          ) : (
            <div className="grid gap-4 xl:grid-cols-3">
              {DELIVERY_COLUMNS.map((column) => (
                <div
                  key={column}
                  className="rounded-2xl border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-900/40"
                >
                  <div className="mb-3 flex items-center justify-between">
                    <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">{column}</p>
                    <StatusBadge value={String(tasksByStatus[column]?.length ?? 0)} />
                  </div>
                  <div className="space-y-3">
                    {tasksByStatus[column]?.length ? (
                      tasksByStatus[column].map((task) => {
                        const order = orderMap.get(task.order_id);
                        const driver = task.assigned_livreur_id
                          ? driverMap.get(task.assigned_livreur_id)
                          : null;

                        return (
                          <button
                            key={task.id}
                            type="button"
                            onClick={() => setSelectedId(task.id)}
                            className="w-full rounded-2xl border border-zinc-200 bg-white px-4 py-4 text-left transition hover:border-blue-300 dark:border-zinc-800 dark:bg-zinc-950/70 dark:hover:border-emerald-700"
                          >
                            <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                              {order?.ref_demande ?? task.order_id.slice(0, 8)}
                            </p>
                            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                              {order?.client_phone ?? order?.client_email ?? "Client non renseigné"}
                            </p>
                            <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">
                              Livreur:{" "}
                              {driver
                                ? pickDisplayName(driver.display_name, driver.user_id.slice(0, 8))
                                : "Non assigné"}
                            </p>
                          </button>
                        );
                      })
                    ) : (
                      <AdminEmptyState
                        title="Aucune carte"
                        description="Cette colonne est vide pour le moment."
                      />
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </AdminSectionCard>

        <AdminSectionCard
          title="Pilotage de la tâche"
          description="Affectation livreur et évolution du statut."
        >
          {!selectedTask ? (
            <AdminEmptyState
              title="Sélectionnez une tâche"
              description="Choisissez une carte du kanban pour gérer son affectation."
            />
          ) : (
            <div className="space-y-4">
              <div className="rounded-2xl border border-zinc-200 bg-zinc-50 px-4 py-4 dark:border-zinc-800 dark:bg-zinc-900/40">
                <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  {orderMap.get(selectedTask.order_id)?.ref_demande ?? selectedTask.order_id.slice(0, 8)}
                </p>
                <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                  Dernière mise à jour{" "}
                  {formatDateTime(getUpdatedTimestamp(selectedTask) ?? getCreatedTimestamp(selectedTask))}
                </p>
                <div className="mt-3">
                  <StatusBadge value={selectedTask.workflow_status} />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="assigned_livreur_id">Livreur assigné</Label>
                <Select
                  id="assigned_livreur_id"
                  value={selectedDriverId}
                  onChange={(event) => {
                    if (!selectedTask) {
                      return;
                    }
                    setDriverDrafts((current) => ({
                      ...current,
                      [selectedTask.id]: event.target.value,
                    }));
                  }}
                >
                  <option value="">Non assigné</option>
                  {drivers.map((driver) => (
                    <option key={driver.user_id} value={driver.user_id}>
                      {pickDisplayName(driver.display_name, driver.user_id.slice(0, 8))}
                    </option>
                  ))}
                </Select>
                <Button type="button" variant="secondary" onClick={() => void assignDriver()} disabled={saving}>
                  Sauvegarder l’affectation
                </Button>
              </div>

              {message ? <p className="text-sm text-zinc-600 dark:text-zinc-300">{message}</p> : null}

              <div className="grid gap-2 sm:grid-cols-3">
                {DELIVERY_COLUMNS.map((column) => (
                  <Button
                    key={column}
                    type="button"
                    variant={selectedTask.workflow_status === column ? "primary" : "secondary"}
                    onClick={() => void moveStatus(column)}
                    disabled={saving}
                  >
                    {column}
                  </Button>
                ))}
              </div>

              <div className="rounded-2xl border border-dashed border-zinc-300 px-4 py-4 text-sm text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                Les KPI livreurs sont exploitables dès que `assigned_livreur_id` est renseigné sur les
                tâches. La page peut alors agréger le volume livré par profil.
              </div>
            </div>
          )}
        </AdminSectionCard>
      </div>
    </div>
  );
}
