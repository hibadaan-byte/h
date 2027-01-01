import React, { useMemo, useState } from 'react';
import { CheckCircle2, MessageCircle, Plus, ShoppingBag } from 'lucide-react';
import type { ProStrings } from '../i18n';
import { todayIso } from '../storage';
import type { ProLang, PurchaseOrder, ShopSettings, Supplier, WholesaleQuote } from '../types';
import { buildWhatsAppHref, fmtDh, uid } from '../utils';

interface Props {
  lang: ProLang;
  t: ProStrings;
  shop: ShopSettings;
  operatorName: string;
  suppliers: Supplier[];
  quotes: WholesaleQuote[];
  orders: PurchaseOrder[];
  onAddSupplier: (s: Supplier) => void;
  onPaySupplierDebt: (supplierId: string, amount: number) => void;
  onCreateOrder: (po: PurchaseOrder) => void;
  onMarkOrderDelivered: (poId: string) => void;
}

export const SuppliersB2BPanel: React.FC<Props> = ({
  lang,
  t,
  shop,
  operatorName,
  suppliers,
  quotes,
  orders,
  onAddSupplier,
  onPaySupplierDebt,
  onCreateOrder,
  onMarkOrderDelivered,
}) => {
  const isAr = lang === 'ar';
  const [orderQty, setOrderQty] = useState<Record<string, number>>({});
  const [showAddSup, setShowAddSup] = useState(false);
  const [supName, setSupName] = useState('');
  const [supCat, setSupCat] = useState('');
  const [supPhone, setSupPhone] = useState('');
  const [supCity, setSupCity] = useState('Marrakech');
  const [debtPayId, setDebtPayId] = useState<string | null>(null);
  const [debtPayAmt, setDebtPayAmt] = useState('');

  const lowStockCount = useMemo(
    () => quotes.filter((q) => q.currentStock <= q.reorderLevel).length,
    [quotes],
  );
  const totalDebt = useMemo(() => suppliers.reduce((acc, s) => acc + s.debt, 0), [suppliers]);

  const getBestQuote = (q: WholesaleQuote) => {
    const sorted = [...q.prices].sort((a, b) => a.unitCost - b.unitCost);
    const best = sorted[0];
    const sup = suppliers.find((s) => s.id === best?.supplierId);
    return { best, supplier: sup };
  };

  const handleGenerateOrder = (q: WholesaleQuote) => {
    const { best, supplier } = getBestQuote(q);
    if (!best || !supplier) return;
    const qty = Math.max(1, orderQty[q.id] ?? Math.max(1, q.reorderLevel - q.currentStock + 4));
    const po: PurchaseOrder = {
      id: uid('po'),
      date: todayIso(),
      supplierId: supplier.id,
      supplierName: supplier.name,
      status: 'brouillon',
      lines: [{ productName: q.productName, unit: q.unit, qty, unitCost: best.unitCost }],
      total: qty * best.unitCost,
      createdBy: operatorName,
    };
    onCreateOrder(po);
  };

  const handleGenerateLowStockOrders = () => {
    const grouped = new Map<string, { supplier: Supplier; lines: PurchaseOrder['lines'] }>();
    quotes
      .filter((q) => q.currentStock <= q.reorderLevel)
      .forEach((q) => {
        const { best, supplier } = getBestQuote(q);
        if (!best || !supplier) return;
        const qty = Math.max(4, q.reorderLevel - q.currentStock + 4);
        const existing = grouped.get(supplier.id) ?? { supplier, lines: [] };
        existing.lines.push({ productName: q.productName, unit: q.unit, qty, unitCost: best.unitCost });
        grouped.set(supplier.id, existing);
      });

    grouped.forEach(({ supplier, lines }) => {
      const total = lines.reduce((acc, l) => acc + l.qty * l.unitCost, 0);
      onCreateOrder({
        id: uid('po'),
        date: todayIso(),
        supplierId: supplier.id,
        supplierName: supplier.name,
        status: 'brouillon',
        lines,
        total,
        createdBy: operatorName,
      });
    });
  };

  const buildOrderWhatsApp = (po: PurchaseOrder) => {
    const sup = suppliers.find((s) => s.id === po.supplierId);
    const itemsText = po.lines
      .map((l) => `- ${l.productName} : ${l.qty} × ${l.unit} (${fmtDh(l.unitCost)})`)
      .join('\n');
    const msg = `Bonjour ${po.supplierName}, commande de ${shop.shopName} (${shop.address}) :\n${itemsText}\nTotal estimé : ${fmtDh(po.total)}\nMerci de confirmer la livraison.`;
    return buildWhatsAppHref(sup?.phone ?? '', msg);
  };

  const handleAddSupplier = (e: React.FormEvent) => {
    e.preventDefault();
    if (!supName.trim() || !supPhone.trim()) return;
    onAddSupplier({
      id: uid('sup'),
      name: supName.trim(),
      category: supCat.trim() || 'Épicerie',
      phone: supPhone.trim(),
      city: supCity.trim() || 'Marrakech',
      debt: 0,
      leadTimeDays: 1,
    });
    setSupName('');
    setSupCat('');
    setSupPhone('');
    setShowAddSup(false);
  };

  const handlePayDebt = (id: string) => {
    const amt = Number(debtPayAmt);
    if (!Number.isFinite(amt) || amt <= 0) return;
    onPaySupplierDebt(id, amt);
    setDebtPayId(null);
    setDebtPayAmt('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#141A16]">
            {isAr ? 'الموردون ومقارنة أثمنة الجملة B2B' : 'Fournisseurs & réapprovisionnement B2B'}
          </h2>
          <p className="mt-1 text-sm text-[#5C665F]">
            {isAr
              ? 'مقارنة أسعار الجملة، تنبيهات نفاذ المخزون، وإنشاء طلبية واتساب بنقرة واحدة.'
              : 'Comparaison des prix de gros, alertes de rupture, dettes fournisseurs et bons de commande WhatsApp.'}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleGenerateLowStockOrders}
            disabled={lowStockCount === 0}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#1F7143] px-4 py-2 text-xs font-semibold text-white hover:bg-[#14532F] disabled:opacity-50"
          >
            <ShoppingBag className="h-3.5 w-3.5" />
            {isAr
              ? `توليد طلبية للمخزون المنخفض (${lowStockCount})`
              : `Commander ruptures (${lowStockCount})`}
          </button>
          <button
            type="button"
            onClick={() => setShowAddSup((v) => !v)}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#E3DDD5] bg-white px-3 py-2 text-xs font-semibold text-[#141A16] hover:bg-[#F6F7F6]"
          >
            <Plus className="h-3.5 w-3.5" />
            {isAr ? 'مورد جديد' : 'Nouveau fournisseur'}
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 divide-y divide-[#E3DDD5] rounded-xl border border-[#E3DDD5] bg-white sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <div className="p-4">
          <div className="text-xs text-[#5C665F]">{isAr ? 'تنبيهات نفاذ المخزون' : 'Produits sous seuil'}</div>
          <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#A63D2A]">
            {lowStockCount}
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs text-[#5C665F]">{isAr ? 'ديون الموردين' : 'Dettes fournisseurs'}</div>
          <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#141A16]">
            {fmtDh(totalDebt)}
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs text-[#5C665F]">{isAr ? 'طلبات التموين' : 'Bons de commande'}</div>
          <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#1F7143]">
            {orders.length}
          </div>
        </div>
      </div>

      {showAddSup && (
        <form
          onSubmit={handleAddSupplier}
          className="grid grid-cols-1 gap-3 rounded-xl border border-[#E3DDD5] bg-white p-4 sm:grid-cols-2 lg:grid-cols-5"
        >
          <input
            required
            value={supName}
            onChange={(e) => setSupName(e.target.value)}
            placeholder={isAr ? 'اسم المورد' : 'Nom du grossiste'}
            className="rounded-lg border border-[#E3DDD5] px-3 py-2 text-sm"
          />
          <input
            value={supCat}
            onChange={(e) => setSupCat(e.target.value)}
            placeholder={isAr ? 'التخصص' : 'Catégorie'}
            className="rounded-lg border border-[#E3DDD5] px-3 py-2 text-sm"
          />
          <input
            required
            value={supPhone}
            onChange={(e) => setSupPhone(e.target.value)}
            placeholder="06XXXXXXXX"
            className="rounded-lg border border-[#E3DDD5] px-3 py-2 font-mono text-sm"
          />
          <input
            value={supCity}
            onChange={(e) => setSupCity(e.target.value)}
            placeholder={isAr ? 'المدينة' : 'Ville'}
            className="rounded-lg border border-[#E3DDD5] px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="rounded-lg bg-[#1F7143] px-4 py-2 text-sm font-semibold text-white hover:bg-[#14532F]"
          >
            {t.save}
          </button>
        </form>
      )}

      {/* Wholesale comparison table */}
      <div className="overflow-hidden rounded-xl border border-[#E3DDD5] bg-white">
        <div className="border-b border-[#E3DDD5] px-4 py-3">
          <h3 className="text-sm font-bold text-[#141A16]">
            {isAr ? 'مقارنة أثمنة الجملة وإعادة التموين' : 'Comparateur prix de gros & réapprovisionnement'}
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-[#E3DDD5] bg-[#F6F7F6] text-xs text-[#5C665F]">
              <tr>
                <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'المنتج' : 'Produit'}</th>
                <th className="px-3 py-2.5 text-end font-medium">{isAr ? 'المخزون' : 'Stock / Seuil'}</th>
                <th className="px-3 py-2.5 text-start font-medium">{isAr ? 'أحسن ثمن جملة' : 'Meilleur prix gros'}</th>
                <th className="px-3 py-2.5 text-end font-medium">{isAr ? 'الكمية' : 'Qté'}</th>
                <th className="px-4 py-2.5 text-end font-medium"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E3DDD5]">
              {quotes.map((q) => {
                const { best, supplier } = getBestQuote(q);
                const isLow = q.currentStock <= q.reorderLevel;
                const defaultQty = Math.max(1, q.reorderLevel - q.currentStock + 4);
                return (
                  <tr key={q.id} className="hover:bg-[#F6F7F6]/60">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-[#141A16]">{q.productName}</div>
                      <div className="text-xs text-[#5C665F]">
                        {q.unit} · {q.sku}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-end font-mono tabular-nums">
                      <span className={isLow ? 'font-bold text-[#A63D2A]' : 'text-[#141A16]'}>
                        {q.currentStock}
                      </span>{' '}
                      <span className="text-xs text-[#5C665F]">/ {q.reorderLevel}</span>
                      {isLow && (
                        <div className="text-[11px] font-medium text-[#A63D2A]">
                          {isAr ? 'مخزون منخفض' : 'À commander'}
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      {best && supplier ? (
                        <div>
                          <span className="font-mono font-semibold tabular-nums text-[#1F7143]">
                            {fmtDh(best.unitCost)}
                          </span>{' '}
                          <span className="text-xs text-[#5C665F]">· {supplier.name}</span>
                        </div>
                      ) : (
                        <span className="text-xs text-[#5C665F]">—</span>
                      )}
                    </td>
                    <td className="px-3 py-3 text-end">
                      <input
                        type="number"
                        min="1"
                        value={orderQty[q.id] ?? defaultQty}
                        onChange={(e) =>
                          setOrderQty((prev) => ({ ...prev, [q.id]: Number(e.target.value) || 1 }))
                        }
                        className="w-16 rounded-lg border border-[#E3DDD5] px-2 py-1 text-end font-mono text-xs tabular-nums"
                      />
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-end">
                      <button
                        type="button"
                        onClick={() => handleGenerateOrder(q)}
                        className="rounded-lg border border-[#1F7143]/30 bg-[#E8F5EC] px-3 py-1.5 text-xs font-semibold text-[#14532F] hover:bg-[#D5ECDC]"
                      >
                        {isAr ? 'إنشاء طلبية' : 'Bon commande'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Bottom split: Suppliers & Orders */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <div className="overflow-hidden rounded-xl border border-[#E3DDD5] bg-white">
          <div className="border-b border-[#E3DDD5] px-4 py-3">
            <h3 className="text-sm font-bold text-[#141A16]">
              {isAr ? 'لائحة الموردين والديون' : 'Annuaire fournisseurs & dettes'}
            </h3>
          </div>
          <ul className="divide-y divide-[#E3DDD5]">
            {suppliers.map((s) => (
              <li key={s.id} className="p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-semibold text-[#141A16]">{s.name}</div>
                    <div className="text-xs text-[#5C665F]">
                      {s.category} · {s.city} · {s.phone} · {isAr ? 'التسليم' : 'Délai'} {s.leadTimeDays}j
                    </div>
                  </div>
                  <div className="text-end">
                    <div className="text-xs text-[#5C665F]">{isAr ? 'الدين المتبقي' : 'Dette'}</div>
                    <div className={`font-mono text-sm font-bold tabular-nums ${s.debt > 0 ? 'text-[#A63D2A]' : 'text-[#1F7143]'}`}>
                      {fmtDh(s.debt)}
                    </div>
                  </div>
                </div>
                {s.debt > 0 && (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    {debtPayId === s.id ? (
                      <>
                        <input
                          type="number"
                          min="1"
                          value={debtPayAmt}
                          onChange={(e) => setDebtPayAmt(e.target.value)}
                          placeholder={isAr ? 'المبلغ' : 'Montant (DH)'}
                          className="w-32 rounded-lg border border-[#E3DDD5] px-2.5 py-1.5 font-mono text-xs tabular-nums"
                        />
                        <button
                          type="button"
                          onClick={() => handlePayDebt(s.id)}
                          className="rounded-lg bg-[#1F7143] px-3 py-1.5 text-xs font-semibold text-white"
                        >
                          {t.save}
                        </button>
                        <button
                          type="button"
                          onClick={() => setDebtPayId(null)}
                          className="rounded-lg border border-[#E3DDD5] px-2.5 py-1.5 text-xs text-[#5C665F]"
                        >
                          {t.cancel}
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setDebtPayId(s.id)}
                        className="rounded-lg border border-[#E3DDD5] px-3 py-1.5 text-xs font-semibold text-[#141A16] hover:bg-[#F6F7F6]"
                      >
                        {isAr ? 'تسجيل أداء للمورد' : 'Régler une partie'}
                      </button>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        </div>

        <div className="overflow-hidden rounded-xl border border-[#E3DDD5] bg-white">
          <div className="border-b border-[#E3DDD5] px-4 py-3">
            <h3 className="text-sm font-bold text-[#141A16]">
              {isAr ? 'طلبيات التموين (Bons de commande)' : 'Bons de commande'}
            </h3>
          </div>
          {orders.length === 0 ? (
            <p className="p-6 text-center text-sm text-[#5C665F]">
              {isAr ? 'لا توجد طلبيات بعد.' : 'Aucun bon de commande créé.'}
            </p>
          ) : (
            <ul className="divide-y divide-[#E3DDD5]">
              {orders.map((po) => (
                <li key={po.id} className="space-y-2 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-semibold text-[#141A16]">{po.supplierName}</div>
                      <div className="text-xs text-[#5C665F]">
                        {po.date} · {po.lines.length} {isAr ? 'منتجات' : 'lignes'} ·{' '}
                        {po.status === 'livree'
                          ? isAr ? 'تم التسليم' : 'Livrée'
                          : isAr ? 'مسودة' : 'À envoyer'}
                      </div>
                    </div>
                    <div className="font-mono text-sm font-bold tabular-nums text-[#141A16]">
                      {fmtDh(po.total)}
                    </div>
                  </div>
                  <div className="text-xs text-[#5C665F]">
                    {po.lines.map((l) => `${l.productName} (×${l.qty})`).join(' · ')}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <a
                      href={buildOrderWhatsApp(po)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#1F7143] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#14532F]"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      {isAr ? 'إرسال عبر واتساب' : 'Envoyer WhatsApp'}
                    </a>
                    {po.status !== 'livree' && (
                      <button
                        type="button"
                        onClick={() => onMarkOrderDelivered(po.id)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#E3DDD5] px-3 py-1.5 text-xs font-semibold text-[#141A16] hover:bg-[#F6F7F6]"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#1F7143]" />
                        {isAr ? 'تم الاستلام' : 'Marquer livrée'}
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};
