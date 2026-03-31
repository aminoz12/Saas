"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "@/components/providers/AuthProvider";
import { Card, CardDescription, CardTitle } from "@/components/ui/Card";
import { createClient } from "@/lib/supabase/client";

export default function CaissierDashboardPage() {
  const { profile } = useAuth();
  const [count, setCount] = useState<number | null>(null);

  useEffect(() => {
    if (!profile?.organization_id) {
      return;
    }
    const sb = createClient();
    (async () => {
      const { count: c, error } = await sb
        .from("orders")
        .select("*", { count: "exact", head: true })
        .eq("organization_id", profile.organization_id);
      setCount(error ? null : c ?? 0);
    })();
  }, [profile?.organization_id]);

  const tiles = [
    {
      href: "/caissier/nouvelle-commande",
      title: "Nouvelle commande",
      desc: "Création guidée multi-sections (cœur métier).",
    },
    {
      href: "/caissier/commandes",
      title: "Toutes les commandes",
      desc: "Voir, filtrer, consulter détails et traiter les remboursements.",
    },
    {
      href: "/caissier/retour-au-stock",
      title: "Retour au stock",
      desc: "Ajustement des quantités par SKU.",
    },
    {
      href: "/caissier/reception-commandes",
      title: "Réception",
      desc: "Marquer les réceptions fournisseur.",
    },
    {
      href: "/caissier/devis",
      title: "Devis",
      desc: "Proposition puis conversion commande.",
    },
  ];

  return (
    <div className="space-y-8">
      <Card>
        <CardTitle>Vue d&apos;ensemble</CardTitle>
        <CardDescription>
          Commandes (votre magasin) :{" "}
          <span className="font-mono font-semibold text-zinc-900 dark:text-zinc-100">
            {count === null ? "—" : count}
          </span>
        </CardDescription>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {tiles.map((t) => (
          <Link key={t.href} href={t.href}>
            <Card className="h-full transition hover:border-emerald-300 hover:shadow-md dark:hover:border-emerald-800">
              <CardTitle className="text-base">{t.title}</CardTitle>
              <CardDescription>{t.desc}</CardDescription>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
