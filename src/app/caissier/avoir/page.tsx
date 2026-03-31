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
  amount: string;
  order_id: string | null;
  created_at: string;
};

export default function AvoirPage() {
  const { profile } = useAuth();
  const [rows, setRows] = useState<Row[]>([]);
  const [clientId, setClientId] = useState("");
  const [amount, setAmount] = useState(0);
  const [orderId, setOrderId] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!profile?.organization_id) {
      return;
    }
    const sb = createClient();
    const { data } = await sb
      .from("credit_notes")
      .select("id,client_id,amount,order_id,created_at")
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
    const { error } = await sb.from("credit_notes").insert({
      organization_id: profile.organization_id,
      client_id: clientId.trim(),
      amount,
      order_id: orderId.trim() || null,
    });
    if (error) {
      setErr(error.message);
      return;
    }
    setMsg("Avoir enregistré");
    setClientId("");
    setOrderId("");
    setAmount(0);
    await load();
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h2 className="text-xl font-semibold tracking-tight">Avoir</h2>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Crédit client — UUID client requis.
        </p>
      </div>
      <Card>
        <CardTitle>Nouvel avoir</CardTitle>
        <CardDescription>Montant en devise principale.</CardDescription>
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
          <div>
            <Label htmlFor="amount">Montant</Label>
            <Input
              id="amount"
              type="number"
              min={0.01}
              step={0.01}
              value={amount}
              onChange={(e) => setAmount(parseFloat(e.target.value) || 0)}
              required
            />
          </div>
          <div>
            <Label htmlFor="order_id">Commande UUID (optionnel)</Label>
            <Input
              id="order_id"
              value={orderId}
              onChange={(e) => setOrderId(e.target.value)}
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
        <CardTitle>Historique</CardTitle>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-zinc-200 text-xs uppercase text-zinc-500 dark:border-zinc-800">
                <th className="py-2 pr-4">Client</th>
                <th className="py-2 pr-4">Montant</th>
                <th className="py-2">Date</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr
                  key={r.id}
                  className="border-b border-zinc-100 dark:border-zinc-900"
                >
                  <td className="py-2 pr-4 font-mono text-xs">{r.client_id}</td>
                  <td className="py-2 pr-4 font-mono">{r.amount}</td>
                  <td className="py-2 text-zinc-500">
                    {new Date(r.created_at).toLocaleString()}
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
