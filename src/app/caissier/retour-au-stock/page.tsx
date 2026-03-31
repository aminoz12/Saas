"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/components/providers/AuthProvider";
import { Button } from "@/components/ui/Button";
import { Card, CardDescription, CardTitle } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import { createClient } from "@/lib/supabase/client";

type StockRow = {
  id: string;
  sku: string;
  name: string;
  quantity_on_hand: number;
};

type PendingLine = {
  id: string;
  order_id: string;
  reference: string;
  nom_produit: string;
  quantity: number;
  orders?: { ref_demande?: string | null } | null;
};

export default function RetourAuStockPage() {
  const { profile } = useAuth();
  const [rows, setRows] = useState<StockRow[]>([]);
  const [pendingLines, setPendingLines] = useState<PendingLine[]>([]);
  const [sku, setSku] = useState("");
  const [name, setName] = useState("");
  const [delta, setDelta] = useState(1);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const load = async () => {
    if (!profile?.organization_id) {
      return;
    }
    const sb = createClient();
    const { data } = await sb
      .from("stock_items")
      .select("id,sku,name,quantity_on_hand")
      .eq("organization_id", profile.organization_id)
      .order("sku");
    setRows((data ?? []) as StockRow[]);

    const { data: pending } = await sb
      .from("order_lines")
      .select("id,order_id,reference,nom_produit,quantity,orders(ref_demande)")
      .eq("organization_id", profile.organization_id)
      .eq("depuis_magasin", true)
      .eq("retour_stock_fait", false)
      .order("id", { ascending: false });
    setPendingLines((pending ?? []) as PendingLine[]);
  };

  useEffect(() => {
    void load();
  }, [profile?.organization_id]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!profile?.organization_id) {
      return;
    }
    setErr(null);
    setMsg(null);
    const sb = createClient();
    const org = profile.organization_id;
    const { data: existing } = await sb
      .from("stock_items")
      .select("id,quantity_on_hand")
      .eq("organization_id", org)
      .eq("sku", sku.trim())
      .maybeSingle();

    if (existing) {
      const { error } = await sb
        .from("stock_items")
        .update({
          quantity_on_hand: existing.quantity_on_hand + delta,
        })
        .eq("id", existing.id);
      if (error) {
        setErr(error.message);
        return;
      }
    } else {
      if (!name.trim()) {
        setErr("Article inconnu : indiquez un nom pour créer la ligne.");
        return;
      }
      const { error } = await sb.from("stock_items").insert({
        organization_id: org,
        sku: sku.trim(),
        name: name.trim(),
        quantity_on_hand: delta,
      });
      if (error) {
        setErr(error.message);
        return;
      }
    }
    setMsg("Stock mis à jour");
    setSku("");
    setName("");
    setDelta(1);
    await load();
  }

  async function markReturned(line: PendingLine) {
    if (!profile?.organization_id) {
      return;
    }
    setErr(null);
    setMsg(null);
    const sb = createClient();
    const org = profile.organization_id;

    const { data: existing } = await sb
      .from("stock_items")
      .select("id,quantity_on_hand")
      .eq("organization_id", org)
      .eq("sku", line.reference)
      .maybeSingle();

    if (existing) {
      const { error: upErr } = await sb
        .from("stock_items")
        .update({ quantity_on_hand: existing.quantity_on_hand + line.quantity })
        .eq("id", existing.id);
      if (upErr) {
        setErr(upErr.message);
        return;
      }
    } else {
      const { error: insErr } = await sb.from("stock_items").insert({
        organization_id: org,
        sku: line.reference,
        name: line.nom_produit,
        quantity_on_hand: line.quantity,
      });
      if (insErr) {
        setErr(insErr.message);
        return;
      }
    }

    const { error: lineErr } = await sb
      .from("order_lines")
      .update({ retour_stock_fait: true })
      .eq("id", line.id)
      .eq("organization_id", org);
    if (lineErr) {
      setErr(lineErr.message);
      return;
    }

    setMsg(`Produit ${line.reference} marqué retourné au stock.`);
    await load();
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h2 className="text-xl font-semibold tracking-tight">Retour au stock</h2>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Ajustement rapide par SKU (création si inconnu + nom fourni).
        </p>
      </div>
      <Card>
        <CardTitle>Ajustement</CardTitle>
        <CardDescription>
          Quantité positive = entrée, négative = sortie.
        </CardDescription>
        <form onSubmit={submit} className="mt-4 grid gap-4 sm:grid-cols-2">
          {msg && (
            <p className="sm:col-span-2 text-sm text-emerald-700 dark:text-emerald-400">
              {msg}
            </p>
          )}
          {err && (
            <p className="sm:col-span-2 text-sm text-red-600">{err}</p>
          )}
          <div>
            <Label htmlFor="sku">SKU</Label>
            <Input
              id="sku"
              value={sku}
              onChange={(e) => setSku(e.target.value)}
              required
            />
          </div>
          <div>
            <Label htmlFor="name">Nom (si nouveau)</Label>
            <Input
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Optionnel si SKU existe"
            />
          </div>
          <div>
            <Label htmlFor="delta">Variation</Label>
            <Input
              id="delta"
              type="number"
              value={delta}
              onChange={(e) => setDelta(parseInt(e.target.value, 10) || 0)}
              required
            />
          </div>
          <div className="flex items-end">
            <Button type="submit" className="w-full sm:w-auto">
              Appliquer
            </Button>
          </div>
        </form>
      </Card>
      <Card>
        <CardTitle>Depuis magasin - à retourner</CardTitle>
        <CardDescription>
          Lignes cochées “Depuis magasin” qui doivent revenir en stock.
        </CardDescription>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-zinc-200 text-xs uppercase text-zinc-500 dark:border-zinc-800">
                <th className="py-2 pr-4">Commande</th>
                <th className="py-2 pr-4">Référence</th>
                <th className="py-2 pr-4">Produit</th>
                <th className="py-2 pr-4">Qté</th>
                <th className="py-2">Action</th>
              </tr>
            </thead>
            <tbody>
              {pendingLines.map((l) => (
                <tr
                  key={l.id}
                  className="border-b border-zinc-100 dark:border-zinc-900"
                >
                  <td className="py-2 pr-4 font-mono text-xs">
                    {l.orders?.ref_demande ?? l.order_id}
                  </td>
                  <td className="py-2 pr-4 font-mono">{l.reference}</td>
                  <td className="py-2 pr-4">{l.nom_produit}</td>
                  <td className="py-2 pr-4">{l.quantity}</td>
                  <td className="py-2">
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => void markReturned(l)}
                    >
                      Marquer retourné
                    </Button>
                  </td>
                </tr>
              ))}
              {pendingLines.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-3 text-center text-zinc-500">
                    Rien en attente.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Card>
        <CardTitle>Inventaire</CardTitle>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-zinc-200 text-xs uppercase text-zinc-500 dark:border-zinc-800">
                <th className="py-2 pr-4">SKU</th>
                <th className="py-2 pr-4">Nom</th>
                <th className="py-2">Qté</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr
                  key={r.id}
                  className="border-b border-zinc-100 dark:border-zinc-900"
                >
                  <td className="py-2 pr-4 font-mono">{r.sku}</td>
                  <td className="py-2 pr-4">{r.name}</td>
                  <td className="py-2">{r.quantity_on_hand}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
