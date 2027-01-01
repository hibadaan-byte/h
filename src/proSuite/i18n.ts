import type { OperatorRole, ProLang, ProTab } from './types';

export interface ProStrings {
  suiteTitle: string;
  close: string;
  openLauncher: string;
  online: string;
  offline: string;
  pendingSync: string;
  activeOperator: string;
  switchUser: string;
  tabs: Record<ProTab, { label: string; short: string }>;
  roles: Record<OperatorRole, string>;
  accessRestrictedTitle: string;
  accessRestrictedDesc: string;
  goToTeam: string;
  save: string;
  cancel: string;
  delete: string;
  exportCsv: string;
  print: string;
  whatsapp: string;
  sms: string;
  copy: string;
  copied: string;
  dh: string;
}

const FR: ProStrings = {
  suiteTitle: 'Suite Pro Maroc',
  close: 'Retour à la caisse',
  openLauncher: 'Suite Pro',
  online: 'En ligne',
  offline: 'Hors ligne',
  pendingSync: 'en attente',
  activeOperator: 'Opérateur',
  switchUser: 'Changer PIN',
  tabs: {
    profit: { label: 'Bénéfice & Dépenses', short: 'Bénéfice' },
    cridi: { label: 'Cridi & Relances', short: 'Cridi' },
    suppliers: { label: 'Fournisseurs B2B', short: 'B2B' },
    printer: { label: 'Imprimante & Vrac', short: 'Ticket' },
    team: { label: 'Équipe & Code PIN', short: 'Équipe' },
    services: { label: 'Services & Fidélité', short: 'Services' },
    offline: { label: 'Hors-ligne & PWA', short: 'PWA' },
  },
  roles: {
    patron: 'Patron',
    caissier: 'Caissier',
    livreur: 'Livreur',
  },
  accessRestrictedTitle: 'Accès réservé au Patron',
  accessRestrictedDesc:
    'Votre profil actuel ne permet pas d’ouvrir cette section sensible. Changez d’opérateur avec le code PIN Patron.',
  goToTeam: 'Saisir le code PIN',
  save: 'Enregistrer',
  cancel: 'Annuler',
  delete: 'Supprimer',
  exportCsv: 'Exporter CSV',
  print: 'Imprimer',
  whatsapp: 'WhatsApp',
  sms: 'SMS',
  copy: 'Copier',
  copied: 'Copié',
  dh: 'DH',
};

const AR: ProStrings = {
  suiteTitle: 'جناح برو المغرب',
  close: 'العودة للصندوق',
  openLauncher: 'جناح برو',
  online: 'متصل',
  offline: 'غير متصل',
  pendingSync: 'في الانتظار',
  activeOperator: 'المستخدم',
  switchUser: 'تغيير PIN',
  tabs: {
    profit: { label: 'الربح والمصاريف', short: 'الربح' },
    cridi: { label: 'الكريدي والتذكير', short: 'الكريدي' },
    suppliers: { label: 'الموردون B2B', short: 'الموردون' },
    printer: { label: 'الطابعة والميزان', short: 'التذكرة' },
    team: { label: 'الفريق ورمز PIN', short: 'الفريق' },
    services: { label: 'الخدمات والوفاء', short: 'الخدمات' },
    offline: { label: 'دون إنترنت وPWA', short: 'PWA' },
  },
  roles: {
    patron: 'المسير',
    caissier: 'أمين الصندوق',
    livreur: 'الموزع',
  },
  accessRestrictedTitle: 'صلاحية خاصة بالمسير فقط',
  accessRestrictedDesc:
    'حسابك الحالي لا يسمح بعرض هذه البيانات الحساسة. أدخل رمز PIN الخاص بالمسير للمتابعة.',
  goToTeam: 'إدخال رمز PIN',
  save: 'حفظ',
  cancel: 'إلغاء',
  delete: 'حذف',
  exportCsv: 'تصدير CSV',
  print: 'طباعة',
  whatsapp: 'واتساب',
  sms: 'رسالة SMS',
  copy: 'نسخ',
  copied: 'تم النسخ',
  dh: 'درهم',
};

export function getProStrings(lang: ProLang): ProStrings {
  return lang === 'ar' ? AR : FR;
}

export function canAccessTab(role: OperatorRole, tab: ProTab): boolean {
  if (role === 'patron') return true;
  if (role === 'caissier') {
    return tab !== 'profit' && tab !== 'suppliers';
  }
  // livreur
  return tab === 'cridi' || tab === 'printer' || tab === 'team' || tab === 'offline';
}
