import type { ProSuiteState } from './types';

export const PRO_SUITE_STORAGE_KEY = 'hanout_pro_suite_v1';

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function daysAgoIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().slice(0, 10);
}

export function daysAheadIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

export function nowTime(): string {
  return new Date().toTimeString().slice(0, 5);
}

export function createInitialProSuiteState(): ProSuiteState {
  const today = todayIso();
  const yesterday = daysAgoIso(1);
  const twoDaysAgo = daysAgoIso(2);

  return {
    shop: {
      shopName: 'Hanout El Baraka',
      phone: '0661000000',
      address: 'Quartier Guéliz, Marrakech',
      ice: '002458719000034',
      serviceFloat: 5000,
      ticketFooter: 'Merci pour votre confiance · شكراً لثقتكم',
      paperWidth: 58,
    },
    sales: [
      {
        id: 'sale-1',
        date: today,
        label: 'Ventes matin (épicerie & laitier)',
        revenue: 1480,
        cost: 1120,
        payment: 'cash',
        operator: 'Rachid (Patron)',
      },
      {
        id: 'sale-2',
        date: today,
        label: 'Commande quartier (huile, thé, sucre)',
        revenue: 345,
        cost: 278,
        payment: 'cridi',
        operator: 'Youssef (Caissier)',
      },
      {
        id: 'sale-3',
        date: yesterday,
        label: 'Journée complète caisse',
        revenue: 2890,
        cost: 2210,
        payment: 'cash',
        operator: 'Rachid (Patron)',
      },
      {
        id: 'sale-4',
        date: twoDaysAgo,
        label: 'Ventes caisse + marketplace',
        revenue: 2410,
        cost: 1895,
        payment: 'cash',
        operator: 'Youssef (Caissier)',
      },
    ],
    expenses: [
      {
        id: 'exp-1',
        date: today,
        category: 'transport',
        label: 'Transport grossiste Derb Omar',
        amount: 65,
        operator: 'Rachid (Patron)',
      },
      {
        id: 'exp-2',
        date: today,
        category: 'perte',
        label: 'Casse 2 bouteilles lait + pain invendu',
        amount: 32,
        operator: 'Youssef (Caissier)',
      },
      {
        id: 'exp-3',
        date: yesterday,
        category: 'energie',
        label: 'Provision électricité frigos',
        amount: 90,
        operator: 'Rachid (Patron)',
      },
      {
        id: 'exp-4',
        date: twoDaysAgo,
        category: 'loyer',
        label: 'Quote-part loyer journalier',
        amount: 150,
        operator: 'Rachid (Patron)',
      },
    ],
    cridiClients: [
      {
        id: 'cli-1',
        name: 'Si Mohamed Benali',
        phone: '0661234567',
        balance: 640,
        creditLimit: 500,
        dueDate: daysAgoIso(4),
        notes: 'Client régulier immeuble B',
        payments: [
          {
            id: 'pay-1',
            date: daysAgoIso(12),
            amount: 200,
            note: 'Remboursement partiel espèces',
            operator: 'Rachid (Patron)',
          },
        ],
      },
      {
        id: 'cli-2',
        name: 'Lalla Fatima Zahra',
        phone: '0662345678',
        balance: 280,
        creditLimit: 400,
        dueDate: daysAheadIso(3),
        notes: 'Paye chaque vendredi',
        payments: [],
      },
      {
        id: 'cli-3',
        name: 'Karim Tazi',
        phone: '0663456789',
        balance: 430,
        creditLimit: 500,
        dueDate: daysAgoIso(1),
        notes: 'Appeler avant 18h',
        payments: [
          {
            id: 'pay-2',
            date: daysAgoIso(6),
            amount: 150,
            note: 'Acompte',
            operator: 'Youssef (Caissier)',
          },
        ],
      },
      {
        id: 'cli-4',
        name: 'Nadia Amrani',
        phone: '0664567890',
        balance: 95,
        creditLimit: 350,
        dueDate: daysAheadIso(10),
        payments: [],
      },
    ],
    suppliers: [
      {
        id: 'sup-1',
        name: 'Grossiste Atlas Distribution',
        category: 'Épicerie sèche',
        phone: '0661987654',
        city: 'Marrakech',
        debt: 1850,
        leadTimeDays: 1,
      },
      {
        id: 'sup-2',
        name: 'Coopérative Laitière du Haouz',
        category: 'Lait & produits frais',
        phone: '0662876543',
        city: 'Marrakech',
        debt: 620,
        leadTimeDays: 1,
      },
      {
        id: 'sup-3',
        name: 'Soficom Boissons & Hygiène',
        category: 'Boissons & détergents',
        phone: '0663765432',
        city: 'Casablanca',
        debt: 0,
        leadTimeDays: 2,
      },
    ],
    wholesaleQuotes: [
      {
        id: 'q-1',
        productName: 'Huile de table 5L',
        sku: '6111032009665',
        unit: 'Bidon 5L',
        currentStock: 3,
        reorderLevel: 8,
        prices: [
          { supplierId: 'sup-1', unitCost: 82.5 },
          { supplierId: 'sup-3', unitCost: 85.0 },
        ],
      },
      {
        id: 'q-2',
        productName: 'Sucre en morceaux 2kg',
        sku: '6111242101180',
        unit: 'Paquet 2kg',
        currentStock: 5,
        reorderLevel: 12,
        prices: [
          { supplierId: 'sup-1', unitCost: 11.4 },
          { supplierId: 'sup-3', unitCost: 11.1 },
        ],
      },
      {
        id: 'q-3',
        productName: 'Lait UHT 1L (Carton 12)',
        sku: '6111032006619',
        unit: 'Carton 12L',
        currentStock: 2,
        reorderLevel: 6,
        prices: [
          { supplierId: 'sup-2', unitCost: 98.0 },
          { supplierId: 'sup-1', unitCost: 101.5 },
        ],
      },
      {
        id: 'q-4',
        productName: 'Thé vert Gunpowder 200g',
        sku: '6111094000013',
        unit: 'Boîte 200g',
        currentStock: 14,
        reorderLevel: 10,
        prices: [
          { supplierId: 'sup-1', unitCost: 16.2 },
          { supplierId: 'sup-3', unitCost: 15.8 },
        ],
      },
    ],
    purchaseOrders: [
      {
        id: 'po-1',
        date: yesterday,
        supplierId: 'sup-2',
        supplierName: 'Coopérative Laitière du Haouz',
        status: 'livree',
        lines: [{ productName: 'Lait UHT 1L (Carton 12)', unit: 'Carton 12L', qty: 6, unitCost: 98 }],
        total: 588,
        createdBy: 'Rachid (Patron)',
      },
    ],
    ticketItems: [
      { id: 't-1', name: 'Huile de table 5L', qty: 1, unitPrice: 92 },
      { id: 't-2', name: 'Sucre morceaux 2kg', qty: 2, unitPrice: 13 },
      { id: 't-3', name: 'Olives beldi (0.500 kg)', qty: 1, unitPrice: 27.5 },
    ],
    team: [
      {
        id: 'tm-1',
        name: 'Rachid',
        role: 'patron',
        pin: '1234',
        active: true,
        phone: '0661000000',
      },
      {
        id: 'tm-2',
        name: 'Youssef',
        role: 'caissier',
        pin: '2222',
        active: true,
        phone: '0661555111',
      },
      {
        id: 'tm-3',
        name: 'Amine',
        role: 'livreur',
        pin: '3333',
        active: true,
        phone: '0661555222',
      },
    ],
    activeMemberId: 'tm-1',
    auditLog: [
      {
        id: 'aud-1',
        timestamp: new Date().toISOString(),
        operatorName: 'Rachid',
        role: 'patron',
        action: 'Ouverture',
        detail: 'Session Patron active sur Suite Pro Maroc',
      },
    ],
    serviceTxs: [
      {
        id: 'srv-1',
        date: today,
        time: '09:15',
        type: 'recharge_iam',
        reference: '0661••••42',
        amount: 100,
        commission: 4.5,
        operator: 'Youssef',
      },
      {
        id: 'srv-2',
        date: today,
        time: '10:05',
        type: 'facture_eau_elec',
        reference: 'RADEEMA #48921',
        amount: 340,
        commission: 6,
        operator: 'Rachid',
      },
      {
        id: 'srv-3',
        date: today,
        time: '11:20',
        type: 'transfert_cashplus',
        reference: 'CP-90412',
        amount: 500,
        commission: 10,
        operator: 'Rachid',
      },
    ],
    loyaltyMembers: [
      {
        id: 'loy-1',
        name: 'Lalla Fatima Zahra',
        phone: '0662345678',
        points: 118,
        totalSpent: 1180,
        rewardsRedeemed: 1,
        lastVisit: today,
      },
      {
        id: 'loy-2',
        name: 'Si Mohamed Benali',
        phone: '0661234567',
        points: 74,
        totalSpent: 740,
        rewardsRedeemed: 0,
        lastVisit: yesterday,
      },
      {
        id: 'loy-3',
        name: 'Salma Berrada',
        phone: '0665123456',
        points: 162,
        totalSpent: 1620,
        rewardsRedeemed: 2,
        lastVisit: today,
      },
    ],
    loyaltyConfig: {
      dhPerPoint: 10,
      pointsForReward: 100,
      rewardAmountDh: 15,
    },
    offlineQueue: [],
  };
}

export function loadProSuiteState(): ProSuiteState {
  try {
    const raw = localStorage.getItem(PRO_SUITE_STORAGE_KEY);
    if (!raw) return createInitialProSuiteState();
    const parsed = JSON.parse(raw) as Partial<ProSuiteState>;
    const defaults = createInitialProSuiteState();
    return {
      ...defaults,
      ...parsed,
      shop: { ...defaults.shop, ...(parsed.shop ?? {}) },
      loyaltyConfig: { ...defaults.loyaltyConfig, ...(parsed.loyaltyConfig ?? {}) },
    };
  } catch {
    return createInitialProSuiteState();
  }
}

export function saveProSuiteState(state: ProSuiteState): void {
  try {
    localStorage.setItem(PRO_SUITE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Quota exceeded or private mode — fail gracefully
  }
}
