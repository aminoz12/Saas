"use client";

import { useEffect, useMemo, useState } from "react";
import { KeyRound, ShieldCheck, UserCog, Users } from "lucide-react";
import {
  AdminEmptyState,
  AdminMetricCard,
  AdminPageHeader,
  AdminSectionCard,
  DataTable,
  StatusBadge,
} from "@/components/admin/AdminPrimitives";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import { Select } from "@/components/ui/Select";
import { useAuth } from "@/components/providers/AuthProvider";
import { createClient } from "@/lib/supabase/client";
import {
  formatDateTime,
  getCreatedTimestamp,
  getUpdatedTimestamp,
  pickDisplayName,
} from "@/lib/admin/format";
import type { AdminOrderRow, AdminProfileRow } from "@/lib/admin/types";

type UserDraft = {
  display_name: string;
  role: string;
};

export default function AdminUsersPage() {
  const { profile } = useAuth();
  const organizationId = profile?.organization_id;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [profiles, setProfiles] = useState<AdminProfileRow[]>([]);
  const [orders, setOrders] = useState<AdminOrderRow[]>([]);
  const [roleFilter, setRoleFilter] = useState("ALL");
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, UserDraft>>({});
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!organizationId) {
      return;
    }

    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);
      const sb = createClient();
      const [profilesResult, ordersResult] = await Promise.all([
        sb
          .from("profiles")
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

      if (profilesResult.error || ordersResult.error) {
        setError(profilesResult.error?.message ?? ordersResult.error?.message ?? "Erreur inconnue");
        setLoading(false);
        return;
      }

      const loadedProfiles = (profilesResult.data ?? []) as AdminProfileRow[];
      setProfiles(loadedProfiles);
      setOrders((ordersResult.data ?? []) as AdminOrderRow[]);

      const first = loadedProfiles[0];
      setSelectedId((current) => current ?? first?.user_id ?? null);
      setLoading(false);
    }

    void load();

    return () => {
      cancelled = true;
    };
  }, [organizationId]);

  const filteredProfiles = useMemo(() => {
    const query = search.trim().toLowerCase();

      return profiles.filter((row) => {
        if (roleFilter !== "ALL" && row.role !== roleFilter) {
          return false;
        }

      if (!query) {
        return true;
      }

      return (
        (row.display_name ?? "").toLowerCase().includes(query) ||
        row.user_id.toLowerCase().includes(query)
      );
    });
  }, [profiles, roleFilter, search]);

  const selectedProfile = useMemo(
    () =>
      filteredProfiles.find((row) => row.user_id === selectedId) ??
      profiles.find((row) => row.user_id === selectedId) ??
      null,
    [filteredProfiles, profiles, selectedId],
  );
  const draft = selectedProfile
    ? drafts[selectedProfile.user_id] ?? {
        display_name: selectedProfile.display_name ?? "",
        role: selectedProfile.role,
      }
    : null;

  const counts = useMemo(
    () => ({
      total: profiles.length,
      admins: profiles.filter((row) => row.role === "ADMIN").length,
      cashiers: profiles.filter((row) => row.role === "CAISSIER").length,
      delivery: profiles.filter((row) => row.role === "LIVREUR").length,
    }),
    [profiles],
  );

  const auditTrail = useMemo(() => {
    if (!selectedProfile) {
      return [];
    }

    return orders
      .filter((order) => order.vendeur_id === selectedProfile.user_id)
      .sort((left, right) => {
        const leftDate = new Date(getUpdatedTimestamp(left) ?? getCreatedTimestamp(left) ?? 0).getTime();
        const rightDate = new Date(getUpdatedTimestamp(right) ?? getCreatedTimestamp(right) ?? 0).getTime();
        return rightDate - leftDate;
      })
      .slice(0, 6);
  }, [orders, selectedProfile]);

  async function saveProfile() {
    if (!selectedProfile || !draft) {
      return;
    }

    setSaving(true);
    setMessage(null);
    const sb = createClient();
    const nextDisplayName =
      draft.display_name.trim() ||
      selectedProfile.display_name?.trim() ||
      selectedProfile.user_id.slice(0, 8);
    const payload: Record<string, unknown> = {
      display_name: nextDisplayName,
      role: draft.role,
    };

    const { error: updateError } = await sb
      .from("profiles")
      .update(payload)
      .eq("user_id", selectedProfile.user_id);

    if (updateError) {
      setMessage(updateError.message);
      setSaving(false);
      return;
    }

    setProfiles((current) =>
      current.map((row) =>
        row.user_id === selectedProfile.user_id
          ? {
              ...row,
              display_name: nextDisplayName,
              role: draft.role,
            }
          : row,
      ),
    );
    setMessage("Profil administrateur mis à jour.");
    setSaving(false);
  }

  return (
    <div className="space-y-6">
      <AdminPageHeader
        eyebrow="Phase 1"
        title="Gestion utilisateurs"
        description="Filtrez les profils, ajustez `display_name` et `role` dans `profiles`, puis consultez un audit opérationnel basique basé sur les commandes."
        actions={
          <Badge variant="info" className="px-3 py-1.5">
            Schéma courant: profils publics éditables dans `profiles`
          </Badge>
        }
      />

      {error ? (
        <AdminEmptyState title="Impossible de charger les utilisateurs" description={error} />
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <AdminMetricCard
          label="Utilisateurs visibles"
          value={String(counts.total)}
          help="Profils trouvés dans l’organisation courante."
          icon={Users}
          tone="info"
        />
        <AdminMetricCard
          label="Admins"
          value={String(counts.admins)}
          help="Comptes avec privilèges complets."
          icon={ShieldCheck}
          tone="success"
        />
        <AdminMetricCard
          label="Caissiers"
          value={String(counts.cashiers)}
          help="Utilisateurs dédiés à la prise de commande."
          icon={UserCog}
          tone="warning"
        />
        <AdminMetricCard
          label="Livreurs"
          value={String(counts.delivery)}
          help="Profils logistiques présents dans l’organisation."
          icon={KeyRound}
          tone="neutral"
        />
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.2fr_0.8fr]">
        <AdminSectionCard
          title="Liste des profils"
          description="Filtrage rapide par rôle et recherche par nom ou identifiant."
        >
          <div className="mb-4 grid gap-3 md:grid-cols-[1fr_220px]">
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Nom ou user_id"
            />
            <Select value={roleFilter} onChange={(event) => setRoleFilter(event.target.value)}>
              <option value="ALL">Tous les rôles</option>
              <option value="ADMIN">Admins</option>
              <option value="CAISSIER">Caissiers</option>
              <option value="LIVREUR">Livreurs</option>
            </Select>
          </div>

          {loading ? (
            <AdminEmptyState
              title="Chargement des profils"
              description="La liste utilisateur arrive dans quelques instants."
            />
          ) : filteredProfiles.length === 0 ? (
            <AdminEmptyState
              title="Aucun profil trouvé"
              description="Ajustez vos filtres ou vérifiez que la table `profiles` contient bien les utilisateurs."
            />
          ) : (
            <DataTable headers={["Nom", "Rôle", "Créé le", "Mis à jour"]}>
              {filteredProfiles.map((row) => (
                <tr
                  key={row.user_id}
                  className="cursor-pointer border-b border-zinc-100 transition hover:bg-zinc-50 dark:border-zinc-900 dark:hover:bg-zinc-900/60"
                  onClick={() => setSelectedId(row.user_id)}
                >
                  <td className="py-3 pr-4">
                    <div>
                      <p className="font-medium text-zinc-900 dark:text-zinc-100">
                        {pickDisplayName(row.display_name, row.user_id.slice(0, 8))}
                      </p>
                      <p className="text-xs text-zinc-500">{row.user_id}</p>
                    </div>
                  </td>
                  <td className="py-3 pr-4">
                    <StatusBadge value={row.role} />
                  </td>
                  <td className="py-3 text-zinc-500">{formatDateTime(getCreatedTimestamp(row))}</td>
                  <td className="py-3 text-zinc-500">{formatDateTime(getUpdatedTimestamp(row))}</td>
                </tr>
              ))}
            </DataTable>
          )}
        </AdminSectionCard>

        <AdminSectionCard
          title="Édition rapide"
          description="Mise à jour directe du rôle et du nom visible."
        >
          {!selectedProfile || !draft ? (
            <AdminEmptyState
              title="Sélectionnez un profil"
              description="Choisissez un utilisateur dans la liste pour ouvrir sa fiche."
            />
          ) : (
            <div className="space-y-4">
              <div className="rounded-2xl border border-zinc-200 bg-zinc-50 px-4 py-4 dark:border-zinc-800 dark:bg-zinc-900/40">
                <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                  {pickDisplayName(selectedProfile.display_name, selectedProfile.user_id.slice(0, 8))}
                </p>
                <p className="mt-1 text-xs text-zinc-500">{selectedProfile.user_id}</p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="display_name">Nom affiché</Label>
                <Input
                  id="display_name"
                  value={draft.display_name}
                  onChange={(event) =>
                    selectedProfile &&
                    setDrafts((current) => ({
                      ...current,
                      [selectedProfile.user_id]: {
                        ...(draft ?? {
                          display_name: selectedProfile.display_name ?? "",
                          role: selectedProfile.role,
                        }),
                        display_name: event.target.value,
                      },
                    }))
                  }
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="role">Rôle</Label>
                <Select
                  id="role"
                  value={draft.role}
                  onChange={(event) =>
                    selectedProfile &&
                    setDrafts((current) => ({
                      ...current,
                      [selectedProfile.user_id]: {
                        ...(draft ?? {
                          display_name: selectedProfile.display_name ?? "",
                          role: selectedProfile.role,
                        }),
                        role: event.target.value,
                      },
                    }))
                  }
                >
                  <option value="ADMIN">ADMIN</option>
                  <option value="CAISSIER">CAISSIER</option>
                  <option value="LIVREUR">LIVREUR</option>
                </Select>
              </div>

              <div className="rounded-xl border border-dashed border-zinc-300 px-3 py-3 text-sm text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                Le schéma courant ne définit ni email de profil, ni activation logicielle, ni reset password
                côté table `profiles`. Cette fiche reste donc concentrée sur `display_name` et `role`.
              </div>

              {message ? (
                <p className="text-sm text-zinc-600 dark:text-zinc-300">{message}</p>
              ) : null}

              <div className="flex flex-wrap gap-2">
                <Button type="button" onClick={() => void saveProfile()} disabled={saving}>
                  {saving ? "Enregistrement…" : "Enregistrer"}
                </Button>
                <Button type="button" variant="secondary" disabled>
                  Reset password
                </Button>
              </div>
            </div>
          )}
        </AdminSectionCard>
      </div>

      <div className="grid gap-4 xl:grid-cols-[0.9fr_1.1fr]">
        <AdminSectionCard
          title="Création / invitation"
          description="Le schéma public courant expose les profils applicatifs, pas la création du compte d’authentification."
        >
          <AdminEmptyState
            title="Création non branchée dans ce schéma"
            description="Cette page édite les lignes existantes de `profiles`. La création sécurisée d’un compte complet reste à implémenter côté serveur."
          />
        </AdminSectionCard>

        <AdminSectionCard
          title="Audit trail basique"
          description="Dernières commandes liées à l’utilisateur sélectionné."
        >
          {!selectedProfile ? (
            <AdminEmptyState
              title="Aucun utilisateur sélectionné"
              description="Choisissez un profil pour afficher ses actions récentes."
            />
          ) : auditTrail.length === 0 ? (
            <AdminEmptyState
              title="Pas d’action récente"
              description="Aucune commande n’a été trouvée pour ce profil."
            />
          ) : (
            <div className="space-y-3">
              {auditTrail.map((entry) => (
                <div
                  key={entry.id}
                  className="rounded-2xl border border-zinc-200 bg-white px-4 py-4 dark:border-zinc-800 dark:bg-zinc-900/60"
                >
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                      Commande {entry.ref_demande ?? entry.id.slice(0, 8)}
                    </p>
                    <StatusBadge value={entry.workflow_status} />
                  </div>
                  <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">
                    Créée / mise à jour le{" "}
                    {formatDateTime(getUpdatedTimestamp(entry) ?? getCreatedTimestamp(entry))}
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
