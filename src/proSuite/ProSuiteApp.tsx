import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  Download,
  Layers,
  Lock,
  Menu,
  Printer,
  ShoppingBag,
  TrendingUp,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import { CridiRemindersPanel } from './components/CridiRemindersPanel';
import { OfflineSyncPanel } from './components/OfflineSyncPanel';
import { PrinterScalePanel } from './components/PrinterScalePanel';
import { ProfitExpensesPanel } from './components/ProfitExpensesPanel';
import { ServicesLoyaltyPanel } from './components/ServicesLoyaltyPanel';
import { SuppliersB2BPanel } from './components/SuppliersB2BPanel';
import { TeamPinPanel } from './components/TeamPinPanel';
import { canAccessTab, getProStrings } from './i18n';
import { loadProSuiteState, saveProSuiteState } from './storage';
import type {
  CridiClient,
  ExpenseEntry,
  LoyaltyConfig,
  LoyaltyMember,
  ProLang,
  ProSuiteState,
  ProTab,
  PurchaseOrder,
  SaleEntry,
  ServiceTx,
  ShopSettings,
  Supplier,
  TeamMember,
  TicketItem,
} from './types';
import { useOfflineSync } from './useOfflineSync';
import { downloadValidatedZipFile, fmtDh, uid } from './utils';

const TAB_ITEMS: Array<{ key: ProTab; icon: React.ComponentType<{ className?: string }> }> = [
  { key: 'profit', icon: TrendingUp },
  { key: 'cridi', icon: BookOpen },
  { key: 'suppliers', icon: ShoppingBag },
  { key: 'printer', icon: Printer },
  { key: 'team', icon: Users },
  { key: 'services', icon: Award },
  { key: 'offline', icon: WifiOff },
];

