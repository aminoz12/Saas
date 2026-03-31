"use client";

import { useState } from "react";
import { useAuth } from "@/components/providers/AuthProvider";
import { Button } from "@/components/ui/Button";
import { Card, CardDescription, CardTitle } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Label } from "@/components/ui/Label";
import { createClient } from "@/lib/supabase/client";

export default function BonDeLivraisonPage() {
  const { profile } = useAuth();
  const [orderId, setOrderId] = useState("");
  const [pdfInfo, setPdfInfo] = useState<Record<string, unknown> | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  function fetchPdfStub() {
    if (!orderId.trim()) {
      return;
    }
    setPdfInfo({
      orderId: orderId.trim(),
      message:
        "Branchez un générateur PDF (pdfkit, etc.) côté Edge Function ou client.",
      downloadUrl: `#order-${orderId.trim()}`,
    });
    setErr(null);
  }

  async function markDelivered() {
    if (!profile?.organization_id || !orderId.trim()) {
      return;
    }
    setErr(null);
    setMsg(null);
    const sb = createClient();
    const today = new Date().toISOString().slice(0, 10);
    const { error } = await sb
      .from("orders")
      .update({
        workflow_status: "DELIVERED",
        statut_livreur: "LIVRÉ",
        bl: true,
        date_bl: today,
        updated_at: new Date().toISOString(),
      })
      .eq("id", orderId.trim())
      .eq("organization_id", profile.organization_id);

    if (error) {
      setErr(error.message);
      return;
    }

    await sb
      .from("delivery_tasks")
      .update({
        workflow_status: "DELIVERED",
        updated_at: new Date().toISOString(),
      })
      .eq("order_id", orderId.trim())
      .eq("organization_id", profile.organization_id);

    setMsg("Commande marquée livrée (workflow + BL)");
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h2 className="text-xl font-semibold tracking-tight">
          Bon de livraison (BL)
        </h2>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Stub PDF + mise à jour Supabase (workflow DELIVERED).
        </p>
      </div>
      <Card>
        <CardTitle>Commande</CardTitle>
        <CardDescription>UUID de la commande à traiter.</CardDescription>
        <div className="mt-4 space-y-4">
          <div>
            <Label htmlFor="order_id">ID commande</Label>
            <Input
              id="order_id"
              value={orderId}
              onChange={(e) => setOrderId(e.target.value)}
              placeholder="UUID"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="secondary" onClick={fetchPdfStub}>
              Infos PDF (stub)
            </Button>
            <Button type="button" onClick={() => void markDelivered()}>
              Marquer livré
            </Button>
          </div>
          {msg && (
            <p className="text-sm text-emerald-700 dark:text-emerald-400">{msg}</p>
          )}
          {err && <p className="text-sm text-red-600">{err}</p>}
          {pdfInfo && (
            <pre className="max-h-64 overflow-auto rounded-lg bg-zinc-950 p-3 text-xs text-emerald-100">
              {JSON.stringify(pdfInfo, null, 2)}
            </pre>
          )}
        </div>
      </Card>
    </div>
  );
}
