import React, { useMemo, useState } from 'react';
import { Calculator, Download, Plus, Trash2 } from 'lucide-react';
import type { ProStrings } from '../i18n';
import { daysAgoIso, todayIso } from '../storage';
import type { ExpenseCategory, ExpenseEntry, OperatorRole, ProLang, SaleEntry } from '../types';
import { exportCsv, fmtDh, uid } from '../utils';

interface Props {
  lang: ProLang;
  t: ProStrings;
  role: OperatorRole;
  operatorName: string;
  sales: SaleEntry[];
  expenses: ExpenseEntry[];
  onAddSale: (entry: SaleEntry) => void;
  onDeleteSale: (id: string) => void;
  onAddExpense: (entry: ExpenseEntry) => void;
  onDeleteExpense: (id: string) => void;
}

const EXPENSE_LABELS: Record<ExpenseCategory, { fr: string; ar: string }> = {
  loyer: { fr: 'Loyer', ar: 'الكراء' },
  energie: { fr: 'Électricité / Eau', ar: 'الكهرباء / الماء' },
  transport: { fr: 'Transport / Grossiste', ar: 'النقل / الجملة' },
  salaires: { fr: 'Salaires / Aides', ar: 'الأجور' },
  perte: { fr: 'Pertes / Casse', ar: 'الخسائر / التلف' },
  autre: { fr: 'Autre dépense', ar: 'مصاريف أخرى' },
};

type PeriodKey = 'today' | '7d' | '30d' | 'all';

