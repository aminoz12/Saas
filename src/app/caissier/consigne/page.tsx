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
  client_id: string;
  description: string;
  quantity: number;
  status: string;
  created_at: string;
};

export default function ConsignePage() {
  const { profile } = useAuth();
  const [rows, setRows] = useState<Row[]>([]);
  const [clientId, setClientId] = useState("");
  const [description, setDescription] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!profile?.organization_id) {
      return;
    }
    const sb = createClient();
    const { data } = await sb
      .from("consignment_entries")
      .select("id,client_id,description,quantity,status,created_at")
      .eq("organization_id", profile.organization_id)
      .order("created_at", { ascending: false });
    setRows((data ?? []) as Row[]);
  }, [profile?.organization_id]);

  useEffect(() => {
    void load();
  }, [load]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!profile?.organization_id) {
      return;
    }
    setErr(null);
    setMsg(null);
    const sb = createClient();
    const { error } = await sb.from("consignment_entries").insert({
      organization_id: profile.organization_id,
      client_id: clientId.trim(),
      description: description.trim(),
      quantity,
    });
    if (error) {
      setErr(error.message);
      return;
    }
    setMsg("Consigne enregistrée");
    setClientId("");
    setDescription("");
    setQuantity(1);
    await load();
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h2 className="text-xl font-semibold tracking-tight">Consigne</h2>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Suivi des pièces en consignation par client.
        </p>
      </div>
      <Card>
        <CardTitle>Nouvelle entrée</CardTitle>
        <CardDescription>UUID client requis.</CardDescription>
        <form onSubmit={submit} className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Label htmlFor="client_id">Client UUID</Label>
            <Input
              id="client_id"
              value={clientId}
              onChange={(e) => setClientId(e.target.value)}
              required
            />
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="description">Description</Label>
            <Input
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
            />
          </div>
          <div>
            <Label htmlFor="quantity">Quantité</Label>
            <Input
              id="quantity"
              type="number"
              min={1}
              step={1}
              value={quantity}
              onChange={(e) => setQuantity(parseInt(e.target.value, 10) || 1)}
            />
          </div>
          {msg && (
            <p className="sm:col-span-2 text-sm text-emerald-700 dark:text-emerald-400">
              {msg}
            </p>
          )}
          {err && (
            <p className="sm:col-span-2 text-sm text-red-600">{err}</p>
          )}
          <div>
            <Button type="submit">Enregistrer</Button>
          </div>
        </form>
      </Card>
      <Card>
        <CardTitle>Liste</CardTitle>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-zinc-200 text-xs uppercase text-zinc-500 dark:border-zinc-800">
                <th className="py-2 pr-4">Client</th>
                <th className="py-2 pr-4">Description</th>
                <th className="py-2 pr-4">Qté</th>
                <th className="py-2">Statut</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr
                  key={r.id}
                  className="border-b border-zinc-100 dark:border-zinc-900"
                >
                  <td className="py-2 pr-4 font-mono text-xs">{r.client_id}</td>
                  <td className="py-2 pr-4">{r.description}</td>
                  <td className="py-2 pr-4">{r.quantity}</td>
                  <td className="py-2">{r.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
