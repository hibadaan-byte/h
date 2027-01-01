export type ProLang = 'fr' | 'ar';

export type ProTab =
  | 'profit'
  | 'cridi'
  | 'suppliers'
  | 'printer'
  | 'team'
  | 'services'
  | 'offline';

export type OperatorRole = 'patron' | 'caissier' | 'livreur';

export interface SaleEntry {
  id: string;
  date: string; // YYYY-MM-DD
  label: string;
  revenue: number; // DH
  cost: number; // DH
  payment: 'cash' | 'cridi' | 'card';
  operator: string;
}

export type ExpenseCategory =
  | 'loyer'
  | 'energie'
  | 'transport'
  | 'salaires'
  | 'perte'
  | 'autre';

export interface ExpenseEntry {
  id: string;
  date: string;
  category: ExpenseCategory;
  label: string;
  amount: number;
  operator: string;
}

export interface CridiPaymentLog {
  id: string;
  date: string;
  amount: number;
  note: string;
  operator: string;
}

export interface CridiClient {
  id: string;
  name: string;
  phone: string;
  balance: number; // Current owed in DH
  creditLimit: number; // DH
  dueDate: string; // YYYY-MM-DD
  lastReminderDate?: string;
  nextReminderDate?: string;
  notes?: string;
  payments: CridiPaymentLog[];
}

export interface Supplier {
  id: string;
  name: string;
  category: string;
  phone: string;
  city: string;
  debt: number; // DH owed to supplier
  leadTimeDays: number;
}

export interface WholesaleQuote {
  id: string;
  productName: string;
  sku: string;
  unit: string;
  currentStock: number;
  reorderLevel: number;
  prices: Array<{ supplierId: string; unitCost: number }>;
}

export interface PurchaseOrderLine {
  productName: string;
  unit: string;
  qty: number;
  unitCost: number;
}

export interface PurchaseOrder {
  id: string;
  date: string;
  supplierId: string;
  supplierName: string;
  status: 'brouillon' | 'envoyee' | 'livree';
  lines: PurchaseOrderLine[];
  total: number;
  createdBy: string;
}

export interface TicketItem {
  id: string;
  name: string;
  qty: number;
  unitPrice: number;
}

export interface TeamMember {
  id: string;
  name: string;
  role: OperatorRole;
  pin: string; // 4 digits
  active: boolean;
  phone?: string;
}

export interface AuditEntry {
  id: string;
  timestamp: string;
  operatorName: string;
  role: OperatorRole;
  action: string;
  detail: string;
}

export type ServiceType =
  | 'recharge_iam'
  | 'recharge_orange'
  | 'recharge_inwi'
  | 'facture_eau_elec'
  | 'facture_internet'
  | 'transfert_cashplus'
  | 'transfert_wafacash';

export interface ServiceTx {
  id: string;
  date: string;
  time: string;
  type: ServiceType;
  reference: string;
  amount: number;
  commission: number;
  operator: string;
}

export interface LoyaltyMember {
  id: string;
  name: string;
  phone: string;
  points: number;
  totalSpent: number;
  rewardsRedeemed: number;
  lastVisit: string;
}

export interface LoyaltyConfig {
  dhPerPoint: number;
  pointsForReward: number;
  rewardAmountDh: number;
}

export interface OfflineAction {
  id: string;
  timestamp: string;
  module: string;
  summary: string;
  status: 'pending' | 'synced';
}

export interface ShopSettings {
  shopName: string;
  phone: string;
  address: string;
  ice: string;
  serviceFloat: number;
  ticketFooter: string;
  paperWidth: 58 | 80;
}

export interface ProSuiteState {
  shop: ShopSettings;
  sales: SaleEntry[];
  expenses: ExpenseEntry[];
  cridiClients: CridiClient[];
  suppliers: Supplier[];
  wholesaleQuotes: WholesaleQuote[];
  purchaseOrders: PurchaseOrder[];
  ticketItems: TicketItem[];
  team: TeamMember[];
  activeMemberId: string;
  auditLog: AuditEntry[];
  serviceTxs: ServiceTx[];
  loyaltyMembers: LoyaltyMember[];
  loyaltyConfig: LoyaltyConfig;
  offlineQueue: OfflineAction[];
}