export const ProSuiteApp: React.FC = () => {
  const [appRole, setAppRole] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    return (window as unknown as { __hanoutActiveRole?: string | null }).__hanoutActiveRole ?? null;
  });
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const syncRole = (role: string | null) => {
      setAppRole(role);
      if (role !== 'Hanout') {
        setOpen(false);
        setMobileMenuOpen(false);
      }
    };
    const onRoleEvent = (e: Event) => {
      const detail = (e as CustomEvent<string | null>).detail ?? null;
      syncRole(detail);
    };
    const w = window as unknown as { __hanoutActiveRole?: string | null };
    if (w.__hanoutActiveRole !== undefined) {
      syncRole(w.__hanoutActiveRole);
    }
    const onOpenTab = (e: Event) => {
      const tab = (e as CustomEvent<ProTab>).detail;
      if (tab && TAB_ITEMS.some((item) => item.key === tab)) {
        setActiveTab(tab);
        setOpen(true);
      }
    };
    window.addEventListener('hanout-role-change', onRoleEvent);
    window.addEventListener('hanout-open-pro-tab', onOpenTab);
    return () => {
      window.removeEventListener('hanout-role-change', onRoleEvent);
      window.removeEventListener('hanout-open-pro-tab', onOpenTab);
    };
  }, []);
  const [lang, setLang] = useState<ProLang>(() => {
    try {
      return localStorage.getItem('hanout_pro_suite_lang') === 'ar' ? 'ar' : 'fr';
    } catch {
      return 'fr';
    }
  });
  const [activeTab, setActiveTab] = useState<ProTab>('profit');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [state, setState] = useState<ProSuiteState>(() => loadProSuiteState());

  const offline = useOfflineSync();
  const t = getProStrings(lang);
  const isAr = lang === 'ar';

  useEffect(() => {
    saveProSuiteState(state);
  }, [state]);

  useEffect(() => {
    try {
      localStorage.setItem('hanout_pro_suite_lang', lang);
    } catch {
      // Ignore storage error
    }
  }, [lang]);

  // Auto-flush offline queue when connectivity returns
  useEffect(() => {
    if (!offline.isOnline) return;
    setState((prev) => {
      if (!prev.offlineQueue.some((q) => q.status === 'pending')) return prev;
      return {
        ...prev,
        offlineQueue: prev.offlineQueue.map((q) => ({ ...q, status: 'synced' as const })),
      };
    });
  }, [offline.isOnline]);

  // Support Android hardware back / Escape key
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const activeMember = useMemo(
    () => state.team.find((m) => m.id === state.activeMemberId) ?? state.team[0],
    [state.team, state.activeMemberId],
  );
  const operatorLabel = `${activeMember.name} (${t.roles[activeMember.role]})`;
  const pendingCount = useMemo(
    () => state.offlineQueue.filter((q) => q.status === 'pending').length,
    [state.offlineQueue],
  );

  const pushAuditAndQueue = useCallback(
    (
      prev: ProSuiteState,
      module: string,
      action: string,
      detail: string,
    ): Pick<ProSuiteState, 'auditLog' | 'offlineQueue'> => {
      const now = new Date().toISOString();
      return {
        auditLog: [
          {
            id: uid('aud'),
            timestamp: now,
            operatorName: activeMember.name,
            role: activeMember.role,
            action,
            detail,
          },
          ...prev.auditLog.slice(0, 99),
        ],
        offlineQueue: [
          {
            id: uid('off'),
            timestamp: now,
            module,
            summary: detail,
            status: offline.isOnline ? 'synced' : 'pending',
          },
          ...prev.offlineQueue.slice(0, 99),
        ],
      };
    },
    [activeMember.name, activeMember.role, offline.isOnline],
  );

  const handleAddSale = (entry: SaleEntry) => {
    setState((prev) => ({
      ...prev,
      sales: [entry, ...prev.sales],
      ...pushAuditAndQueue(prev, 'Bénéfice', 'Vente', `${entry.label} (${fmtDh(entry.revenue)})`),
    }));
  };

  const handleDeleteSale = (id: string) => {
    setState((prev) => ({
      ...prev,
      sales: prev.sales.filter((s) => s.id !== id),
      ...pushAuditAndQueue(prev, 'Bénéfice', 'Suppression vente', id),
    }));
  };

  const handleAddExpense = (entry: ExpenseEntry) => {
    setState((prev) => ({
      ...prev,
      expenses: [entry, ...prev.expenses],
      ...pushAuditAndQueue(prev, 'Bénéfice', 'Dépense', `${entry.label} (-${fmtDh(entry.amount)})`),
    }));
  };

  const handleDeleteExpense = (id: string) => {
    setState((prev) => ({
      ...prev,
      expenses: prev.expenses.filter((e) => e.id !== id),
      ...pushAuditAndQueue(prev, 'Bénéfice', 'Suppression dépense', id),
    }));
  };

  const handleAddClient = (client: CridiClient) => {
    setState((prev) => ({
      ...prev,
      cridiClients: [client, ...prev.cridiClients],
      ...pushAuditAndQueue(prev, 'Cridi', 'Nouveau client', client.name),
    }));
  };

  const handleUpdateClient = (client: CridiClient) => {
    setState((prev) => ({
      ...prev,
      cridiClients: prev.cridiClients.map((c) => (c.id === client.id ? client : c)),
      ...pushAuditAndQueue(
        prev,
        'Cridi',
        'Mise à jour',
        `${client.name} · solde ${fmtDh(client.balance)}`,
      ),
    }));
  };

  const handleAddSupplier = (s: Supplier) => {
    setState((prev) => ({
      ...prev,
      suppliers: [s, ...prev.suppliers],
      ...pushAuditAndQueue(prev, 'B2B', 'Nouveau fournisseur', s.name),
    }));
  };

  const handlePaySupplierDebt = (supplierId: string, amount: number) => {
    setState((prev) => ({
      ...prev,
      suppliers: prev.suppliers.map((s) =>
        s.id === supplierId ? { ...s, debt: Math.max(0, s.debt - amount) } : s,
      ),
      ...pushAuditAndQueue(prev, 'B2B', 'Règlement fournisseur', fmtDh(amount)),
    }));
  };

  const handleCreateOrder = (po: PurchaseOrder) => {
    setState((prev) => ({
      ...prev,
      purchaseOrders: [po, ...prev.purchaseOrders],
      ...pushAuditAndQueue(prev, 'B2B', 'Bon commande', `${po.supplierName} (${fmtDh(po.total)})`),
    }));
  };

  const handleMarkOrderDelivered = (poId: string) => {
    setState((prev) => ({
      ...prev,
      purchaseOrders: prev.purchaseOrders.map((po) =>
        po.id === poId ? { ...po, status: 'livree' as const } : po,
      ),
      ...pushAuditAndQueue(prev, 'B2B', 'Réception livraison', poId),
    }));
  };

  const handleUpdateShop = (patch: Partial<ShopSettings>) => {
    setState((prev) => ({ ...prev, shop: { ...prev.shop, ...patch } }));
  };

  const handleUpdateTicketItems = (items: TicketItem[]) => {
    setState((prev) => ({ ...prev, ticketItems: items }));
  };

  const handleSwitchMember = (member: TeamMember) => {
    setState((prev) => ({
      ...prev,
      activeMemberId: member.id,
      auditLog: [
        {
          id: uid('aud'),
          timestamp: new Date().toISOString(),
          operatorName: member.name,
          role: member.role,
          action: 'Connexion PIN',
          detail: `Changement vers ${member.name}`,
        },
        ...prev.auditLog.slice(0, 99),
      ],
    }));
    if (!canAccessTab(member.role, activeTab)) {
      setActiveTab('cridi');
    }
  };

  const handleAddMember = (member: TeamMember) => {
    setState((prev) => ({
      ...prev,
      team: [...prev.team, member],
      ...pushAuditAndQueue(prev, 'Équipe', 'Ajout membre', `${member.name} (${member.role})`),
    }));
  };

  const handleToggleMember = (id: string) => {
    setState((prev) => ({
      ...prev,
      team: prev.team.map((m) => (m.id === id ? { ...m, active: !m.active } : m)),
    }));
  };

  const handleAddServiceTx = (tx: ServiceTx) => {
    setState((prev) => ({
      ...prev,
      serviceTxs: [tx, ...prev.serviceTxs],
      ...pushAuditAndQueue(prev, 'Services', tx.type, `${fmtDh(tx.amount)} (+${fmtDh(tx.commission)} comm.)`),
    }));
  };

  const handleAddLoyaltyMember = (member: LoyaltyMember) => {
    setState((prev) => ({
      ...prev,
      loyaltyMembers: [member, ...prev.loyaltyMembers],
      ...pushAuditAndQueue(prev, 'Fidélité', 'Nouveau membre', member.name),
    }));
  };

  const handleUpdateLoyaltyMember = (member: LoyaltyMember) => {
    setState((prev) => ({
      ...prev,
      loyaltyMembers: prev.loyaltyMembers.map((m) => (m.id === member.id ? member : m)),
      ...pushAuditAndQueue(prev, 'Fidélité', 'Mise à jour points', `${member.name} (${member.points} pts)`),
    }));
  };

  const handleUpdateLoyaltyConfig = (cfg: LoyaltyConfig) => {
    setState((prev) => ({ ...prev, loyaltyConfig: cfg }));
  };

  const handleFlushQueue = () => {
    if (!offline.isOnline) return;
    setState((prev) => ({
      ...prev,
      offlineQueue: prev.offlineQueue.map((q) => ({ ...q, status: 'synced' as const })),
    }));
  };

  const handleClearSynced = () => {
    setState((prev) => ({
      ...prev,
      offlineQueue: prev.offlineQueue.filter((q) => q.status === 'pending'),
    }));
  };

  const allowed = canAccessTab(activeMember.role, activeTab);

  // Suite Pro is strictly for Hanout merchant accounts — never visible in Client, Admin, or Login screens.
  if (appRole !== 'Hanout') {
    return null;
  }

  return (
    <div dir={isAr ? 'rtl' : 'ltr'} className="font-sans">
      {/* Subtle Offline Banner when offline */}
      {!offline.isOnline && !open && (
        <div className="fixed bottom-20 left-4 z-[9980] rounded-lg border border-[#E3A84B]/50 bg-[#FFF8E6] px-3 py-1.5 text-xs font-semibold text-[#7A5200] shadow-md">
          {t.offline} {pendingCount > 0 ? `· ${pendingCount} ${t.pendingSync}` : ''}
        </div>
      )}

      {/* Sleek floating launcher buttons (Hanout only) */}
      {!open && (
        <div className="fixed bottom-20 right-4 z-[9985] flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setActiveTab('printer');
              setOpen(true);
            }}
            title={isAr ? 'الطابعة الحرارية' : 'Imprimante thermique'}
            className="inline-flex h-11 items-center gap-1.5 whitespace-nowrap rounded-full border border-[#1F7143]/30 bg-white px-3.5 text-sm font-semibold text-[#14532F] shadow-lg transition-transform hover:scale-[1.02] hover:bg-[#E8F5EC] active:scale-[0.98]"
          >
            <Printer className="h-4 w-4 shrink-0" />
            <span>{isAr ? 'الطابعة' : 'Imprimante'}</span>
          </button>
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="inline-flex h-11 items-center gap-2 whitespace-nowrap rounded-full border border-[#14532F]/20 bg-[#1F7143] px-4 text-sm font-semibold text-white shadow-lg transition-transform hover:scale-[1.02] hover:bg-[#14532F] active:scale-[0.98]"
          >
            <Layers className="h-4 w-4 shrink-0" />
            <span>{t.openLauncher}</span>
            {pendingCount > 0 && (
              <span className="rounded-full bg-[#F2AB2E] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#141A16]">
                {pendingCount}
              </span>
            )}
          </button>
        </div>
      )}

      {/* Full-screen Suite Pro Maroc Workspace */}
      {open && (
        <div className="fixed inset-0 z-[9990] flex bg-[#F6F7F6] text-[#141A16]">
          {/* Desktop Sidebar */}
          <aside className="hidden w-[252px] shrink-0 flex-col border-e border-[#E3DDD5] bg-white lg:flex">
            <div className="border-b border-[#E3DDD5] px-5 py-4">
              <div className="text-base font-bold tracking-tight text-[#141A16]">{t.suiteTitle}</div>
              <div className="mt-0.5 text-xs text-[#5C665F]">{state.shop.shopName}</div>
            </div>
            <nav className="flex-1 space-y-1 overflow-y-auto p-3">
              {TAB_ITEMS.map(({ key, icon: Icon }) => {
                const isLocked = !canAccessTab(activeMember.role, key);
                const active = activeTab === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setActiveTab(key)}
                    className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-start text-sm font-medium transition-colors ${
                      active
                        ? 'bg-[#E8F5EC] font-semibold text-[#14532F]'
                        : 'text-[#5C665F] hover:bg-[#F6F7F6] hover:text-[#141A16]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{t.tabs[key].label}</span>
                    </span>
                    {isLocked && <Lock className="h-3.5 w-3.5 shrink-0 opacity-60" />}
                    {key === 'offline' && pendingCount > 0 && (
                      <span className="font-mono text-xs font-bold text-[#9A6700]">{pendingCount}</span>
                    )}
                  </button>
                );
              })}
            </nav>
            <div className="border-t border-[#E3DDD5] p-3 text-xs text-[#5C665F] space-y-2">
              <button
                type="button"
                onClick={() =>
                  void downloadValidatedZipFile(
                    '/HanoutConnecte-Preview-VS-Solution.zip',
                    'HanoutConnecte-Preview-VS-Solution.zip',
                  )
                }
                className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#1F7143] px-3 py-2 text-xs font-semibold text-white hover:bg-[#14532F]"
              >
                <Download className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">
                  {isAr ? 'تطبيق أندرويد (.zip VS)' : 'Android (.zip Visual Studio)'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('team')}
                className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-start hover:bg-[#F6F7F6]"
              >
                <div>
                  <div className="font-semibold text-[#141A16]">{activeMember.name}</div>
                  <div>{t.roles[activeMember.role]}</div>
                </div>
                <span className="font-medium text-[#1F7143]">{t.switchUser}</span>
              </button>
            </div>
          </aside>

          {/* Mobile Drawer */}
          {mobileMenuOpen && (
            <div className="fixed inset-0 z-[9995] flex lg:hidden">
              <div className="w-[260px] bg-white shadow-xl flex flex-col">
                <div className="flex items-center justify-between border-b border-[#E3DDD5] px-4 py-3">
                  <span className="text-sm font-bold text-[#141A16]">{t.suiteTitle}</span>
                  <button
                    type="button"
                    onClick={() => setMobileMenuOpen(false)}
                    className="rounded p-1.5 text-[#5C665F]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <nav className="flex-1 space-y-1 p-3 overflow-y-auto">
                  {TAB_ITEMS.map(({ key, icon: Icon }) => {
                    const isLocked = !canAccessTab(activeMember.role, key);
                    const active = activeTab === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => {
                          setActiveTab(key);
                          setMobileMenuOpen(false);
                        }}
                        className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-start text-sm font-medium ${
                          active ? 'bg-[#E8F5EC] font-semibold text-[#14532F]' : 'text-[#5C665F]'
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          <Icon className="h-4 w-4 shrink-0" />
                          <span>{t.tabs[key].label}</span>
                        </span>
                        {isLocked && <Lock className="h-3.5 w-3.5 opacity-60" />}
                      </button>
                    );
                  })}
                </nav>
              </div>
              <div className="flex-1 bg-black/40" onClick={() => setMobileMenuOpen(false)} />
            </div>
          )}

          {/* Main Area */}
          <div className="flex min-w-0 flex-1 flex-col">
            <header className="flex shrink-0 items-center justify-between gap-4 border-b border-[#E3DDD5] bg-white px-4 py-3 lg:px-6">
              <div className="flex min-w-0 items-center gap-3">
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(true)}
                  aria-label="Menu"
                  className="rounded-lg border border-[#E3DDD5] p-2 text-[#141A16] lg:hidden"
                >
                  <Menu className="h-4 w-4" />
                </button>
                <div className="min-w-0">
                  <div className="truncate text-sm font-bold text-[#141A16]">
                    {t.tabs[activeTab].label}
                  </div>
                  <div className="hidden text-xs text-[#5C665F] sm:block">
                    {activeMember.name} · {t.roles[activeMember.role]} ·{' '}
                    <span className={offline.isOnline ? 'text-[#1F7143]' : 'text-[#9A6700]'}>
                      {offline.isOnline ? t.online : t.offline}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => setLang((l) => (l === 'fr' ? 'ar' : 'fr'))}
                  className="whitespace-nowrap rounded-lg border border-[#E3DDD5] bg-white px-3 py-1.5 text-xs font-semibold text-[#141A16] hover:bg-[#F6F7F6]"
                >
                  {isAr ? 'FR' : 'عربية'}
                </button>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#1F7143] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#14532F]"
                >
                  <X className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{t.close}</span>
                </button>
              </div>
            </header>

            <main className="flex-1 overflow-y-auto p-4 lg:p-6">
              <div className="mx-auto max-w-6xl">
                {!allowed ? (
                  <div className="rounded-xl border border-[#E3DDD5] bg-white p-8 text-center">
                    <Lock className="mx-auto h-8 w-8 text-[#5C665F]" />
                    <h3 className="mt-3 text-lg font-bold text-[#141A16]">
                      {t.accessRestrictedTitle}
                    </h3>
                    <p className="mx-auto mt-1 max-w-md text-sm text-[#5C665F]">
                      {t.accessRestrictedDesc}
                    </p>
                    <button
                      type="button"
                      onClick={() => setActiveTab('team')}
                      className="mt-4 rounded-lg bg-[#1F7143] px-4 py-2 text-sm font-semibold text-white hover:bg-[#14532F]"
                    >
                      {t.goToTeam}
                    </button>
                  </div>
                ) : (
                  <>
                    {activeTab === 'profit' && (
                      <ProfitExpensesPanel
                        lang={lang}
                        t={t}
                        role={activeMember.role}
                        operatorName={operatorLabel}
                        sales={state.sales}
                        expenses={state.expenses}
                        onAddSale={handleAddSale}
                        onDeleteSale={handleDeleteSale}
                        onAddExpense={handleAddExpense}
                        onDeleteExpense={handleDeleteExpense}
                      />
                    )}
                    {activeTab === 'cridi' && (
                      <CridiRemindersPanel
                        lang={lang}
                        t={t}
                        shop={state.shop}
                        operatorName={operatorLabel}
                        clients={state.cridiClients}
                        onAddClient={handleAddClient}
                        onUpdateClient={handleUpdateClient}
                      />
                    )}
                    {activeTab === 'suppliers' && (
                      <SuppliersB2BPanel
                        lang={lang}
                        t={t}
                        shop={state.shop}
                        operatorName={operatorLabel}
                        suppliers={state.suppliers}
                        quotes={state.wholesaleQuotes}
                        orders={state.purchaseOrders}
                        onAddSupplier={handleAddSupplier}
                        onPaySupplierDebt={handlePaySupplierDebt}
                        onCreateOrder={handleCreateOrder}
                        onMarkOrderDelivered={handleMarkOrderDelivered}
                      />
                    )}
                    {activeTab === 'printer' && (
                      <PrinterScalePanel
                        lang={lang}
                        t={t}
                        shop={state.shop}
                        ticketItems={state.ticketItems}
                        onUpdateShop={handleUpdateShop}
                        onUpdateTicketItems={handleUpdateTicketItems}
                      />
                    )}
                    {activeTab === 'team' && (
                      <TeamPinPanel
                        lang={lang}
                        t={t}
                        team={state.team}
                        activeMember={activeMember}
                        auditLog={state.auditLog}
                        onSwitchMember={handleSwitchMember}
                        onAddMember={handleAddMember}
                        onToggleMember={handleToggleMember}
                      />
                    )}
                    {activeTab === 'services' && (
                      <ServicesLoyaltyPanel
                        lang={lang}
                        t={t}
                        shop={state.shop}
                        operatorName={activeMember.name}
                        serviceTxs={state.serviceTxs}
                        loyaltyMembers={state.loyaltyMembers}
                        loyaltyConfig={state.loyaltyConfig}
                        onUpdateShop={handleUpdateShop}
                        onAddServiceTx={handleAddServiceTx}
                        onAddLoyaltyMember={handleAddLoyaltyMember}
                        onUpdateLoyaltyMember={handleUpdateLoyaltyMember}
                        onUpdateLoyaltyConfig={handleUpdateLoyaltyConfig}
                      />
                    )}
                    {activeTab === 'offline' && (
                      <OfflineSyncPanel
                        lang={lang}
                        t={t}
                        isOnline={offline.isOnline}
                        browserOnline={offline.browserOnline}
                        simulatedOffline={offline.simulatedOffline}
                        setSimulatedOffline={offline.setSimulatedOffline}
                        swStatus={offline.swStatus}
                        cacheCount={offline.cacheCount}
                        onRefreshCache={offline.refreshCache}
                        queue={state.offlineQueue}
                        onFlushQueue={handleFlushQueue}
                        onClearSynced={handleClearSynced}
                        state={state}
                        onImportState={(next) => setState(next)}
                      />
                    )}
                  </>
                )}
              </div>
            </main>
          </div>
        </div>
      )}
    </div>
  );
};
