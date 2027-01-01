export function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function fmtDh(value: number): string {
  return `${value.toLocaleString('fr-MA', {
    minimumFractionDigits: value % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })} DH`;
}

export function normalizeMoroccanPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.startsWith('212')) return digits;
  if (digits.startsWith('0')) return `212${digits.slice(1)}`;
  return digits;
}

export function buildWhatsAppHref(phone: string, text: string): string {
  const normalized = normalizeMoroccanPhone(phone);
  return `https://wa.me/${normalized}?text=${encodeURIComponent(text)}`;
}

export function buildSmsHref(phone: string, text: string): string {
  const digits = phone.replace(/[^\d+]/g, '');
  return `sms:${digits}?body=${encodeURIComponent(text)}`;
}

export function exportCsv(filename: string, headers: string[], rows: Array<Array<string | number>>): void {
  const esc = (v: string | number) => {
    const str = String(v ?? '');
    if (/[",;\n]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
    return str;
  };
  const csv = [headers.map(esc).join(';'), ...rows.map((r) => r.map(esc).join(';'))].join('\n');
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
  triggerDownload(blob, filename);
}

export function exportJson(filename: string, data: unknown): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  triggerDownload(blob, filename);
}

export function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

export async function downloadValidatedZipFile(url: string, filename: string): Promise<boolean> {
  try {
    const res = await fetch(url, { credentials: 'same-origin', cache: 'no-store' });
    if (!res.ok) return false;
    const buf = await res.arrayBuffer();
    const bytes = new Uint8Array(buf);
    const isValidZip =
      bytes.length >= 100000 &&
      bytes[0] === 0x50 &&
      bytes[1] === 0x4b &&
      bytes[2] === 0x03 &&
      bytes[3] === 0x04;
    if (!isValidZip) return false;
    triggerDownload(new Blob([buf], { type: 'application/zip' }), filename);
    return true;
  } catch {
    return false;
  }
}

/**
 * Prints arbitrary HTML cleanly via a hidden iframe (no window.open / popup blockers).
 */
export function printHtmlDocument(html: string): boolean {
  try {
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document;
    if (!doc) {
      document.body.removeChild(iframe);
      return false;
    }
    doc.open();
    doc.write(html);
    doc.close();
    setTimeout(() => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
      setTimeout(() => {
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
      }, 1500);
    }, 250);
    return true;
  } catch {
    return false;
  }
}

export function computeEan13CheckDigit(first12: string): string {
  const clean = first12.replace(/\D/g, '').padStart(12, '0').slice(0, 12);
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    const n = Number(clean[i]);
    sum += i % 2 === 0 ? n : n * 3;
  }
  const mod = sum % 10;
  return String(mod === 0 ? 0 : 10 - mod);
}

/**
 * Builds a standard Moroccan in-store variable-weight EAN-13 barcode:
 * Prefix "20" + 5-digit PLU + 5-digit weight (grams) + check digit.
 */
export function buildWeightedEan13(plu: string, weightGrams: number): string {
  const pluPart = plu.replace(/\D/g, '').padStart(5, '0').slice(-5);
  const weightPart = String(Math.max(0, Math.min(99999, Math.round(weightGrams)))).padStart(5, '0');
  const base12 = `20${pluPart}${weightPart}`;
  return `${base12}${computeEan13CheckDigit(base12)}`;
}

// Minimal valid EAN-13 bar pattern encoding for visual SVG label generation
const L_CODES = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
const G_CODES = ['0100111', '0110011', '0011011', '0100001', '0011101', '0111001', '0000101', '0010001', '0001001', '0010111'];
const R_CODES = ['1110010', '1100110', '1101100', '1000010', '1011100', '1001110', '1010000', '1000100', '1001000', '1110100'];
const PARITY = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];

export function encodeEan13Bits(code13: string): string {
  const clean = code13.replace(/\D/g, '').padEnd(13, '0').slice(0, 13);
  const first = Number(clean[0]);
  const pattern = PARITY[first];
  let bits = '101'; // left guard
  for (let i = 0; i < 6; i++) {
    const d = Number(clean[i + 1]);
    bits += pattern[i] === 'L' ? L_CODES[d] : G_CODES[d];
  }
  bits += '01010'; // center guard
  for (let i = 0; i < 6; i++) {
    const d = Number(clean[i + 7]);
    bits += R_CODES[d];
  }
  bits += '101'; // right guard
  return bits;
}

/**
 * Generates standard ESC/POS binary bytes for 58mm/80mm Bluetooth thermal printers.
 */
export function buildEscPosBuffer(lines: string[], paperWidth: 58 | 80): Uint8Array {
  const cols = paperWidth === 58 ? 32 : 48;
  const encoder = new TextEncoder();
  const normalized = lines.map((line) =>
    line
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .slice(0, cols),
  );
  const payload = `${normalized.join('\n')}\n\n\n`;
  const textBytes = encoder.encode(payload);
  // ESC @ (init) + text + GS V 1 (partial cut)
  const out = new Uint8Array(2 + textBytes.length + 3);
  out[0] = 0x1b;
  out[1] = 0x40;
  out.set(textBytes, 2);
  out[2 + textBytes.length] = 0x1d;
  out[3 + textBytes.length] = 0x56;
  out[4 + textBytes.length] = 0x01;
  return out;
}
