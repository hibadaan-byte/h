import React, { useMemo, useState } from 'react';
import { Check, Copy, MessageCircle, Plus, Printer, Send } from 'lucide-react';
import type { ProStrings } from '../i18n';
import { daysAheadIso, todayIso } from '../storage';
import type { CridiClient, ProLang, ShopSettings } from '../types';
import { buildSmsHref, buildWhatsAppHref, fmtDh, printHtmlDocument, uid } from '../utils';

interface Props {
  lang: ProLang;
  t: ProStrings;
  shop: ShopSettings;
  operatorName: string;
  clients: CridiClient[];
  onAddClient: (client: CridiClient) => void;
  onUpdateClient: (client: CridiClient) => void;
}

type ReminderLang = 'fr' | 'darija' | 'ar';
type ClientFilter = 'all' | 'overdue' | 'overlimit';

function buildReminderMessage(
  client: CridiClient,
  shopName: string,
  rLang: ReminderLang,
): string {
  const balance = fmtDh(client.balance);
  if (rLang === 'darija') {
    return `Salam ${client.name}, نتمنى تكون بخير. غير تذكير لطيف من ${shopName}: باقي عليك ${balance} فالحساب (تاريخ الأداء: ${client.dueDate}). شكراً بزاف على الثقة ديالك!`;
  }
  if (rLang === 'ar') {
    return `السلام عليكم ${client.name}، تذكير ودي من ${shopName}: الرصيد المتبقي في حساب الكريدي هو ${balance} (تاريخ الاستحقاق: ${client.dueDate}). شكراً لتعاملكم معنا.`;
  }
  return `Bonjour ${client.name}, petit rappel amical de ${shopName} : votre solde cridi est de ${balance} (échéance : ${client.dueDate}). Merci pour votre confiance !`;
}