export const ProfitExpensesPanel: React.FC<Props> = ({
  lang,
  t,
  role,
  operatorName,
  sales,
  expenses,
  onAddSale,
  onDeleteSale,
  onAddExpense,
  onDeleteExpense,
}) => {
  const isAr = lang === 'ar';
  const [period, setPeriod] = useState<PeriodKey>('today');
  const [mode, setMode] = useState<'sale' | 'expense' | 'calc'>('sale');

  // Sale form
  const [saleLabel, setSaleLabel] = useState('');
  const [saleRevenue, setSaleRevenue] = useState('');
  const [saleCost, setSaleCost] = useState('');
  const [salePayment, setSalePayment] = useState<'cash' | 'cridi' | 'card'>('cash');

  // Expense form
  const [expCategory, setExpCategory] = useState<ExpenseCategory>('transport');
  const [expLabel, setExpLabel] = useState('');
  const [expAmount, setExpAmount] = useState('');

  // Margin calculator
  const [buyPrice, setBuyPrice] = useState('82.5');
  const [sellPrice, setSellPrice] = useState('92');
  const [calcQty, setCalcQty] = useState('12');

  const cutoffDate = useMemo(() => {
    if (period === 'today') return todayIso();
    if (period === '7d') return daysAgoIso(6);
    if (period === '30d') return daysAgoIso(29);
    return '0000-01-01';
  }, [period]);

  const filteredSales = useMemo(
    () => sales.filter((s) => s.date >= cutoffDate).sort((a, b) => b.date.localeCompare(a.date)),
    [sales, cutoffDate],
  );
  const filteredExpenses = useMemo(
    () => expenses.filter((e) => e.date >= cutoffDate).sort((a, b) => b.date.localeCompare(a.date)),
    [expenses, cutoffDate],
  );

  const summary = useMemo(() => {
    const revenue = filteredSales.reduce((acc, s) => acc + s.revenue, 0);
    const cost = filteredSales.reduce((acc, s) => acc + s.cost, 0);
    const grossMargin = revenue - cost;
    const totalExpenses = filteredExpenses.reduce((acc, e) => acc + e.amount, 0);
    const netProfit = grossMargin - totalExpenses;
    const marginPct = revenue > 0 ? (grossMargin / revenue) * 100 : 0;
    const netPct = revenue > 0 ? (netProfit / revenue) * 100 : 0;
    return { revenue, cost, grossMargin, totalExpenses, netProfit, marginPct, netPct };
  }, [filteredSales, filteredExpenses]);

  const handleSaleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const rev = Number(saleRevenue);
    const cst = Number(saleCost);
    if (!saleLabel.trim() || !Number.isFinite(rev) || rev <= 0 || !Number.isFinite(cst) || cst < 0) return;
    onAddSale({
      id: uid('sale'),
      date: todayIso(),
      label: saleLabel.trim(),
      revenue: rev,
      cost: cst,
      payment: salePayment,
      operator: operatorName,
    });
    setSaleLabel('');
    setSaleRevenue('');
    setSaleCost('');
  };

  const handleExpenseSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(expAmount);
    if (!expLabel.trim() || !Number.isFinite(amt) || amt <= 0) return;
    onAddExpense({
      id: uid('exp'),
      date: todayIso(),
      category: expCategory,
      label: expLabel.trim(),
      amount: amt,
      operator: operatorName,
    });
    setExpLabel('');
    setExpAmount('');
  };

  const handleExport = () => {
    const rows: Array<Array<string | number>> = [];
    filteredSales.forEach((s) =>
      rows.push([s.date, 'VENTE', s.label, s.revenue, s.cost, s.revenue - s.cost, s.payment, s.operator]),
    );
    filteredExpenses.forEach((ex) =>
      rows.push([ex.date, 'DEPENSE', ex.label, 0, ex.amount, -ex.amount, ex.category, ex.operator]),
    );
    exportCsv(
      `hanout-benefice-${period}-${todayIso()}.csv`,
      ['Date', 'Type', 'Libellé', 'CA (DH)', 'Coût/Dépense (DH)', 'Impact (DH)', 'Détail', 'Opérateur'],
      rows,
    );
  };

  const buy = Number(buyPrice) || 0;
  const sell = Number(sellPrice) || 0;
  const qty = Number(calcQty) || 0;
  const unitMargin = sell - buy;
  const unitMarginPct = sell > 0 ? (unitMargin / sell) * 100 : 0;
  const totalMargin = unitMargin * qty;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#141A16]">
            {isAr ? 'كم ربحت فعلياً؟' : 'Combien j’ai vraiment gagné ?'}
          </h2>
          <p className="mt-1 text-sm text-[#5C665F]">
            {isAr
              ? 'متابعة رقم المعاملات، ثمن الشراء، المصاريف اليومية والربح الصافي.'
              : 'Suivi du chiffre d’affaires, coût d’achat réel, dépenses quotidiennes et bénéfice net.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg bg-[#EAECEB] p-1">
            {(
              [
                ['today', isAr ? 'اليوم' : 'Aujourd’hui'],
                ['7d', isAr ? '7 أيام' : '7 jours'],
                ['30d', isAr ? '30 يوماً' : '30 jours'],
                ['all', isAr ? 'الكل' : 'Tout'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setPeriod(key)}
                className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  period === key
                    ? 'bg-white text-[#141A16] shadow-xs'
                    : 'text-[#5C665F] hover:text-[#141A16]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#E3DDD5] bg-white px-3 py-2 text-xs font-semibold text-[#141A16] hover:bg-[#F6F7F6]"
          >
            <Download className="h-3.5 w-3.5" />
            {t.exportCsv}
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 divide-y divide-[#E3DDD5] rounded-xl border border-[#E3DDD5] bg-white sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
        <div className="p-4">
          <div className="text-xs font-medium text-[#5C665F]">{isAr ? 'رقم المعاملات' : 'Chiffre d’affaires'}</div>
          <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#141A16]">
            {fmtDh(summary.revenue)}
          </div>
          <div className="mt-1 text-xs text-[#5C665F] tabular-nums">
            {filteredSales.length} {isAr ? 'عملية بيع' : 'entrées de vente'}
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs font-medium text-[#5C665F]">{isAr ? 'الهامش الإجمالي' : 'Marge brute'}</div>
          <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#141A16]">
            {fmtDh(summary.grossMargin)}
          </div>
          <div className="mt-1 text-xs text-[#5C665F] tabular-nums">
            {summary.marginPct.toFixed(1)}% {isAr ? 'من المبيعات' : 'du CA'} · {isAr ? 'التكلفة' : 'Coût'} {fmtDh(summary.cost)}
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs font-medium text-[#5C665F]">{isAr ? 'المصاريف والخسائر' : 'Dépenses & pertes'}</div>
          <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#A63D2A]">
            {fmtDh(summary.totalExpenses)}
          </div>
          <div className="mt-1 text-xs text-[#5C665F] tabular-nums">
            {filteredExpenses.length} {isAr ? 'مصاريف مسجلة' : 'dépenses enregistrées'}
          </div>
        </div>
        <div className="bg-[#E8F5EC]/50 p-4">
          <div className="text-xs font-semibold text-[#14532F]">{isAr ? 'الربح الصافي الحقيقي' : 'Bénéfice net réel'}</div>
          <div
            className={`mt-1 font-mono text-2xl font-bold tabular-nums ${
              summary.netProfit >= 0 ? 'text-[#1F7143]' : 'text-[#A63D2A]'
            }`}
          >
            {fmtDh(summary.netProfit)}
          </div>
          <div className="mt-1 text-xs text-[#14532F] tabular-nums">
            {summary.netPct.toFixed(1)}% {isAr ? 'صافي الربح' : 'marge nette'}
          </div>
        </div>
      </div>

      {/* Action Mode Switch + Forms */}
      <div className="rounded-xl border border-[#E3DDD5] bg-white p-5">
        <div className="mb-4 flex flex-wrap items-center gap-1 rounded-lg bg-[#EAECEB] p-1 w-fit">
          <button
            type="button"
            onClick={() => setMode('sale')}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold ${
              mode === 'sale' ? 'bg-white text-[#141A16] shadow-xs' : 'text-[#5C665F]'
            }`}
          >
            <Plus className="h-3.5 w-3.5" />
            {isAr ? 'إضافة مبيعات' : 'Ajouter une vente'}
          </button>
          <button
            type="button"
            onClick={() => setMode('expense')}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold ${
              mode === 'expense' ? 'bg-white text-[#141A16] shadow-xs' : 'text-[#5C665F]'
            }`}
          >
            <Plus className="h-3.5 w-3.5" />
            {isAr ? 'إضافة مصروف' : 'Ajouter une dépense'}
          </button>
          <button
            type="button"
            onClick={() => setMode('calc')}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold ${
              mode === 'calc' ? 'bg-white text-[#141A16] shadow-xs' : 'text-[#5C665F]'
            }`}
          >
            <Calculator className="h-3.5 w-3.5" />
            {isAr ? 'حاسبة الهامش' : 'Calculateur de marge'}
          </button>
        </div>

        {mode === 'sale' && (
          <form onSubmit={handleSaleSubmit} className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <input
              type="text"
              required
              value={saleLabel}
              onChange={(e) => setSaleLabel(e.target.value)}
              placeholder={isAr ? 'وصف البيع (مثال: مبيعات الصباح)' : 'Libellé (ex: Ventes après-midi)'}
              className="rounded-lg border border-[#E3DDD5] px-3 py-2 text-sm text-[#141A16] focus:border-[#1F7143] focus:outline-none lg:col-span-2"
            />
            <input
              type="number"
              step="0.01"
              min="0"
              required
              value={saleRevenue}
              onChange={(e) => setSaleRevenue(e.target.value)}
              placeholder={isAr ? 'ثمن البيع (درهم)' : 'CA vente (DH)'}
              className="rounded-lg border border-[#E3DDD5] px-3 py-2 font-mono text-sm tabular-nums focus:border-[#1F7143] focus:outline-none"
            />
            <input
              type="number"
              step="0.01"
              min="0"
              required
              value={saleCost}
              onChange={(e) => setSaleCost(e.target.value)}
              placeholder={isAr ? 'ثمن الشراء (درهم)' : 'Coût d’achat (DH)'}
              className="rounded-lg border border-[#E3DDD5] px-3 py-2 font-mono text-sm tabular-nums focus:border-[#1F7143] focus:outline-none"
            />
            <div className="flex gap-2">
              <select
                value={salePayment}
                onChange={(e) => setSalePayment(e.target.value as 'cash' | 'cridi' | 'card')}
                className="w-full rounded-lg border border-[#E3DDD5] bg-white px-2 py-2 text-sm focus:border-[#1F7143] focus:outline-none"
              >
                <option value="cash">{isAr ? 'نقداً' : 'Espèces'}</option>
                <option value="cridi">{isAr ? 'كريدي' : 'Cridi'}</option>
                <option value="card">{isAr ? 'بطاقة' : 'Carte'}</option>
              </select>
              <button
                type="submit"
                className="whitespace-nowrap rounded-lg bg-[#1F7143] px-4 py-2 text-sm font-semibold text-white hover:bg-[#14532F]"
              >
                {t.save}
              </button>
            </div>
          </form>
        )}

        {mode === 'expense' && (
          <form onSubmit={handleExpenseSubmit} className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <select
              value={expCategory}
              onChange={(e) => setExpCategory(e.target.value as ExpenseCategory)}
              className="rounded-lg border border-[#E3DDD5] bg-white px-3 py-2 text-sm focus:border-[#1F7143] focus:outline-none"
            >
              {(Object.keys(EXPENSE_LABELS) as ExpenseCategory[]).map((cat) => (
                <option key={cat} value={cat}>
                  {isAr ? EXPENSE_LABELS[cat].ar : EXPENSE_LABELS[cat].fr}
                </option>
              ))}
            </select>
            <input
              type="text"
              required
              value={expLabel}
              onChange={(e) => setExpLabel(e.target.value)}
              placeholder={isAr ? 'تفصيل المصروف (مثال: نقل السلعة)' : 'Détail (ex: Livraison grossiste)'}
              className="rounded-lg border border-[#E3DDD5] px-3 py-2 text-sm text-[#141A16] focus:border-[#1F7143] focus:outline-none lg:col-span-2"
            />
            <input
              type="number"
              step="0.01"
              min="0"
              required
              value={expAmount}
              onChange={(e) => setExpAmount(e.target.value)}
              placeholder={isAr ? 'المبلغ (درهم)' : 'Montant (DH)'}
              className="rounded-lg border border-[#E3DDD5] px-3 py-2 font-mono text-sm tabular-nums focus:border-[#1F7143] focus:outline-none"
            />
            <button
              type="submit"
              className="whitespace-nowrap rounded-lg bg-[#1F7143] px-4 py-2 text-sm font-semibold text-white hover:bg-[#14532F]"
            >
              {t.save}
            </button>
          </form>
        )}

        {mode === 'calc' && (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="grid grid-cols-3 gap-3">
              <label className="block">
                <span className="text-xs font-medium text-[#5C665F]">
                  {isAr ? 'ثمن الشراء' : 'Prix d’achat (DH)'}
                </span>
                <input
                  type="number"
                  step="0.01"
                  value={buyPrice}
                  onChange={(e) => setBuyPrice(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#E3DDD5] px-3 py-2 font-mono text-sm tabular-nums"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-[#5C665F]">
                  {isAr ? 'ثمن البيع' : 'Prix de vente (DH)'}
                </span>
                <input
                  type="number"
                  step="0.01"
                  value={sellPrice}
                  onChange={(e) => setSellPrice(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#E3DDD5] px-3 py-2 font-mono text-sm tabular-nums"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-[#5C665F]">
                  {isAr ? 'الكمية' : 'Quantité'}
                </span>
                <input
                  type="number"
                  min="1"
                  value={calcQty}
                  onChange={(e) => setCalcQty(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#E3DDD5] px-3 py-2 font-mono text-sm tabular-nums"
                />
              </label>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#E3DDD5] pt-3 lg:border-t-0 lg:border-s lg:pt-0 lg:ps-5">
              <div>
                <div className="text-xs text-[#5C665F]">{isAr ? 'الربح للوحدة' : 'Marge par unité'}</div>
                <div className={`font-mono text-lg font-bold tabular-nums ${unitMargin >= 0 ? 'text-[#1F7143]' : 'text-[#A63D2A]'}`}>
                  {fmtDh(unitMargin)} ({unitMarginPct.toFixed(1)}%)
                </div>
              </div>
              <div>
                <div className="text-xs text-[#5C665F]">{isAr ? 'مجموع الربح للكمية' : 'Marge totale du lot'}</div>
                <div className={`font-mono text-lg font-bold tabular-nums ${totalMargin >= 0 ? 'text-[#1F7143]' : 'text-[#A63D2A]'}`}>
                  {fmtDh(totalMargin)}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Ledger Tables */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <div className="overflow-hidden rounded-xl border border-[#E3DDD5] bg-white">
          <div className="flex items-center justify-between border-b border-[#E3DDD5] px-4 py-3">
            <h3 className="text-sm font-bold text-[#141A16]">
              {isAr ? 'سجل المبيعات والهوامش' : 'Journal des ventes & marges'}
            </h3>
            <span className="text-xs text-[#5C665F] tabular-nums">{filteredSales.length}</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-[#E3DDD5] bg-[#F6F7F6] text-xs text-[#5C665F]">
                <tr>
                  <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'الوصف' : 'Libellé'}</th>
                  <th className="px-3 py-2.5 text-end font-medium">{isAr ? 'البيع' : 'CA'}</th>
                  <th className="px-3 py-2.5 text-end font-medium">{isAr ? 'الهامش' : 'Marge'}</th>
                  {role === 'patron' && <th className="px-3 py-2.5 text-end font-medium"></th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E3DDD5]">
                {filteredSales.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-6 text-center text-sm text-[#5C665F]">
                      {isAr ? 'لا توجد مبيعات في هذه الفترة.' : 'Aucune vente enregistrée sur cette période.'}
                    </td>
                  </tr>
                ) : (
                  filteredSales.map((s) => (
                    <tr key={s.id} className="hover:bg-[#F6F7F6]/60">
                      <td className="px-4 py-2.5">
                        <div className="font-medium text-[#141A16]">{s.label}</div>
                        <div className="text-xs text-[#5C665F]">
                          {s.date} · {s.payment} · {s.operator}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-end font-mono tabular-nums text-[#141A16]">
                        {fmtDh(s.revenue)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-end font-mono font-semibold tabular-nums text-[#1F7143]">
                        {fmtDh(s.revenue - s.cost)}
                      </td>
                      {role === 'patron' && (
                        <td className="px-3 py-2.5 text-end">
                          <button
                            type="button"
                            onClick={() => onDeleteSale(s.id)}
                            aria-label={t.delete}
                            className="rounded p-1.5 text-[#5C665F] hover:bg-[#FEECEC] hover:text-[#A63D2A]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="overflow-hidden rounded-xl border border-[#E3DDD5] bg-white">
          <div className="flex items-center justify-between border-b border-[#E3DDD5] px-4 py-3">
            <h3 className="text-sm font-bold text-[#141A16]">
              {isAr ? 'سجل المصاريف والخسائر' : 'Journal des dépenses & pertes'}
            </h3>
            <span className="text-xs text-[#5C665F] tabular-nums">{filteredExpenses.length}</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-[#E3DDD5] bg-[#F6F7F6] text-xs text-[#5C665F]">
                <tr>
                  <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'المصروف' : 'Dépense'}</th>
                  <th className="px-3 py-2.5 text-end font-medium">{isAr ? 'المبلغ' : 'Montant'}</th>
                  {role === 'patron' && <th className="px-3 py-2.5 text-end font-medium"></th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E3DDD5]">
                {filteredExpenses.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="px-4 py-6 text-center text-sm text-[#5C665F]">
                      {isAr ? 'لا توجد مصاريف في هذه الفترة.' : 'Aucune dépense enregistrée sur cette période.'}
                    </td>
                  </tr>
                ) : (
                  filteredExpenses.map((ex) => (
                    <tr key={ex.id} className="hover:bg-[#F6F7F6]/60">
                      <td className="px-4 py-2.5">
                        <div className="font-medium text-[#141A16]">{ex.label}</div>
                        <div className="text-xs text-[#5C665F]">
                          {ex.date} · {isAr ? EXPENSE_LABELS[ex.category].ar : EXPENSE_LABELS[ex.category].fr} · {ex.operator}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-end font-mono font-semibold tabular-nums text-[#A63D2A]">
                        -{fmtDh(ex.amount)}
                      </td>
                      {role === 'patron' && (
                        <td className="px-3 py-2.5 text-end">
                          <button
                            type="button"
                            onClick={() => onDeleteExpense(ex.id)}
                            aria-label={t.delete}
                            className="rounded p-1.5 text-[#5C665F] hover:bg-[#FEECEC] hover:text-[#A63D2A]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
