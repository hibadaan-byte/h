import React, { useMemo, useState } from 'react';
import { Bluetooth, Plus, Printer, Scale, Trash2 } from 'lucide-react';
import type { ProStrings } from '../i18n';
import { todayIso } from '../storage';
import type { ProLang, ShopSettings, TicketItem } from '../types';
import {
  buildEscPosBuffer,
  buildWeightedEan13,
  encodeEan13Bits,
  fmtDh,
  printHtmlDocument,
  uid,
} from '../utils';

interface Props {
  lang: ProLang;
  t: ProStrings;
  shop: ShopSettings;
  ticketItems: TicketItem[];
  onUpdateShop: (patch: Partial<ShopSettings>) => void;
  onUpdateTicketItems: (items: TicketItem[]) => void;
}

const BULK_PRESETS = [
  { name: 'Olives beldi', plu: '00101', pricePerKg: 55 },
  { name: 'Sucre en vrac', plu: '00102', pricePerKg: 7.5 },
  { name: 'Fromage rouge', plu: '00103', pricePerKg: 118 },
  { name: 'Amandes', plu: '00104', pricePerKg: 98 },
  { name: 'Ras el hanout', plu: '00105', pricePerKg: 140 },
];

type BluetoothCharacteristicLike = {
  writeValue: (value: BufferSource) => Promise<void>;
  writeValueWithoutResponse?: (value: BufferSource) => Promise<void>;
};

type BluetoothDeviceLike = {
  name?: string;
  gatt?: {
    connect: () => Promise<{
      getPrimaryServices: () => Promise<
        Array<{
          getCharacteristics: () => Promise<BluetoothCharacteristicLike[]>;
        }>
      >;
    }>;
  };
};

