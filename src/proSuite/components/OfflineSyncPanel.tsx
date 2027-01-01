import React, { useRef, useState } from 'react';
import { Download, RefreshCw, Smartphone, Upload, Wifi, WifiOff } from 'lucide-react';
import type { ProStrings } from '../i18n';
import type { OfflineAction, ProLang, ProSuiteState } from '../types';
import type { SwStatus } from '../useOfflineSync';
import { usePWAInstall } from '../usePWAInstall';
import { downloadValidatedZipFile, exportJson } from '../utils';
import { todayIso } from '../storage';

interface Props {
  lang: ProLang;
  t: ProStrings;
  isOnline: boolean;
  browserOnline: boolean;
  simulatedOffline: boolean;
  setSimulatedOffline: (val: boolean) => void;
  swStatus: SwStatus;
  cacheCount: number;
  onRefreshCache: () => Promise<void>;
  queue: OfflineAction[];
  onFlushQueue: () => void;
  onClearSynced: () => void;
  state: ProSuiteState;
  onImportState: (next: ProSuiteState) => void;
}

export const OfflineSyncPanel: React.FC<Props> = ({
  lang,
  isOnline,
  simulatedOffline,
  setSimulatedOffline,
  swStatus,
  cacheCount,
  onRefreshCache,
  queue,
  onFlushQueue,
  onClearSynced,
  state,
  onImportState,
}) => {
  const isAr = lang === 'ar';
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [importMsg, setImportMsg] = useState('');
  const fileRef = useRef<HTMLInputElement | null>(null);

  const pendingCount = queue.filter((q) => q.status === 'pending').length;

  const handleRefresh = async () => {
    setRefreshing(true);
    await onRefreshCache();
    setRefreshing(false);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as ProSuiteState;
      if (!parsed || typeof parsed !== 'object' || !parsed.shop) {
        setImportMsg(isAr ? 'ملف النسخة الاحتياطية غير صالح.' : 'Fichier de sauvegarde invalide.');
        return;
      }
      onImportState(parsed);
      setImportMsg(isAr ? 'تم استرجاع النسخة الاحتياطية بنجاح!' : 'Sauvegarde restaurée avec succès.');
    } catch {
      setImportMsg(isAr ? 'خطأ أثناء قراءة الملف.' : 'Erreur lors de la lecture du fichier JSON.');
    } finally {
      e.target.value = '';
    }
  };

  const swLabel =
    swStatus === 'active'
      ? isAr ? 'نشط ومثبت' : 'Actif'
      : swStatus === 'registering'
        ? isAr ? 'جاري التفعيل' : 'Activation'
        : swStatus === 'unsupported'
          ? isAr ? 'غير مدعوم' : 'Non supporté'
          : isAr ? 'خطأ في التسجيل' : 'Inactif';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#141A16]">
            {isAr ? 'العمل بدون إنترنت والمزامنة وتثبيت PWA' : 'Mode hors-ligne, synchronisation & application PWA'}
          </h2>
          <p className="mt-1 text-sm text-[#5C665F]">
            {isAr
              ? 'استمر في البيع وتسجيل الكريدي حتى عند انقطاع 4G، مع مزامنة تلقائية عند عودة الشبكة.'
              : 'Continuez à vendre et noter les cridis même sans 4G. Les actions en attente se synchronisent au retour du réseau.'}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() =>
              void downloadValidatedZipFile(
                '/HanoutConnecte-Preview-VS-Solution.zip',
                'HanoutConnecte-Preview-VS-Solution.zip',
              )
            }
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#1F7143] px-4 py-2 text-xs font-semibold text-white hover:bg-[#14532F]"
          >
            <Download className="h-3.5 w-3.5" />
            {isAr
              ? 'تحميل تطبيق أندرويد (.zip Visual Studio)'
              : 'Télécharger l’application Android (.zip Visual Studio)'}
          </button>
          {!isInstalled && isInstallable && (
            <button
              type="button"
              onClick={() => void install()}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#E3DDD5] bg-white px-3 py-2 text-xs font-semibold text-[#141A16] hover:bg-[#F6F7F6]"
            >
              <Smartphone className="h-3.5 w-3.5 text-[#1F7143]" />
              {isAr ? 'تثبيت التطبيق' : 'Installer PWA'}
            </button>
          )}
          {!isInstalled && !isInstallable && isIOS && (
            <button
              type="button"
              onClick={() => setShowIOSGuide(true)}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#E3DDD5] bg-white px-3 py-2 text-xs font-semibold text-[#141A16]"
            >
              <Smartphone className="h-3.5 w-3.5 text-[#1F7143]" />
              {isAr ? 'تثبيت على iPhone' : 'Installer sur iPhone'}
            </button>
          )}
          <button
            type="button"
            onClick={() => void handleRefresh()}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#E3DDD5] bg-white px-3 py-2 text-xs font-semibold text-[#141A16] hover:bg-[#F6F7F6]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            {isAr ? 'تحديث الذاكرة المؤقتة' : 'Mettre à jour le cache'}
          </button>
        </div>
      </div>

      {/* Status strip */}
      <div className="grid grid-cols-1 divide-y divide-[#E3DDD5] rounded-xl border border-[#E3DDD5] bg-white sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <div className="p-4">
          <div className="text-xs text-[#5C665F]">{isAr ? 'حالة الشبكة' : 'Connexion'}</div>
          <div className={`mt-1 flex items-center gap-2 text-lg font-bold ${isOnline ? 'text-[#1F7143]' : 'text-[#9A6700]'}`}>
            {isOnline ? <Wifi className="h-5 w-5" /> : <WifiOff className="h-5 w-5" />}
            <span>{isOnline ? (isAr ? 'متصل' : 'En ligne') : isAr ? 'وضع دون إنترنت' : 'Hors ligne'}</span>
          </div>
          <button
            type="button"
            onClick={() => setSimulatedOffline(!simulatedOffline)}
            className="mt-2 rounded-lg border border-[#E3DDD5] px-2.5 py-1 text-xs font-medium text-[#141A16] hover:bg-[#F6F7F6]"
          >
            {simulatedOffline
              ? isAr ? 'إنهاء المحاكاة' : 'Revenir en ligne'
              : isAr ? 'اختبار انقطاع 4G' : 'Tester une coupure 4G'}
          </button>
        </div>
        <div className="p-4">
          <div className="text-xs text-[#5C665F]">Service Worker</div>
          <div className="mt-1 text-lg font-bold text-[#141A16]">{swLabel}</div>
          <div className="mt-1 text-xs text-[#5C665F] tabular-nums">
            {cacheCount} {isAr ? 'ملفات مخزنة للعمل بدون نت' : 'ressources mises en cache'}
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs text-[#5C665F]">{isAr ? 'عمليات في الانتظار' : 'File de synchronisation'}</div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-[#141A16]">
            {pendingCount}
          </div>
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              disabled={!isOnline || pendingCount === 0}
              onClick={onFlushQueue}
              className="rounded-lg bg-[#1F7143] px-2.5 py-1 text-xs font-semibold text-white disabled:opacity-40"
            >
              {isAr ? 'مزامنة الآن' : 'Synchroniser'}
            </button>
            <button
              type="button"
              onClick={onClearSynced}
              className="rounded-lg border border-[#E3DDD5] px-2.5 py-1 text-xs text-[#5C665F] hover:bg-[#F6F7F6]"
            >
              {isAr ? 'مسح المكتملة' : 'Nettoyer'}
            </button>
          </div>
        </div>
      </div>

      {/* Sync queue table */}
      <div className="overflow-hidden rounded-xl border border-[#E3DDD5] bg-white">
        <div className="border-b border-[#E3DDD5] px-4 py-3">
          <h3 className="text-sm font-bold text-[#141A16]">
            {isAr ? 'سجل المزامنة والعمل دون إنترنت' : 'Historique de la file hors-ligne'}
          </h3>
        </div>
        {queue.length === 0 ? (
          <p className="p-6 text-center text-sm text-[#5C665F]">
            {isAr
              ? 'لا توجد عمليات معلّقة. جرّب زر "اختبار انقطاع 4G" ثم سجّل مبيعة أو دفعة كريدي.'
              : 'Aucune opération en attente. Testez une coupure 4G puis ajoutez une vente ou un remboursement cridi.'}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="border-b border-[#E3DDD5] bg-[#F6F7F6] text-[#5C665F]">
                <tr>
                  <th className="px-4 py-2 text-start font-medium">{isAr ? 'الوقت' : 'Heure'}</th>
                  <th className="px-3 py-2 text-start font-medium">{isAr ? 'الوحدة' : 'Module'}</th>
                  <th className="px-3 py-2 text-start font-medium">{isAr ? 'التفصيل' : 'Action'}</th>
                  <th className="px-4 py-2 text-end font-medium">{isAr ? 'الحالة' : 'Statut'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E3DDD5]">
                {queue.slice(0, 30).map((item) => (
                  <tr key={item.id}>
                    <td className="whitespace-nowrap px-4 py-2 font-mono tabular-nums text-[#5C665F]">
                      {item.timestamp.slice(11, 19)}
                    </td>
                    <td className="px-3 py-2 font-medium text-[#141A16]">{item.module}</td>
                    <td className="px-3 py-2 text-[#5C665F]">{item.summary}</td>
                    <td
                      className={`whitespace-nowrap px-4 py-2 text-end font-semibold ${
                        item.status === 'synced' ? 'text-[#1F7143]' : 'text-[#9A6700]'
                      }`}
                    >
                      {item.status === 'synced'
                        ? isAr ? 'تمت المزامنة' : 'Synchronisé'
                        : isAr ? 'في الانتظار' : 'En attente'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* JSON Backup / Restore */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E3DDD5] bg-white p-5">
        <div>
          <h3 className="text-sm font-bold text-[#141A16]">
            {isAr ? 'النسخ الاحتياطي والاسترجاع (JSON)' : 'Sauvegarde complète & restauration (JSON)'}
          </h3>
          <p className="mt-1 text-xs text-[#5C665F]">
            {importMsg ||
              (isAr
                ? 'احفظ جميع بيانات الربح والكريدي والموردين والولاء على هاتفك أو حاسوبك.'
                : 'Téléchargez une copie complète de vos données locales (bénéfice, cridi, B2B, services, fidélité).')}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => exportJson(`hanout-pro-backup-${todayIso()}.json`, state)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E3DDD5] bg-white px-3 py-2 text-xs font-semibold text-[#141A16] hover:bg-[#F6F7F6]"
          >
            <Download className="h-3.5 w-3.5" />
            {isAr ? 'تصدير نسخة' : 'Exporter JSON'}
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1F7143] px-3 py-2 text-xs font-semibold text-white hover:bg-[#14532F]"
          >
            <Upload className="h-3.5 w-3.5" />
            {isAr ? 'استرجاع نسخة' : 'Importer JSON'}
          </button>
          <input ref={fileRef} type="file" accept="application/json" onChange={(e) => void handleImportFile(e)} className="hidden" />
        </div>
      </div>

      {showIOSGuide && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl">
            <h3 className="text-base font-bold text-[#141A16]">
              {isAr ? 'التثبيت على iPhone / iPad' : 'Installer sur iPhone / iPad'}
            </h3>
            <p className="mt-2 text-sm text-[#5C665F]">
              {isAr
                ? '1. اضغط على زر المشاركة في Safari.\n2. اختر "إضافة إلى الشاشة الرئيسية".'
                : '1. Touchez le bouton Partager dans la barre Safari.\n2. Sélectionnez « Sur l’écran d’accueil ».'}
            </p>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="mt-4 w-full rounded-lg bg-[#1F7143] py-2 text-sm font-semibold text-white"
            >
              OK
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
