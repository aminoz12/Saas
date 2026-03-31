"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/components/providers/AuthProvider";
import { Button } from "@/components/ui/Button";
import { Card, CardDescription, CardTitle } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import { createClient } from "@/lib/supabase/client";

type Row = {
  id: string;
  reference: string;
  received: boolean;
  received_at: string | null;
};

export default function ReceptionCommandesPage() {
  const { profile } = useAuth();
  const [rows, setRows] = useState<Row[]>([]);
  const [ref, setRef] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!profile?.organization_id) {
      return;
    }
    const sb = createClient();
    const { data } = await sb
      .from("supplier_receptions")
      .select("id,reference,received,received_at")
      .eq("organization_id", profile.organization_id)
      .order("created_at", { ascending: false });
    setRows((data ?? []) as Row[]);
  }, [profile?.organization_id]);

  useEffect(() => {
    void load();
  }, [load]);

  async function mark(received: boolean) {
    if (!profile?.organization_id || !ref.trim()) {
      return;
    }
    setErr(null);
    setMsg(null);
    const sb = createClient();
    const { error } = await sb.from("supplier_receptions").upsert(
      {
        organization_id: profile.organization_id,
        reference: ref.trim(),
        received,
        received_at: received ? new Date().toISOString() : null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "organization_id,reference" },
    );
    if (error) {
      setErr(error.message);
      return;
    }
    setMsg(received ? "Réception enregistrée" : "Réception annulée");
    setRef("");
    await load();
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h2 className="text-xl font-semibold tracking-tight">
          Réception des commandes
        </h2>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Suivi fournisseur — statut reçu / non reçu.
        </p>
      </div>
      <Card>
        <CardTitle>Nouvelle mise à jour</CardTitle>
        <CardDescription>Référence bon de commande fournisseur.</CardDescription>
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <Label htmlFor="ref">Référence</Label>
            <Input
              id="ref"
              value={ref}
              onChange={(e) => setRef(e.target.value)}
              placeholder="BC-2026-00001"
            />
          </div>
          <div className="flex gap-2">
            <Button type="button" onClick={() => mark(true)}>
              Marquer reçu
            </Button>
            <Button type="button" variant="secondary" onClick={() => mark(false)}>
              Non reçu
            </Button>
          </div>
        </div>
        {msg && (
          <p className="mt-3 text-sm text-emerald-700 dark:text-emerald-400">
            {msg}
          </p>
        )}
        {err && <p className="mt-3 text-sm text-red-600">{err}</p>}
      </Card>
      <Card>
        <CardTitle>Historique</CardTitle>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-zinc-200 text-xs uppercase text-zinc-500 dark:border-zinc-800">
                <th className="py-2 pr-4">Référence</th>
                <th className="py-2 pr-4">Statut</th>
                <th className="py-2">Date</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr
                  key={r.id}
                  className="border-b border-zinc-100 dark:border-zinc-900"
                >
                  <td className="py-2 pr-4 font-mono">{r.reference}</td>
                  <td className="py-2 pr-4">
                    {r.received ? "Reçu" : "En attente"}
                  </td>
                  <td className="py-2 text-zinc-500">
                    {r.received_at
                      ? new Date(r.received_at).toLocaleString()
                      : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
