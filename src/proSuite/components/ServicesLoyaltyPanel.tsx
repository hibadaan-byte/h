import React, { useMemo, useState } from 'react';
import { Award, MessageCircle, Plus, Wallet } from 'lucide-react';
import type { ProStrings } from '../i18n';
import { nowTime, todayIso } from '../storage';
import type {
  LoyaltyConfig,
  LoyaltyMember,
  ProLang,
  ServiceTx,
  ServiceType,
  ShopSettings,
} from '../types';
import { buildWhatsAppHref, fmtDh, uid } from '../utils';

interface Props {
  lang: ProLang;
  t: ProStrings;
  shop: ShopSettings;
  operatorName: string;
  serviceTxs: ServiceTx[];
  loyaltyMembers: LoyaltyMember[];
  loyaltyConfig: LoyaltyConfig;
  onUpdateShop: (patch: Partial<ShopSettings>) => void;
  onAddServiceTx: (tx: ServiceTx) => void;
  onAddLoyaltyMember: (member: LoyaltyMember) => void;
  onUpdateLoyaltyMember: (member: LoyaltyMember) => void;
  onUpdateLoyaltyConfig: (cfg: LoyaltyConfig) => void;
}

const SERVICE_META: Record<ServiceType, { fr: string; ar: string; ratePct: number }> = {
  recharge_iam: { fr: 'Recharge Maroc Telecom', ar: 'تعبئة اتصالات المغرب', ratePct: 4.5 },
  recharge_orange: { fr: 'Recharge Orange', ar: 'تعبئة أورنج', ratePct: 4.5 },
  recharge_inwi: { fr: 'Recharge inwi', ar: 'تعبئة إنوي', ratePct: 4.5 },
  facture_eau_elec: { fr: 'Facture Eau / Élec', ar: 'فاتورة الماء والكهرباء', ratePct: 1.8 },
  facture_internet: { fr: 'Facture Internet / Fibre', ar: 'فاتورة الإنترنت', ratePct: 2.0 },
  transfert_cashplus: { fr: 'Cash Plus / Transfert', ar: 'كاش بلوس / تحويل', ratePct: 2.0 },
  transfert_wafacash: { fr: 'Wafacash / Mandat', ar: 'وفاكاش / حوالة', ratePct: 2.0 },
};

