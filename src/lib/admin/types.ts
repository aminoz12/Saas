type FlexibleTimestamps = {
  createdAt?: string | null;
  updatedAt?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
};

export type AdminProfileRow = FlexibleTimestamps & {
  user_id: string;
  display_name: string | null;
  role: "ADMIN" | "CAISSIER" | "LIVREUR" | string;
  organization_id: string;
};

export type AdminClientRow = FlexibleTimestamps & {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  immatriculation?: string | null;
  vehicle_model?: string | null;
  organization_id?: string | null;
};

export type AdminOrderRow = FlexibleTimestamps & {
  id: string;
  ref_demande: string | null;
  date_commande: string | null;
  canal_vente: string | null;
  workflow_status: string | null;
  statut_paiement: string | null;
  montant_total: number | string | null;
  montant_paye: number | string | null;
  avance_payee?: number | string | null;
  solde_restant: number | string | null;
  client_id: string | null;
  client_phone: string | null;
  client_email: string | null;
  immatriculation: string | null;
  vehicle_model: string | null;
  envoyer_au_livreur?: boolean | null;
  date_envoi?: string | null;
  statut_livreur?: string | null;
  consigne?: string | null;
  bl?: boolean | null;
  date_bl?: string | null;
  vendeur_id: string | null;
  organization_id?: string | null;
};

export type AdminOrderLineRow = {
  id: string;
  order_id: string;
  nom_produit: string;
  reference: string;
  quantity: number;
  supplier_id?: string | null;
  organization_id?: string | null;
};

export type AdminStockItemRow = FlexibleTimestamps & {
  id: string;
  sku: string;
  name: string;
  quantity_on_hand: number;
  organization_id?: string | null;
};

export type AdminSupplierRow = FlexibleTimestamps & {
  id: string;
  name: string;
  code?: string | null;
  organization_id?: string | null;
};

export type AdminDeliveryTaskRow = FlexibleTimestamps & {
  id: string;
  order_id: string;
  workflow_status: string;
  assigned_livreur_id?: string | null;
  organization_id?: string | null;
};

export type AdminCreditNoteRow = FlexibleTimestamps & {
  id: string;
  client_id: string;
  order_id: string | null;
  amount: number | string;
  organization_id?: string | null;
};

export type AdminSalesReturnRow = FlexibleTimestamps & {
  id: string;
  order_id: string | null;
  reason: string;
  organization_id?: string | null;
};
