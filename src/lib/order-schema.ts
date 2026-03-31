import { z } from "zod";
import {
  CANAL_VENTE,
  STATUT_LIVREUR,
  STATUT_PAIEMENT,
} from "@/lib/constants/enums";

const uuidOrEmpty = z.union([z.string().uuid(), z.literal("")]);

const lineSchema = z.object({
  nom_produit: z.string().min(1, "Nom produit requis"),
  reference: z.string().min(1, "Référence requise"),
  fournisseur_id: uuidOrEmpty.optional(),
  quantity: z.coerce
    .number()
    .refine((n) => Number.isInteger(n) && n > 0, "Quantité > 0"),
  a_commander_pour_livreur: z.boolean(),
  depuis_magasin: z.boolean(),
  prix_achat_unitaire: z.coerce.number().positive("Prix achat > 0"),
  prix_vente_unitaire: z.coerce.number().positive("Prix vente > 0"),
});

export const orderFormSchema = z.object({
  date_commande: z.string().min(1),
  ref_demande: z.string().optional(),
  canal_vente: z.enum(CANAL_VENTE),
  client_id: uuidOrEmpty.optional(),
  client_phone: z.string().min(5, "Téléphone requis"),
  client_email: z.union([z.string().email(), z.literal("")]).optional(),
  immatriculation: z.string().optional(),
  vehicle_model: z.string().optional(),
  lines: z.array(lineSchema).min(1, "Au moins une ligne produit"),
  devis: z.boolean(),
  statut_paiement: z.enum(STATUT_PAIEMENT),
  montant_paye: z.coerce.number().min(0),
  avance_payee: z.coerce.number().min(0),
  envoyer_au_livreur: z.boolean(),
  date_envoi: z.string().optional(),
  statut_livreur: z.enum(STATUT_LIVREUR),
  consigne: z.string().optional(),
  bl: z.boolean(),
  date_bl: z.string().optional(),
});

export type OrderFormValues = z.infer<typeof orderFormSchema>;

export function defaultOrderLine(): OrderFormValues["lines"][number] {
  return {
    nom_produit: "",
    reference: "",
    fournisseur_id: "",
    quantity: 1,
    a_commander_pour_livreur: false,
    depuis_magasin: false,
    prix_achat_unitaire: 0.01,
    prix_vente_unitaire: 0.01,
  };
}

export function defaultOrderValues(): OrderFormValues {
  const today = new Date().toISOString().slice(0, 10);
  return {
    date_commande: today,
    ref_demande: "",
    canal_vente: "MAGASIN",
    client_id: "",
    client_phone: "",
    client_email: "",
    immatriculation: "",
    vehicle_model: "",
    lines: [defaultOrderLine()],
    devis: false,
    statut_paiement: "NON_PAYÉ",
    montant_paye: 0,
    avance_payee: 0,
    envoyer_au_livreur: false,
    date_envoi: "",
    statut_livreur: "EN_ATTENTE",
    consigne: "",
    bl: false,
    date_bl: "",
  };
}

export function toCreateOrderPayload(
  v: OrderFormValues,
): import("@/lib/types/api").CreateOrderPayload {
  return {
    date_commande: v.date_commande,
    canal_vente: v.canal_vente,
    client_id: v.client_id || undefined,
    client_phone: v.client_phone,
    client_email: v.client_email || undefined,
    immatriculation: v.immatriculation || undefined,
    vehicle_model: v.vehicle_model || undefined,
    lines: v.lines.map((l) => ({
      nom_produit: l.nom_produit,
      reference: l.reference,
      fournisseur_id: l.fournisseur_id || undefined,
      quantity: l.quantity,
      a_commander_pour_livreur: l.a_commander_pour_livreur,
      depuis_magasin: l.depuis_magasin,
      prix_achat_unitaire: l.prix_achat_unitaire,
      prix_vente_unitaire: l.prix_vente_unitaire,
    })),
    devis: v.devis,
    statut_paiement: v.statut_paiement,
    montant_paye: v.montant_paye,
    avance_payee: v.avance_payee,
    envoyer_au_livreur: v.envoyer_au_livreur,
    date_envoi: v.date_envoi || undefined,
    statut_livreur: v.statut_livreur,
    consigne: v.consigne || undefined,
    bl: v.bl,
    date_bl: v.date_bl || undefined,
  };
}