export const ServicesLoyaltyPanel: React.FC<Props> = ({
  lang,
  t,
  shop,
  operatorName,
  serviceTxs,
  loyaltyMembers,
  loyaltyConfig,
  onUpdateShop,
  onAddServiceTx,
  onAddLoyaltyMember,
  onUpdateLoyaltyMember,
  onUpdateLoyaltyConfig,
}) => {
  const isAr = lang === 'ar';
  const [subTab, setSubTab] = useState<'services' | 'loyalty'>('services');

  // Service form
  const [srvType, setSrvType] = useState<ServiceType>('recharge_iam');
  const [srvRef, setSrvRef] = useState('');
  const [srvAmount, setSrvAmount] = useState('');
  const [srvComm, setSrvComm] = useState('');

  // Loyalty form
  const [search, setSearch] = useState('');
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [spendInputs, setSpendInputs] = useState<Record<string, string>>({});

  const serviceSummary = useMemo(() => {
    const today = todayIso();
    const todayTxs = serviceTxs.filter((tx) => tx.date === today);
    const collected = todayTxs.reduce((a, tx) => a + tx.amount, 0);
    const commissions = todayTxs.reduce((a, tx) => a + tx.commission, 0);
    const remainingFloat = shop.serviceFloat - collected;
    return { count: todayTxs.length, collected, commissions, remainingFloat };
  }, [serviceTxs, shop.serviceFloat]);

  const handleAddService = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(srvAmount);
    if (!Number.isFinite(amt) || amt <= 0) return;
    const autoComm = Number(((amt * SERVICE_META[srvType].ratePct) / 100).toFixed(2));
    const comm = srvComm !== '' ? Math.max(0, Number(srvComm) || 0) : autoComm;
    onAddServiceTx({
      id: uid('srv'),
      date: todayIso(),
      time: nowTime(),
      type: srvType,
      reference: srvRef.trim() || '—',
      amount: amt,
      commission: comm,
      operator: operatorName,
    });
    setSrvRef('');
    setSrvAmount('');
    setSrvComm('');
  };

  const filteredMembers = useMemo(
    () =>
      loyaltyMembers.filter(
        (m) => !search || `${m.name} ${m.phone}`.toLowerCase().includes(search.toLowerCase()),
      ),
    [loyaltyMembers, search],
  );

  const handleAddLoyaltyMember = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newPhone.trim()) return;
    onAddLoyaltyMember({
      id: uid('loy'),
      name: newName.trim(),
      phone: newPhone.trim(),
      points: 0,
      totalSpent: 0,
      rewardsRedeemed: 0,
      lastVisit: todayIso(),
    });
    setNewName('');
    setNewPhone('');
  };

  const handleAddPoints = (m: LoyaltyMember) => {
    const spent = Number(spendInputs[m.id]);
    if (!Number.isFinite(spent) || spent <= 0) return;
    const ptsEarned = Math.floor(spent / Math.max(1, loyaltyConfig.dhPerPoint));
    onUpdateLoyaltyMember({
      ...m,
      points: m.points + ptsEarned,
      totalSpent: m.totalSpent + spent,
      lastVisit: todayIso(),
    });
    setSpendInputs((prev) => ({ ...prev, [m.id]: '' }));
  };

  const handleRedeem = (m: LoyaltyMember) => {
    if (m.points < loyaltyConfig.pointsForReward) return;
    onUpdateLoyaltyMember({
      ...m,
      points: m.points - loyaltyConfig.pointsForReward,
      rewardsRedeemed: m.rewardsRedeemed + 1,
      lastVisit: todayIso(),
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#141A16]">
            {isAr ? 'الخدمات اليومية (صندوق منفصل) وبرنامج الوفاء' : 'Services Maroc (caisse séparée) & fidélité'}
          </h2>
          <p className="mt-1 text-sm text-[#5C665F]">
            {isAr
              ? 'افصل التعبئات والفواتير والتحويلات عن صندوق البقالة وكافئ زبناء الحي.'
              : 'Séparez recharges, factures et Cash Plus / Wafacash du fond de caisse, et fidélisez votre quartier.'}
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-lg bg-[#EAECEB] p-1">
          <button
            type="button"
            onClick={() => setSubTab('services')}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold ${
              subTab === 'services' ? 'bg-white text-[#141A16] shadow-xs' : 'text-[#5C665F]'
            }`}
          >
            <Wallet className="h-3.5 w-3.5" />
            {isAr ? 'التعبئة والفواتير' : 'Recharges & Factures'}
          </button>
          <button
            type="button"
            onClick={() => setSubTab('loyalty')}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold ${
              subTab === 'loyalty' ? 'bg-white text-[#141A16] shadow-xs' : 'text-[#5C665F]'
            }`}
          >
            <Award className="h-3.5 w-3.5" />
            {isAr ? 'برنامج الوفاء' : 'Programme fidélité'}
          </button>
        </div>
      </div>

      {subTab === 'services' && (
        <>
          <div className="grid grid-cols-1 divide-y divide-[#E3DDD5] rounded-xl border border-[#E3DDD5] bg-white sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
            <div className="p-4">
              <div className="text-xs text-[#5C665F]">{isAr ? 'رصيد البداية' : 'Fonds services initial'}</div>
              <input
                type="number"
                min="0"
                value={shop.serviceFloat}
                onChange={(e) => onUpdateShop({ serviceFloat: Math.max(0, Number(e.target.value) || 0) })}
                className="mt-1 w-32 rounded border border-[#E3DDD5] px-2 py-0.5 font-mono text-lg font-semibold tabular-nums text-[#141A16]"
              />
            </div>
            <div className="p-4">
              <div className="text-xs text-[#5C665F]">{isAr ? 'مجموع العمليات اليوم' : 'Encaissé aujourd’hui'}</div>
              <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#141A16]">
                {fmtDh(serviceSummary.collected)}
              </div>
              <div className="text-xs text-[#5C665F] tabular-nums">{serviceSummary.count} opérations</div>
            </div>
            <div className="p-4">
              <div className="text-xs text-[#5C665F]">{isAr ? 'الرصيد المتبقي' : 'Solde fonds restant'}</div>
              <div
                className={`mt-1 font-mono text-2xl font-semibold tabular-nums ${
                  serviceSummary.remainingFloat >= 0 ? 'text-[#141A16]' : 'text-[#A63D2A]'
                }`}
              >
                {fmtDh(serviceSummary.remainingFloat)}
              </div>
            </div>
            <div className="bg-[#E8F5EC]/50 p-4">
              <div className="text-xs font-semibold text-[#14532F]">
                {isAr ? 'العمولات الصافية اليوم' : 'Commissions gagnées'}
              </div>
              <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#1F7143]">
                {fmtDh(serviceSummary.commissions)}
              </div>
            </div>
          </div>

          <form
            onSubmit={handleAddService}
            className="grid grid-cols-1 gap-3 rounded-xl border border-[#E3DDD5] bg-white p-4 sm:grid-cols-2 lg:grid-cols-5"
          >
            <select
              value={srvType}
              onChange={(e) => setSrvType(e.target.value as ServiceType)}
              className="rounded-lg border border-[#E3DDD5] bg-white px-3 py-2 text-sm"
            >
              {(Object.keys(SERVICE_META) as ServiceType[]).map((k) => (
                <option key={k} value={k}>
                  {isAr ? SERVICE_META[k].ar : SERVICE_META[k].fr}
                </option>
              ))}
            </select>
            <input
              value={srvRef}
              onChange={(e) => setSrvRef(e.target.value)}
              placeholder={isAr ? 'رقم الهاتف / الفاتورة' : 'N° tél / réf facture'}
              className="rounded-lg border border-[#E3DDD5] px-3 py-2 text-sm"
            />
            <input
              type="number"
              min="1"
              step="0.5"
              required
              value={srvAmount}
              onChange={(e) => setSrvAmount(e.target.value)}
              placeholder={isAr ? 'المبلغ (درهم)' : 'Montant (DH)'}
              className="rounded-lg border border-[#E3DDD5] px-3 py-2 font-mono text-sm tabular-nums"
            />
            <input
              type="number"
              min="0"
              step="0.1"
              value={srvComm}
              onChange={(e) => setSrvComm(e.target.value)}
              placeholder={isAr ? 'عمولة (تلقائية إذا فارغة)' : `Comm. auto (${SERVICE_META[srvType].ratePct}%)`}
              className="rounded-lg border border-[#E3DDD5] px-3 py-2 font-mono text-sm tabular-nums"
            />
            <button
              type="submit"
              className="rounded-lg bg-[#1F7143] px-4 py-2 text-sm font-semibold text-white hover:bg-[#14532F]"
            >
              {t.save}
            </button>
          </form>

          <div className="overflow-hidden rounded-xl border border-[#E3DDD5] bg-white">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-[#E3DDD5] bg-[#F6F7F6] text-xs text-[#5C665F]">
                  <tr>
                    <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'الخدمة' : 'Service'}</th>
                    <th className="px-3 py-2.5 text-start font-medium">{isAr ? 'المرجع' : 'Référence'}</th>
                    <th className="px-3 py-2.5 text-end font-medium">{isAr ? 'المبلغ' : 'Montant'}</th>
                    <th className="px-4 py-2.5 text-end font-medium">{isAr ? 'العمولة' : 'Commission'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E3DDD5]">
                  {serviceTxs.map((tx) => (
                    <tr key={tx.id} className="hover:bg-[#F6F7F6]/60">
                      <td className="px-4 py-2.5">
                        <div className="font-medium text-[#141A16]">
                          {isAr ? SERVICE_META[tx.type].ar : SERVICE_META[tx.type].fr}
                        </div>
                        <div className="text-xs text-[#5C665F] tabular-nums">
                          {tx.date} · {tx.time} · {tx.operator}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 font-mono text-xs text-[#5C665F]">{tx.reference}</td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-end font-mono tabular-nums text-[#141A16]">
                        {fmtDh(tx.amount)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-end font-mono font-semibold tabular-nums text-[#1F7143]">
                        +{fmtDh(tx.commission)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {subTab === 'loyalty' && (
        <>
          <div className="grid grid-cols-1 gap-3 rounded-xl border border-[#E3DDD5] bg-white p-4 sm:grid-cols-3">
            <label className="block">
              <span className="text-xs text-[#5C665F]">
                {isAr ? 'درهم لكل نقطة' : 'DH dépensés pour 1 point'}
              </span>
              <input
                type="number"
                min="1"
                value={loyaltyConfig.dhPerPoint}
                onChange={(e) =>
                  onUpdateLoyaltyConfig({ ...loyaltyConfig, dhPerPoint: Math.max(1, Number(e.target.value) || 10) })
                }
                className="mt-1 w-full rounded-lg border border-[#E3DDD5] px-3 py-1.5 font-mono text-sm tabular-nums"
              />
            </label>
            <label className="block">
              <span className="text-xs text-[#5C665F]">
                {isAr ? 'نقاط المكافأة' : 'Seuil de points pour remise'}
              </span>
              <input
                type="number"
                min="10"
                value={loyaltyConfig.pointsForReward}
                onChange={(e) =>
                  onUpdateLoyaltyConfig({
                    ...loyaltyConfig,
                    pointsForReward: Math.max(10, Number(e.target.value) || 100),
                  })
                }
                className="mt-1 w-full rounded-lg border border-[#E3DDD5] px-3 py-1.5 font-mono text-sm tabular-nums"
              />
            </label>
            <label className="block">
              <span className="text-xs text-[#5C665F]">
                {isAr ? 'قيمة التخفيض (درهم)' : 'Remise offerte (DH)'}
              </span>
              <input
                type="number"
                min="1"
                value={loyaltyConfig.rewardAmountDh}
                onChange={(e) =>
                  onUpdateLoyaltyConfig({
                    ...loyaltyConfig,
                    rewardAmountDh: Math.max(1, Number(e.target.value) || 15),
                  })
                }
                className="mt-1 w-full rounded-lg border border-[#E3DDD5] px-3 py-1.5 font-mono text-sm tabular-nums"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={isAr ? 'بحث بالهاتف أو الاسم...' : 'Chercher membre par nom ou téléphone...'}
              className="w-64 rounded-lg border border-[#E3DDD5] bg-white px-3 py-2 text-sm"
            />
            <form onSubmit={handleAddLoyaltyMember} className="flex flex-wrap gap-2">
              <input
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder={isAr ? 'اسم الزبون' : 'Nouveau membre'}
                className="w-40 rounded-lg border border-[#E3DDD5] bg-white px-3 py-2 text-sm"
              />
              <input
                required
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                placeholder="06XXXXXXXX"
                className="w-36 rounded-lg border border-[#E3DDD5] bg-white px-3 py-2 font-mono text-sm"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-lg bg-[#1F7143] px-3 py-2 text-xs font-semibold text-white hover:bg-[#14532F]"
              >
                <Plus className="h-3.5 w-3.5" />
                {isAr ? 'إضافة' : 'Inscrire'}
              </button>
            </form>
          </div>

          <div className="overflow-hidden rounded-xl border border-[#E3DDD5] bg-white">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="border-b border-[#E3DDD5] bg-[#F6F7F6] text-xs text-[#5C665F]">
                  <tr>
                    <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'الزبون' : 'Membre'}</th>
                    <th className="px-3 py-2.5 text-end font-medium">{isAr ? 'النقاط' : 'Points'}</th>
                    <th className="px-3 py-2.5 text-start font-medium">{isAr ? 'إضافة شراء' : 'Ajouter achat (DH)'}</th>
                    <th className="px-4 py-2.5 text-end font-medium">{isAr ? 'إجراء' : 'Actions'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E3DDD5]">
                  {filteredMembers.map((m) => {
                    const ready = m.points >= loyaltyConfig.pointsForReward;
                    const waText = isAr
                      ? `مرحباً ${m.name}، رصيدك في بطاقة وفاء ${shop.shopName} هو ${m.points} نقطة.`
                      : `Bonjour ${m.name}, vous avez ${m.points} pts de fidélité chez ${shop.shopName} (${loyaltyConfig.pointsForReward} pts = ${loyaltyConfig.rewardAmountDh} DH offerts) !`;
                    return (
                      <tr key={m.id} className="hover:bg-[#F6F7F6]/60">
                        <td className="px-4 py-3">
                          <div className="font-semibold text-[#141A16]">{m.name}</div>
                          <div className="text-xs text-[#5C665F] tabular-nums">
                            {m.phone} · {fmtDh(m.totalSpent)} · {m.rewardsRedeemed} remises
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 text-end">
                          <span className={`font-mono text-base font-bold tabular-nums ${ready ? 'text-[#1F7143]' : 'text-[#141A16]'}`}>
                            {m.points} pts
                          </span>
                          {ready && (
                            <div className="text-[11px] font-semibold text-[#1F7143]">
                              {isAr ? 'تخفيض جاهز!' : `Remise ${loyaltyConfig.rewardAmountDh} DH prête`}
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex items-center gap-1.5">
                            <input
                              type="number"
                              min="1"
                              value={spendInputs[m.id] ?? ''}
                              onChange={(e) => setSpendInputs((p) => ({ ...p, [m.id]: e.target.value }))}
                              placeholder="DH"
                              className="w-20 rounded-lg border border-[#E3DDD5] px-2 py-1 font-mono text-xs tabular-nums"
                            />
                            <button
                              type="button"
                              onClick={() => handleAddPoints(m)}
                              className="rounded-lg border border-[#E3DDD5] bg-white px-2.5 py-1 text-xs font-semibold text-[#141A16] hover:bg-[#E8F5EC]"
                            >
                              + pts
                            </button>
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-end">
                          <div className="inline-flex items-center gap-2">
                            {ready && (
                              <button
                                type="button"
                                onClick={() => handleRedeem(m)}
                                className="rounded-lg bg-[#1F7143] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#14532F]"
                              >
                                {isAr ? 'استخدام التخفيض' : `Utiliser -${loyaltyConfig.rewardAmountDh} DH`}
                              </button>
                            )}
                            <a
                              href={buildWhatsAppHref(m.phone, waText)}
                              target="_blank"
                              rel="noreferrer"
                              aria-label={t.whatsapp}
                              className="inline-flex items-center justify-center rounded-lg border border-[#E3DDD5] p-1.5 text-[#1F7143] hover:bg-[#E8F5EC]"
                            >
                              <MessageCircle className="h-3.5 w-3.5" />
                            </a>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