export const PrinterScalePanel: React.FC<Props> = ({
  lang,
  t,
  shop,
  ticketItems,
  onUpdateShop,
  onUpdateTicketItems,
}) => {
  const isAr = lang === 'ar';
  const [btStatus, setBtStatus] = useState<string>('');
  const [btChar, setBtChar] = useState<BluetoothCharacteristicLike | null>(null);
  const [btName, setBtName] = useState<string>('');

  // Add ticket item
  const [itemName, setItemName] = useState('');
  const [itemQty, setItemQty] = useState('1');
  const [itemPrice, setItemPrice] = useState('');

  // Bulk / scale calculator
  const [bulkName, setBulkName] = useState('Olives beldi');
  const [bulkPlu, setBulkPlu] = useState('00101');
  const [pricePerKg, setPricePerKg] = useState('55');
  const [weightGrams, setWeightGrams] = useState('500');
  const [targetDh, setTargetDh] = useState('');

  const total = useMemo(
    () => ticketItems.reduce((acc, it) => acc + it.qty * it.unitPrice, 0),
    [ticketItems],
  );

  const computedWeight = useMemo(() => {
    const ppk = Number(pricePerKg) || 0;
    const tdh = Number(targetDh);
    if (targetDh && Number.isFinite(tdh) && tdh > 0 && ppk > 0) {
      return Math.round((tdh / ppk) * 1000);
    }
    return Math.max(0, Math.round(Number(weightGrams) || 0));
  }, [pricePerKg, weightGrams, targetDh]);

  const computedBulkPrice = useMemo(() => {
    const ppk = Number(pricePerKg) || 0;
    return (ppk * computedWeight) / 1000;
  }, [pricePerKg, computedWeight]);

  const ean13 = useMemo(() => buildWeightedEan13(bulkPlu, computedWeight), [bulkPlu, computedWeight]);
  const eanBits = useMemo(() => encodeEan13Bits(ean13), [ean13]);

  const buildTicketTextLines = (): string[] => {
    const sep = '-'.repeat(shop.paperWidth === 58 ? 32 : 44);
    const lines = [
      shop.shopName,
      shop.address,
      `Tel: ${shop.phone}`,
      shop.ice ? `ICE: ${shop.ice}` : '',
      sep,
      `Date: ${todayIso()}`,
      sep,
      ...ticketItems.map((it) => `${it.qty}x ${it.name}  ${fmtDh(it.qty * it.unitPrice)}`),
      sep,
      `TOTAL: ${fmtDh(total)}`,
      sep,
      shop.ticketFooter,
    ].filter(Boolean);
    return lines;
  };

  const handleConnectBluetooth = async () => {
    const nav = navigator as unknown as {
      bluetooth?: {
        requestDevice: (opts: {
          acceptAllDevices: boolean;
          optionalServices: string[];
        }) => Promise<BluetoothDeviceLike>;
      };
    };
    if (!nav.bluetooth) {
      setBtStatus(
        isAr
          ? 'المتصفح الحالي لا يدعم Web Bluetooth. استخدم زر الطباعة المباشرة.'
          : 'Web Bluetooth non disponible dans cet environnement. Utilisez « Imprimer » (format 58mm/80mm prêt).',
      );
      return;
    }
    try {
      setBtStatus(isAr ? 'جاري البحث عن الطابعة...' : 'Recherche d’imprimante Bluetooth...');
      const device = await nav.bluetooth.requestDevice({
        acceptAllDevices: true,
        optionalServices: [
          '000018f0-0000-1000-8000-00805f9b34fb',
          'e7810a71-73ae-499d-8c15-faa9aef0c3f2',
        ],
      });
      const server = await device.gatt?.connect();
      const services = (await server?.getPrimaryServices()) ?? [];
      let found: BluetoothCharacteristicLike | null = null;
      for (const s of services) {
        const chars = await s.getCharacteristics();
        if (chars[0]) {
          found = chars[0];
          break;
        }
      }
      if (!found) {
        setBtStatus(isAr ? 'لم يتم العثور على منفذ طباعة.' : 'Aucun canal d’écriture ESC/POS trouvé.');
        return;
      }
      setBtChar(found);
      setBtName(device.name || 'Thermal Printer');
      setBtStatus(isAr ? `تم الاتصال: ${device.name || 'طابعة'}` : `Connectée : ${device.name || 'Imprimante'}`);
    } catch {
      setBtStatus(
        isAr
          ? 'تم إلغاء الاتصال أو لا توجد طابعة قريبة.'
          : 'Connexion annulée ou aucune imprimante Bluetooth détectée.',
      );
    }
  };

  const handleSendBluetoothPrint = async () => {
    const bytes = buildEscPosBuffer(buildTicketTextLines(), shop.paperWidth);
    if (!btChar) {
      handleBrowserPrint();
      return;
    }
    try {
      const chunkSize = 180;
      for (let i = 0; i < bytes.length; i += chunkSize) {
        const chunk = bytes.slice(i, i + chunkSize);
        if (btChar.writeValueWithoutResponse) {
          await btChar.writeValueWithoutResponse(chunk);
        } else {
          await btChar.writeValue(chunk);
        }
      }
      setBtStatus(isAr ? 'تم إرسال التذكرة للطابعة!' : 'Ticket envoyé à l’imprimante Bluetooth.');
    } catch {
      setBtStatus(isAr ? 'فشل الإرسال — جاري الطباعة عبر المتصفح.' : 'Erreur Bluetooth — utilisez la sortie imprimable.');
    }
  };

  const handleBrowserPrint = () => {
    const widthPx = shop.paperWidth === 58 ? 220 : 300;
    const rows = ticketItems
      .map(
        (it) =>
          `<tr><td>${it.qty}× ${it.name}</td><td style="text-align:right;font-family:monospace;">${fmtDh(it.qty * it.unitPrice)}</td></tr>`,
      )
      .join('');
    printHtmlDocument(`
      <!doctype html>
      <html>
        <head>
          <meta charset="utf-8" />
          <title>Ticket ${shop.shopName}</title>
          <style>
            body { width: ${widthPx}px; margin: 0 auto; font-family: monospace; font-size: 12px; color: #111; padding: 8px; }
            h2 { text-align: center; margin: 0 0 2px; font-size: 15px; }
            p.meta { text-align: center; margin: 0 0 8px; font-size: 10px; color: #444; }
            table { width: 100%; border-collapse: collapse; margin: 8px 0; }
            td { padding: 3px 0; border-bottom: 1px dashed #aaa; }
            .total { display: flex; justify-content: space-between; font-weight: bold; font-size: 14px; border-top: 1px solid #111; padding-top: 6px; }
            .footer { text-align: center; margin-top: 10px; font-size: 10px; }
          </style>
        </head>
        <body>
          <h2>${shop.shopName}</h2>
          <p class="meta">${shop.address}<br/>${shop.phone}${shop.ice ? `<br/>ICE: ${shop.ice}` : ''}</p>
          <table>${rows}</table>
          <div class="total"><span>TOTAL</span><span>${fmtDh(total)}</span></div>
          <p class="footer">${todayIso()}<br/>${shop.ticketFooter}</p>
        </body>
      </html>
    `);
  };

  const handleAddTicketItem = (e: React.FormEvent) => {
    e.preventDefault();
    const q = Number(itemQty);
    const p = Number(itemPrice);
    if (!itemName.trim() || !Number.isFinite(q) || q <= 0 || !Number.isFinite(p) || p <= 0) return;
    onUpdateTicketItems([...ticketItems, { id: uid('t'), name: itemName.trim(), qty: q, unitPrice: p }]);
    setItemName('');
    setItemQty('1');
    setItemPrice('');
  };

  const handleAddBulkToTicket = () => {
    if (computedWeight <= 0 || computedBulkPrice <= 0) return;
    onUpdateTicketItems([
      ...ticketItems,
      {
        id: uid('t'),
        name: `${bulkName} (${(computedWeight / 1000).toFixed(3)} kg)`,
        qty: 1,
        unitPrice: Number(computedBulkPrice.toFixed(2)),
      },
    ]);
  };

  const handlePrintBarcodeLabel = () => {
    const barRects = eanBits
      .split('')
      .map((b, i) => (b === '1' ? `<rect x="${i * 2}" y="0" width="2" height="54" fill="#111" />` : ''))
      .join('');
    printHtmlDocument(`
      <!doctype html>
      <html>
        <head><meta charset="utf-8" /><title>Étiquette ${bulkName}</title></head>
        <body style="font-family:sans-serif;width:220px;margin:0 auto;text-align:center;padding:10px;border:1px dashed #ccc;">
          <div style="font-size:12px;font-weight:700;">${bulkName}</div>
          <div style="font-size:11px;color:#444;">${(computedWeight / 1000).toFixed(3)} kg · ${fmtDh(Number(pricePerKg) || 0)}/kg</div>
          <div style="font-size:18px;font-weight:800;margin:4px 0;">${fmtDh(computedBulkPrice)}</div>
          <svg viewBox="0 0 ${eanBits.length * 2} 54" style="width:100%;height:50px;">${barRects}</svg>
          <div style="font-family:monospace;font-size:12px;letter-spacing:2px;">${ean13}</div>
        </body>
      </html>
    `);
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-[#141A16]">
          {isAr ? 'طابعة التذاكر Bluetooth ومنتجات الميزان' : 'Imprimante thermique Bluetooth & produits au poids'}
        </h2>
        <p className="mt-1 text-sm text-[#5C665F]">
          {isAr
            ? 'دعم طابعات 58mm و 80mm مع حاسبة الميزان وتوليد باركود EAN-13 للسلع السائبة.'
            : 'Sortie ESC/POS 58mm / 80mm, ticket personnalisable (ICE) et code-barres balance EAN-13 pour le vrac.'}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left: Bluetooth & Ticket builder */}
        <div className="space-y-5 xl:col-span-7">
          <div className="rounded-xl border border-[#E3DDD5] bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-[#141A16]">
                  {isAr ? 'اتصال الطابعة الحرارية' : 'Connexion imprimante Bluetooth'}
                </h3>
                <p className="mt-0.5 text-xs text-[#5C665F]">
                  {btStatus || (btName ? `Connectée : ${btName}` : isAr ? 'غير متصلة بعد' : 'ESC/POS 58mm / 80mm prêt')}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1 rounded-lg bg-[#EAECEB] p-1">
                  {([58, 80] as const).map((w) => (
                    <button
                      key={w}
                      type="button"
                      onClick={() => onUpdateShop({ paperWidth: w })}
                      className={`rounded-md px-2.5 py-1 text-xs font-semibold ${
                        shop.paperWidth === w ? 'bg-white text-[#141A16] shadow-xs' : 'text-[#5C665F]'
                      }`}
                    >
                      {w}mm
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => void handleConnectBluetooth()}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#E3DDD5] bg-white px-3 py-2 text-xs font-semibold text-[#141A16] hover:bg-[#F6F7F6]"
                >
                  <Bluetooth className="h-3.5 w-3.5 text-[#1F7143]" />
                  {isAr ? 'ربط Bluetooth' : 'Associer BT'}
                </button>
              </div>
            </div>

            {/* Shop header inputs */}
            <div className="mt-4 grid grid-cols-1 gap-3 border-t border-[#E3DDD5] pt-4 sm:grid-cols-2">
              <input
                value={shop.shopName}
                onChange={(e) => onUpdateShop({ shopName: e.target.value })}
                placeholder={isAr ? 'اسم المتجر' : 'Nom du hanout'}
                className="rounded-lg border border-[#E3DDD5] px-3 py-2 text-sm"
              />
              <input
                value={shop.ice}
                onChange={(e) => onUpdateShop({ ice: e.target.value })}
                placeholder="ICE (optionnel)"
                className="rounded-lg border border-[#E3DDD5] px-3 py-2 font-mono text-sm"
              />
            </div>

            {/* Add line */}
            <form onSubmit={handleAddTicketItem} className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-5">
              <input
                required
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
                placeholder={isAr ? 'اسم المنتج' : 'Article'}
                className="rounded-lg border border-[#E3DDD5] px-3 py-2 text-sm sm:col-span-2"
              />
              <input
                type="number"
                min="0.1"
                step="0.1"
                required
                value={itemQty}
                onChange={(e) => setItemQty(e.target.value)}
                placeholder={isAr ? 'الكمية' : 'Qté'}
                className="rounded-lg border border-[#E3DDD5] px-3 py-2 font-mono text-sm tabular-nums"
              />
              <input
                type="number"
                min="0.1"
                step="0.1"
                required
                value={itemPrice}
                onChange={(e) => setItemPrice(e.target.value)}
                placeholder={isAr ? 'الثمن' : 'Prix DH'}
                className="rounded-lg border border-[#E3DDD5] px-3 py-2 font-mono text-sm tabular-nums"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#1F7143] px-3 py-2 text-sm font-semibold text-white hover:bg-[#14532F]"
              >
                <Plus className="h-4 w-4" />
                {isAr ? 'إضافة' : 'Ligne'}
              </button>
            </form>
          </div>

          {/* Bulk / Weight Scale Barcode Generator */}
          <div className="rounded-xl border border-[#E3DDD5] bg-white p-5">
            <div className="mb-3 flex items-center gap-2">
              <Scale className="h-4 w-4 text-[#1F7143]" />
              <h3 className="text-sm font-bold text-[#141A16]">
                {isAr ? 'حاسبة البيع بالوزن وباركود EAN-13' : 'Calculateur vrac / poids & code-barres EAN-13'}
              </h3>
            </div>
            <div className="mb-3 flex flex-wrap gap-1.5">
              {BULK_PRESETS.map((p) => (
                <button
                  key={p.plu}
                  type="button"
                  onClick={() => {
                    setBulkName(p.name);
                    setBulkPlu(p.plu);
                    setPricePerKg(String(p.pricePerKg));
                  }}
                  className="rounded-md border border-[#E3DDD5] bg-[#F6F7F6] px-2.5 py-1 text-xs font-medium text-[#141A16] hover:bg-[#E8F5EC]"
                >
                  {p.name} ({p.pricePerKg} DH/kg)
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <label className="block">
                <span className="text-xs text-[#5C665F]">PLU</span>
                <input
                  value={bulkPlu}
                  onChange={(e) => setBulkPlu(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#E3DDD5] px-2.5 py-1.5 font-mono text-sm"
                />
              </label>
              <label className="block">
                <span className="text-xs text-[#5C665F]">{isAr ? 'درهم/كلغ' : 'DH / kg'}</span>
                <input
                  type="number"
                  step="0.5"
                  value={pricePerKg}
                  onChange={(e) => setPricePerKg(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#E3DDD5] px-2.5 py-1.5 font-mono text-sm tabular-nums"
                />
              </label>
              <label className="block">
                <span className="text-xs text-[#5C665F]">{isAr ? 'الوزن (غ)' : 'Poids (g)'}</span>
                <input
                  type="number"
                  step="10"
                  value={weightGrams}
                  onChange={(e) => {
                    setTargetDh('');
                    setWeightGrams(e.target.value);
                  }}
                  className="mt-1 w-full rounded-lg border border-[#E3DDD5] px-2.5 py-1.5 font-mono text-sm tabular-nums"
                />
              </label>
              <label className="block">
                <span className="text-xs text-[#5C665F]">{isAr ? 'أو بالدرهم' : 'Ou montant DH'}</span>
                <input
                  type="number"
                  step="1"
                  value={targetDh}
                  onChange={(e) => setTargetDh(e.target.value)}
                  placeholder="ex: 20"
                  className="mt-1 w-full rounded-lg border border-[#E3DDD5] px-2.5 py-1.5 font-mono text-sm tabular-nums"
                />
              </label>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-[#E3DDD5] pt-4">
              <div>
                <div className="font-mono text-xl font-bold tabular-nums text-[#1F7143]">
                  {fmtDh(computedBulkPrice)}{' '}
                  <span className="text-sm font-normal text-[#5C665F]">
                    ({(computedWeight / 1000).toFixed(3)} kg)
                  </span>
                </div>
                <svg
                  viewBox={`0 0 ${eanBits.length * 2} 40`}
                  className="mt-2 h-10 w-44"
                  role="img"
                  aria-label={`Code-barres ${ean13}`}
                >
                  {eanBits.split('').map((b, i) =>
                    b === '1' ? <rect key={i} x={i * 2} y={0} width={2} height={40} fill="#141A16" /> : null,
                  )}
                </svg>
                <div className="font-mono text-xs tracking-widest text-[#141A16]">{ean13}</div>
              </div>
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={handleAddBulkToTicket}
                  className="whitespace-nowrap rounded-lg bg-[#1F7143] px-3 py-2 text-xs font-semibold text-white hover:bg-[#14532F]"
                >
                  + {isAr ? 'إضافة للتذكرة' : 'Ajouter au ticket'}
                </button>
                <button
                  type="button"
                  onClick={handlePrintBarcodeLabel}
                  className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-[#E3DDD5] px-3 py-2 text-xs font-semibold text-[#141A16] hover:bg-[#F6F7F6]"
                >
                  <Printer className="h-3.5 w-3.5" />
                  {isAr ? 'طباعة الملصق' : 'Imprimer étiquette'}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Live Thermal Ticket Preview */}
        <div className="xl:col-span-5">
          <div className="rounded-xl border border-[#E3DDD5] bg-white p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#141A16]">
                {isAr ? `معاينة التذكرة (${shop.paperWidth}mm)` : `Aperçu ticket ${shop.paperWidth}mm`}
              </h3>
              <span className="text-xs text-[#5C665F]">{ticketItems.length} lignes</span>
            </div>

            <div
              className={`mx-auto rounded-lg border border-dashed border-[#C7C2B8] bg-[#FAF6EE] p-4 font-mono text-xs text-[#141A16] ${
                shop.paperWidth === 58 ? 'max-w-[260px]' : 'max-w-[330px]'
              }`}
            >
              <div className="text-center">
                <div className="text-sm font-bold">{shop.shopName}</div>
                <div className="text-[11px] text-[#5C665F]">{shop.address}</div>
                <div className="text-[11px] text-[#5C665F]">{shop.phone}</div>
                {shop.ice && <div className="text-[10px] text-[#5C665F]">ICE : {shop.ice}</div>}
              </div>

              <div className="my-2 border-t border-dashed border-[#B7B2A8]" />

              <div className="space-y-1.5">
                {ticketItems.map((it) => (
                  <div key={it.id} className="flex items-start justify-between gap-2">
                    <span className="flex-1">
                      {it.qty}× {it.name}
                    </span>
                    <span className="whitespace-nowrap tabular-nums">{fmtDh(it.qty * it.unitPrice)}</span>
                    <button
                      type="button"
                      onClick={() => onUpdateTicketItems(ticketItems.filter((x) => x.id !== it.id))}
                      aria-label={t.delete}
                      className="text-[#5C665F] hover:text-[#A63D2A]"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="my-2 border-t border-[#141A16]" />
              <div className="flex items-center justify-between text-sm font-bold">
                <span>TOTAL</span>
                <span className="tabular-nums">{fmtDh(total)}</span>
              </div>
              <div className="mt-3 text-center text-[10px] text-[#5C665F]">
                {todayIso()}
                <br />
                {shop.ticketFooter}
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => void handleSendBluetoothPrint()}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#1F7143] px-3 py-2.5 text-xs font-semibold text-white hover:bg-[#14532F]"
              >
                <Bluetooth className="h-3.5 w-3.5" />
                {btChar ? (isAr ? 'طباعة BT' : 'Imprimer BT') : isAr ? 'طباعة ESC/POS' : 'Imprimer Ticket'}
              </button>
              <button
                type="button"
                onClick={handleBrowserPrint}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#E3DDD5] bg-white px-3 py-2.5 text-xs font-semibold text-[#141A16] hover:bg-[#F6F7F6]"
              >
                <Printer className="h-3.5 w-3.5" />
                {t.print}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
