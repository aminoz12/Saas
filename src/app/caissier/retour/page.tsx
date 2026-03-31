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
  order_id: string | null;
  reason: string;
  created_at: string;
};

export default function RetourPage() {
  const { profile } = useAuth();
  const [rows, setRows] = useState<Row[]>([]);
  const [orderId, setOrderId] = useState("");
  const [reason, setReason] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!profile?.organization_id) {
      return;
    }
    const sb = createClient();
    const { data } = await sb
      .from("sales_returns")
      .select("id,order_id,reason,created_at")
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
    const { error } = await sb.from("sales_returns").insert({
      organization_id: profile.organization_id,
      order_id: orderId.trim() || null,
      reason: reason.trim(),
    });
    if (error) {
      setErr(error.message);
      return;
    }
    setMsg("Retour enregistré");
    setOrderId("");
    setReason("");
    await load();
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h2 className="text-xl font-semibold tracking-tight">Retour client</h2>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Création d&apos;un retour lié ou non à une commande.
        </p>
      </div>
      <Card>
        <CardTitle>Nouveau retour</CardTitle>
        <CardDescription>Motif obligatoire.</CardDescription>
        <form onSubmit={submit} className="mt-4 space-y-4">
          <div>
            <Label htmlFor="order_id">ID commande (optionnel)</Label>
            <Input
              id="order_id"
              value={orderId}
              onChange={(e) => setOrderId(e.target.value)}
              placeholder="UUID"
            />
          </div>
          <div>
            <Label htmlFor="reason">Motif</Label>
            <Input
              id="reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              required
            />
          </div>
          {msg && (
            <p className="text-sm text-emerald-700 dark:text-emerald-400">{msg}</p>
          )}
          {err && <p className="text-sm text-red-600">{err}</p>}
          <Button type="submit">Enregistrer</Button>
        </form>
      </Card>
      <Card>
        <CardTitle>Historique</CardTitle>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-zinc-200 text-xs uppercase text-zinc-500 dark:border-zinc-800">
                <th className="py-2 pr-4">Commande</th>
                <th className="py-2 pr-4">Motif</th>
                <th className="py-2">Date</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr
                  key={r.id}
                  className="border-b border-zinc-100 dark:border-zinc-900"
                >
                  <td className="py-2 pr-4 font-mono text-xs">
                    {r.order_id ?? "—"}
                  </td>
                  <td className="py-2 pr-4">{r.reason}</td>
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