export const CridiRemindersPanel: React.FC<Props> = ({
  lang,
  t,
  shop,
  operatorName,
  clients,
  onAddClient,
  onUpdateClient,
}) => {
  const isAr = lang === 'ar';
  const [filter, setFilter] = useState<ClientFilter>('all');
  const [search, setSearch] = useState('');
  const [reminderLang, setReminderLang] = useState<ReminderLang>(isAr ? 'darija' : 'fr');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string>(clients[0]?.id ?? '');
  const [deltaAmount, setDeltaAmount] = useState('');
  const [deltaNote, setDeltaNote] = useState('');
  const [showNewClient, setShowNewClient] = useState(false);

  // New client form
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newLimit, setNewLimit] = useState('500');
  const [newBalance, setNewBalance] = useState('0');
  const [newDue, setNewDue] = useState(daysAheadIso(7));

  const today = todayIso();

  const stats = useMemo(() => {
    const totalOwed = clients.reduce((acc, c) => acc + c.balance, 0);
    const overLimit = clients.filter((c) => c.balance > c.creditLimit).length;
    const overdue = clients.filter((c) => c.balance > 0 && c.dueDate < today).length;
    return { totalOwed, overLimit, overdue };
  }, [clients, today]);

  const filtered = useMemo(() => {
    return clients
      .filter((c) => {
        if (search && !`${c.name} ${c.phone}`.toLowerCase().includes(search.toLowerCase())) return false;
        if (filter === 'overdue') return c.balance > 0 && c.dueDate < today;
        if (filter === 'overlimit') return c.balance >= c.creditLimit * 0.85;
        return true;
      })
      .sort((a, b) => b.balance - a.balance);
  }, [clients, filter, search, today]);

  const selected = clients.find((c) => c.id === selectedId) ?? filtered[0] ?? null;

  const handleAdjust = (kind: 'add' | 'pay') => {
    if (!selected) return;
    const amt = Number(deltaAmount);
    if (!Number.isFinite(amt) || amt <= 0) return;
    const nextBalance = kind === 'add' ? selected.balance + amt : Math.max(0, selected.balance - amt);
    const updated: CridiClient = {
      ...selected,
      balance: nextBalance,
      payments:
        kind === 'pay'
          ? [
              {
                id: uid('pay'),
                date: today,
                amount: amt,
                note: deltaNote.trim() || 'Remboursement',
                operator: operatorName,
              },
              ...selected.payments,
            ]
          : selected.payments,
    };
    onUpdateClient(updated);
    setDeltaAmount('');
    setDeltaNote('');
  };

  const handleMarkReminded = (client: CridiClient) => {
    onUpdateClient({
      ...client,
      lastReminderDate: today,
      nextReminderDate: daysAheadIso(3),
    });
  };

  const handleCopy = async (client: CridiClient) => {
    const msg = buildReminderMessage(client, shop.shopName, reminderLang);
    try {
      await navigator.clipboard.writeText(msg);
      setCopiedId(client.id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Clipboard blocked in sandbox
    }
  };

  const handlePrintReceipt = (client: CridiClient, lastAmount?: number) => {
    const amountLine = lastAmount
      ? `<tr><td>Montant payé</td><td style="text-align:right;font-weight:bold;">${fmtDh(lastAmount)}</td></tr>`
      : '';
    printHtmlDocument(`
      <!doctype html>
      <html lang="fr">
        <head>
          <meta charset="utf-8" />
          <title>Reçu Cridi - ${client.name}</title>
          <style>
            body { font-family: monospace; width: 260px; margin: 0 auto; padding: 12px; color: #141A16; }
            h2 { text-align: center; margin: 0 0 4px; font-size: 16px; }
            p.sub { text-align: center; margin: 0 0 10px; font-size: 11px; color: #555; }
            table { width: 100%; font-size: 12px; border-collapse: collapse; margin: 10px 0; }
            td { padding: 4px 0; border-bottom: 1px dashed #ccc; }
            .footer { text-align: center; margin-top: 12px; font-size: 11px; color: #555; }
          </style>
        </head>
        <body>
          <h2>${shop.shopName}</h2>
          <p class="sub">${shop.address}<br/>Tél : ${shop.phone}</p>
          <table>
            <tr><td>Reçu Cridi</td><td style="text-align:right;">${today}</td></tr>
            <tr><td>Client</td><td style="text-align:right;">${client.name}</td></tr>
            <tr><td>Téléphone</td><td style="text-align:right;">${client.phone}</td></tr>
            ${amountLine}
            <tr><td>Solde restant</td><td style="text-align:right;font-weight:bold;">${fmtDh(client.balance)}</td></tr>
            <tr><td>Plafond</td><td style="text-align:right;">${fmtDh(client.creditLimit)}</td></tr>
            <tr><td>Échéance</td><td style="text-align:right;">${client.dueDate}</td></tr>
          </table>
          <div class="footer">${shop.ticketFooter}</div>
        </body>
      </html>
    `);
  };

  const handleAddNewClient = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newPhone.trim()) return;
    const created: CridiClient = {
      id: uid('cli'),
      name: newName.trim(),
      phone: newPhone.trim(),
      balance: Math.max(0, Number(newBalance) || 0),
      creditLimit: Math.max(50, Number(newLimit) || 500),
      dueDate: newDue || daysAheadIso(7),
      payments: [],
    };
    onAddClient(created);
    setSelectedId(created.id);
    setNewName('');
    setNewPhone('');
    setNewBalance('0');
    setShowNewClient(false);
  };

  const getStatusLabel = (c: CridiClient) => {
    if (c.balance > c.creditLimit) {
      return { text: isAr ? 'تجاوز السقف' : 'Plafond dépassé', cls: 'text-[#A63D2A] font-semibold' };
    }
    if (c.balance > 0 && c.dueDate < today) {
      return { text: isAr ? 'متأخر' : 'En retard', cls: 'text-[#A63D2A] font-semibold' };
    }
    if (c.balance >= c.creditLimit * 0.8) {
      return { text: isAr ? 'قريب من السقف' : 'Proche plafond', cls: 'text-[#9A6700] font-semibold' };
    }
    return { text: isAr ? 'منتظم' : 'À jour', cls: 'text-[#1F7143] font-medium' };
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#141A16]">
            {isAr ? 'الكريدي الذكي والتذكير التلقائي' : 'Cridi intelligent, plafonds & relances'}
          </h2>
          <p className="mt-1 text-sm text-[#5C665F]">
            {isAr
              ? 'سقوف الائتمان، تذكير بالفرنسية أو الدارجة أو العربية، وإيصال أداء فوري.'
              : 'Plafonds de crédit, alertes d’échéance, relances FR/Darija/AR et reçus imprimables.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowNewClient((v) => !v)}
          className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#1F7143] px-4 py-2 text-sm font-semibold text-white hover:bg-[#14532F]"
        >
          <Plus className="h-4 w-4" />
          {isAr ? 'زبون جديد' : 'Nouveau client'}
        </button>
      </div>

      {/* Summary strip */}
      <div className="grid grid-cols-1 divide-y divide-[#E3DDD5] rounded-xl border border-[#E3DDD5] bg-white sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <div className="p-4">
          <div className="text-xs text-[#5C665F]">{isAr ? 'مجموع الكريدي' : 'Total cridi en cours'}</div>
          <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#141A16]">
            {fmtDh(stats.totalOwed)}
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs text-[#5C665F]">{isAr ? 'متجاوزون للسقف' : 'Plafond dépassé'}</div>
          <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#A63D2A]">
            {stats.overLimit}
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs text-[#5C665F]">{isAr ? 'حسابات متأخرة' : 'Échéances en retard'}</div>
          <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#9A6700]">
            {stats.overdue}
          </div>
        </div>
      </div>

      {showNewClient && (
        <form
          onSubmit={handleAddNewClient}
          className="grid grid-cols-1 gap-3 rounded-xl border border-[#E3DDD5] bg-white p-4 sm:grid-cols-2 lg:grid-cols-6"
        >
          <input
            type="text"
            required
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder={isAr ? 'اسم الزبون' : 'Nom complet'}
            className="rounded-lg border border-[#E3DDD5] px-3 py-2 text-sm lg:col-span-2"
          />
          <input
            type="tel"
            required
            value={newPhone}
            onChange={(e) => setNewPhone(e.target.value)}
            placeholder="06XXXXXXXX"
            className="rounded-lg border border-[#E3DDD5] px-3 py-2 font-mono text-sm"
          />
          <input
            type="number"
            min="0"
            value={newBalance}
            onChange={(e) => setNewBalance(e.target.value)}
            placeholder={isAr ? 'الرصيد الحالي' : 'Solde (DH)'}
            className="rounded-lg border border-[#E3DDD5] px-3 py-2 font-mono text-sm tabular-nums"
          />
          <input
            type="number"
            min="50"
            value={newLimit}
            onChange={(e) => setNewLimit(e.target.value)}
            placeholder={isAr ? 'السقف (درهم)' : 'Plafond (DH)'}
            className="rounded-lg border border-[#E3DDD5] px-3 py-2 font-mono text-sm tabular-nums"
          />
          <button
            type="submit"
            className="rounded-lg bg-[#1F7143] px-4 py-2 text-sm font-semibold text-white hover:bg-[#14532F]"
          >
            {t.save}
          </button>
        </form>
      )}

      {/* Search + filter + reminder language */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={isAr ? 'بحث بالاسم أو الهاتف...' : 'Rechercher client ou téléphone...'}
            className="w-60 rounded-lg border border-[#E3DDD5] bg-white px-3 py-2 text-sm focus:border-[#1F7143] focus:outline-none"
          />
          <div className="flex items-center gap-1 rounded-lg bg-[#EAECEB] p-1">
            {(
              [
                ['all', isAr ? 'الكل' : 'Tous'],
                ['overdue', isAr ? 'متأخر' : 'En retard'],
                ['overlimit', isAr ? 'قريب/تجاوز' : 'Alerte plafond'],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setFilter(k)}
                className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold ${
                  filter === k ? 'bg-white text-[#141A16] shadow-xs' : 'text-[#5C665F]'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs text-[#5C665F]">
          <span>{isAr ? 'لغة التذكير:' : 'Langue relance :'}</span>
          <div className="flex items-center gap-1 rounded-lg bg-[#EAECEB] p-1">
            {(
              [
                ['fr', 'FR'],
                ['darija', 'Darija'],
                ['ar', 'عربية'],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setReminderLang(k)}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold ${
                  reminderLang === k ? 'bg-white text-[#141A16] shadow-xs' : 'text-[#5C665F]'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Main split */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="overflow-hidden rounded-xl border border-[#E3DDD5] bg-white xl:col-span-7">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-[#E3DDD5] bg-[#F6F7F6] text-xs text-[#5C665F]">
                <tr>
                  <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'الزبون' : 'Client'}</th>
                  <th className="px-3 py-2.5 text-end font-medium">{isAr ? 'الرصيد / السقف' : 'Solde / Plafond'}</th>
                  <th className="px-3 py-2.5 text-start font-medium">{isAr ? 'الحالة' : 'Statut'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E3DDD5]">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="px-4 py-8 text-center text-sm text-[#5C665F]">
                      {isAr ? 'لا يوجد زبناء مطابقون.' : 'Aucun client correspondant.'}
                    </td>
                  </tr>
                ) : (
                  filtered.map((c) => {
                    const st = getStatusLabel(c);
                    const ratio = Math.min(100, Math.round((c.balance / Math.max(1, c.creditLimit)) * 100));
                    return (
                      <tr
                        key={c.id}
                        onClick={() => setSelectedId(c.id)}
                        className={`cursor-pointer transition-colors ${
                          selected?.id === c.id ? 'bg-[#E8F5EC]/60' : 'hover:bg-[#F6F7F6]'
                        }`}
                      >
                        <td className="px-4 py-3">
                          <div className="font-semibold text-[#141A16]">{c.name}</div>
                          <div className="text-xs text-[#5C665F] tabular-nums">
                            {c.phone} · {isAr ? 'الأجل' : 'Échéance'} {c.dueDate}
                          </div>
                        </td>
                        <td className="px-3 py-3 text-end">
                          <div className="font-mono font-semibold tabular-nums text-[#141A16]">
                            {fmtDh(c.balance)}{' '}
                            <span className="text-xs font-normal text-[#5C665F]">/ {fmtDh(c.creditLimit)}</span>
                          </div>
                          <div className="ms-auto mt-1 h-1.5 w-24 overflow-hidden rounded-full bg-[#EAECEB]">
                            <div
                              className={`h-full ${
                                ratio > 100
                                  ? 'bg-[#A63D2A]'
                                  : ratio >= 80
                                    ? 'bg-[#E3A84B]'
                                    : 'bg-[#1F7143]'
                              }`}
                              style={{ width: `${ratio}%` }}
                            />
                          </div>
                        </td>
                        <td className={`whitespace-nowrap px-3 py-3 text-xs ${st.cls}`}>{st.text}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Detail & Reminder panel */}
        <div className="rounded-xl border border-[#E3DDD5] bg-white p-5 xl:col-span-5">
          {!selected ? (
            <p className="text-sm text-[#5C665F]">
              {isAr ? 'اختر زبوناً لإدارة الكريدي أو إرسال تذكير.' : 'Sélectionnez un client pour gérer son cridi ou envoyer une relance.'}
            </p>
          ) : (
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-lg font-bold text-[#141A16]">{selected.name}</h3>
                  <div className="text-xs text-[#5C665F] tabular-nums">
                    {selected.phone} · {isAr ? 'الأجل' : 'Échéance'} {selected.dueDate}
                    {selected.lastReminderDate ? ` · ${isAr ? 'آخر تذكير' : 'Relancé le'} ${selected.lastReminderDate}` : ''}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handlePrintReceipt(selected, selected.payments[0]?.amount)}
                  className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-[#E3DDD5] px-2.5 py-1.5 text-xs font-semibold text-[#141A16] hover:bg-[#F6F7F6]"
                >
                  <Printer className="h-3.5 w-3.5" />
                  {isAr ? 'إيصال' : 'Reçu'}
                </button>
              </div>

              {/* Adjust credit / repayment */}
              <div className="space-y-2 border-t border-[#E3DDD5] pt-4">
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={deltaAmount}
                    onChange={(e) => setDeltaAmount(e.target.value)}
                    placeholder={isAr ? 'المبلغ (درهم)' : 'Montant (DH)'}
                    className="rounded-lg border border-[#E3DDD5] px-3 py-2 font-mono text-sm tabular-nums"
                  />
                  <input
                    type="text"
                    value={deltaNote}
                    onChange={(e) => setDeltaNote(e.target.value)}
                    placeholder={isAr ? 'ملاحظة اختيارية' : 'Note (optionnel)'}
                    className="rounded-lg border border-[#E3DDD5] px-3 py-2 text-sm"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleAdjust('add')}
                    className="rounded-lg border border-[#A63D2A]/40 bg-[#FDF3F2] px-3 py-2 text-xs font-semibold text-[#A63D2A] hover:bg-[#FBE7E5]"
                  >
                    + {isAr ? 'إضافة كريدي' : 'Ajouter Cridi'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAdjust('pay')}
                    className="rounded-lg bg-[#1F7143] px-3 py-2 text-xs font-semibold text-white hover:bg-[#14532F]"
                  >
                    - {isAr ? 'تسجيل أداء' : 'Encaisser'}
                  </button>
                </div>
              </div>

              {/* Reminder preview & send */}
              <div className="space-y-2 border-t border-[#E3DDD5] pt-4">
                <div className="text-xs font-semibold text-[#141A16]">
                  {isAr ? 'معاينة رسالة التذكير' : 'Message de relance prêt à envoyer'}
                </div>
                <p
                  dir={reminderLang === 'fr' ? 'ltr' : 'rtl'}
                  className="rounded-lg bg-[#F6F7F6] p-3 text-xs leading-relaxed text-[#141A16]"
                >
                  {buildReminderMessage(selected, shop.shopName, reminderLang)}
                </p>
                <div className="flex flex-wrap gap-2">
                  <a
                    href={buildWhatsAppHref(
                      selected.phone,
                      buildReminderMessage(selected, shop.shopName, reminderLang),
                    )}
                    target="_blank"
                    rel="noreferrer"
                    onClick={() => handleMarkReminded(selected)}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#1F7143] px-3 py-2 text-xs font-semibold text-white hover:bg-[#14532F]"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    {t.whatsapp}
                  </a>
                  <a
                    href={buildSmsHref(
                      selected.phone,
                      buildReminderMessage(selected, shop.shopName, reminderLang),
                    )}
                    onClick={() => handleMarkReminded(selected)}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#E3DDD5] bg-white px-3 py-2 text-xs font-semibold text-[#141A16] hover:bg-[#F6F7F6]"
                  >
                    <Send className="h-3.5 w-3.5" />
                    {t.sms}
                  </a>
                  <button
                    type="button"
                    onClick={() => void handleCopy(selected)}
                    className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#E3DDD5] bg-white px-3 py-2 text-xs font-semibold text-[#141A16] hover:bg-[#F6F7F6]"
                  >
                    {copiedId === selected.id ? (
                      <Check className="h-3.5 w-3.5 text-[#1F7143]" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    {copiedId === selected.id ? t.copied : t.copy}
                  </button>
                </div>
              </div>

              {/* Recent repayments */}
              <div className="border-t border-[#E3DDD5] pt-4">
                <div className="mb-2 text-xs font-semibold text-[#141A16]">
                  {isAr ? 'آخر الدفعات المسجلة' : 'Historique des remboursements'}
                </div>
                {selected.payments.length === 0 ? (
                  <p className="text-xs text-[#5C665F]">
                    {isAr ? 'لا توجد دفعات مسجلة بعد.' : 'Aucun remboursement enregistré.'}
                  </p>
                ) : (
                  <ul className="divide-y divide-[#E3DDD5] text-xs">
                    {selected.payments.slice(0, 4).map((p) => (
                      <li key={p.id} className="flex items-center justify-between py-1.5">
                        <div>
                          <span className="font-medium text-[#141A16]">{p.note}</span>
                          <span className="ms-1 text-[#5C665F]">· {p.date}</span>
                        </div>
                        <span className="font-mono font-semibold tabular-nums text-[#1F7143]">
                          {fmtDh(p.amount)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
