import React, { useState } from 'react';
import { Lock, Plus, ShieldCheck, UserCheck } from 'lucide-react';
import type { ProStrings } from '../i18n';
import type { AuditEntry, OperatorRole, ProLang, TeamMember } from '../types';
import { uid } from '../utils';

interface Props {
  lang: ProLang;
  t: ProStrings;
  team: TeamMember[];
  activeMember: TeamMember;
  auditLog: AuditEntry[];
  onSwitchMember: (member: TeamMember) => void;
  onAddMember: (member: TeamMember) => void;
  onToggleMember: (id: string) => void;
}

const ROLE_RIGHTS: Array<{ permFr: string; permAr: string; patron: boolean; caissier: boolean; livreur: boolean }> = [
  { permFr: 'Encaisser & tickets', permAr: 'البيع والتذاكر', patron: true, caissier: true, livreur: true },
  { permFr: 'Cridi & relances clients', permAr: 'الكريدي والتذكير', patron: true, caissier: true, livreur: true },
  { permFr: 'Recharges / Factures / Services', permAr: 'التعبئة والفواتير', patron: true, caissier: true, livreur: false },
  { permFr: 'Fournisseurs & prix de gros', permAr: 'الموردون وأسعار الجملة', patron: true, caissier: false, livreur: false },
  { permFr: 'Bénéfice net & suppression', permAr: 'الربح الصافي والحذف', patron: true, caissier: false, livreur: false },
];

export const TeamPinPanel: React.FC<Props> = ({
  lang,
  t,
  team,
  activeMember,
  auditLog,
  onSwitchMember,
  onAddMember,
  onToggleMember,
}) => {
  const isAr = lang === 'ar';
  const [targetMember, setTargetMember] = useState<TeamMember>(activeMember);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');
  const [showAdd, setShowAdd] = useState(false);

  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState<OperatorRole>('caissier');
  const [newPin, setNewPin] = useState('');
  const [newPhone, setNewPhone] = useState('');

  const handleDigit = (digit: string) => {
    setPinError('');
    if (pinInput.length >= 4) return;
    const next = `${pinInput}${digit}`;
    setPinInput(next);
    if (next.length === 4) {
      if (next === targetMember.pin) {
        onSwitchMember(targetMember);
        setPinInput('');
      } else {
        setPinError(isAr ? 'رمز PIN غير صحيح' : 'Code PIN incorrect');
        setTimeout(() => setPinInput(''), 350);
      }
    }
  };

  const handleAddMember = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !/^\d{4}$/.test(newPin)) return;
    onAddMember({
      id: uid('tm'),
      name: newName.trim(),
      role: newRole,
      pin: newPin,
      phone: newPhone.trim(),
      active: true,
    });
    setNewName('');
    setNewPin('');
    setNewPhone('');
    setShowAdd(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-[#141A16]">
            {isAr ? 'تعدد المستخدمين ورمز PIN السريع' : 'Multi-utilisateurs (Patron / Caissier / Livreur) & code PIN'}
          </h2>
          <p className="mt-1 text-sm text-[#5C665F]">
            {isAr
              ? 'حماية الأرباح وأثمنة الشراء وسجل الحذف بتبديل سريع برمز PIN من 4 أرقام.'
              : 'Changez d’opérateur en 2 secondes par code PIN. Le bénéfice net et les prix d’achat restent protégés.'}
          </p>
        </div>

        {activeMember.role === 'patron' && (
          <button
            type="button"
            onClick={() => setShowAdd((v) => !v)}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#1F7143] px-4 py-2 text-xs font-semibold text-white hover:bg-[#14532F]"
          >
            <Plus className="h-3.5 w-3.5" />
            {isAr ? 'إضافة مستخدم' : 'Ajouter un membre'}
          </button>
        )}
      </div>

      {showAdd && (
        <form
          onSubmit={handleAddMember}
          className="grid grid-cols-1 gap-3 rounded-xl border border-[#E3DDD5] bg-white p-4 sm:grid-cols-2 lg:grid-cols-5"
        >
          <input
            required
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder={isAr ? 'الاسم' : 'Prénom'}
            className="rounded-lg border border-[#E3DDD5] px-3 py-2 text-sm"
          />
          <select
            value={newRole}
            onChange={(e) => setNewRole(e.target.value as OperatorRole)}
            className="rounded-lg border border-[#E3DDD5] bg-white px-3 py-2 text-sm"
          >
            <option value="caissier">{t.roles.caissier}</option>
            <option value="livreur">{t.roles.livreur}</option>
            <option value="patron">{t.roles.patron}</option>
          </select>
          <input
            required
            pattern="\d{4}"
            maxLength={4}
            value={newPin}
            onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
            placeholder={isAr ? 'PIN (4 أرقام)' : 'PIN 4 chiffres'}
            className="rounded-lg border border-[#E3DDD5] px-3 py-2 font-mono text-sm"
          />
          <input
            value={newPhone}
            onChange={(e) => setNewPhone(e.target.value)}
            placeholder="06XXXXXXXX"
            className="rounded-lg border border-[#E3DDD5] px-3 py-2 font-mono text-sm"
          />
          <button
            type="submit"
            className="rounded-lg bg-[#1F7143] px-4 py-2 text-sm font-semibold text-white hover:bg-[#14532F]"
          >
            {t.save}
          </button>
        </form>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* PIN Keypad */}
        <div className="rounded-xl border border-[#E3DDD5] bg-white p-5 xl:col-span-5">
          <div className="flex items-center gap-2 text-sm font-bold text-[#141A16]">
            <Lock className="h-4 w-4 text-[#1F7143]" />
            <span>{isAr ? 'التبديل برمز PIN' : 'Changer d’opérateur'}</span>
          </div>
          <p className="mt-1 text-xs text-[#5C665F]">
            {isAr
              ? 'اختر المستخدم ثم أدخل رمز PIN (مثال: Rachid 1234 · Youssef 2222 · Amine 3333)'
              : 'Sélectionnez un compte puis tapez le PIN (Démo : Rachid 1234 · Youssef 2222 · Amine 3333).'}
          </p>

          <div className="mt-4 flex flex-wrap gap-2">
            {team
              .filter((m) => m.active)
              .map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setTargetMember(m);
                    setPinInput('');
                    setPinError('');
                  }}
                  className={`rounded-lg border px-3 py-2 text-start text-xs transition-colors ${
                    targetMember.id === m.id
                      ? 'border-[#1F7143] bg-[#E8F5EC] text-[#14532F]'
                      : 'border-[#E3DDD5] bg-white text-[#141A16] hover:bg-[#F6F7F6]'
                  }`}
                >
                  <div className="font-semibold">{m.name}</div>
                  <div className="text-[11px] opacity-80">{t.roles[m.role]}</div>
                </button>
              ))}
          </div>

          <div className="mt-4 flex items-center justify-center gap-3">
            {[0, 1, 2, 3].map((idx) => (
              <span
                key={idx}
                className={`h-3.5 w-3.5 rounded-full border ${
                  idx < pinInput.length ? 'border-[#1F7143] bg-[#1F7143]' : 'border-[#C7C2B8] bg-white'
                }`}
              />
            ))}
          </div>
          {pinError && <p className="mt-2 text-center text-xs font-semibold text-[#A63D2A]">{pinError}</p>}

          <div className="mx-auto mt-4 grid max-w-[230px] grid-cols-3 gap-2">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => handleDigit(d)}
                className="h-12 rounded-lg border border-[#E3DDD5] bg-[#F6F7F6] font-mono text-lg font-semibold text-[#141A16] hover:bg-[#E8F5EC]"
              >
                {d}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setPinInput('')}
              className="h-12 rounded-lg border border-[#E3DDD5] text-xs font-semibold text-[#5C665F] hover:bg-[#F6F7F6]"
            >
              CLR
            </button>
            <button
              type="button"
              onClick={() => handleDigit('0')}
              className="h-12 rounded-lg border border-[#E3DDD5] bg-[#F6F7F6] font-mono text-lg font-semibold text-[#141A16] hover:bg-[#E8F5EC]"
            >
              0
            </button>
            <button
              type="button"
              onClick={() => setPinInput((p) => p.slice(0, -1))}
              className="h-12 rounded-lg border border-[#E3DDD5] text-xs font-semibold text-[#5C665F] hover:bg-[#F6F7F6]"
            >
              ←
            </button>
          </div>
        </div>

        {/* Permissions matrix + Team list */}
        <div className="space-y-5 xl:col-span-7">
          <div className="overflow-hidden rounded-xl border border-[#E3DDD5] bg-white">
            <div className="flex items-center gap-2 border-b border-[#E3DDD5] px-4 py-3">
              <ShieldCheck className="h-4 w-4 text-[#1F7143]" />
              <h3 className="text-sm font-bold text-[#141A16]">
                {isAr ? 'مصفوفة الصلاحيات' : 'Matrice des permissions par rôle'}
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="border-b border-[#E3DDD5] bg-[#F6F7F6] text-[#5C665F]">
                  <tr>
                    <th className="px-4 py-2.5 text-start font-medium">{isAr ? 'الوظيفة' : 'Fonction'}</th>
                    <th className="px-3 py-2.5 text-center font-medium">{t.roles.patron}</th>
                    <th className="px-3 py-2.5 text-center font-medium">{t.roles.caissier}</th>
                    <th className="px-3 py-2.5 text-center font-medium">{t.roles.livreur}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E3DDD5]">
                  {ROLE_RIGHTS.map((r) => (
                    <tr key={r.permFr}>
                      <td className="px-4 py-2.5 font-medium text-[#141A16]">{isAr ? r.permAr : r.permFr}</td>
                      <td className="px-3 py-2.5 text-center font-semibold text-[#1F7143]">{r.patron ? 'Oui' : '—'}</td>
                      <td className="px-3 py-2.5 text-center text-[#141A16]">{r.caissier ? 'Oui' : 'Verrouillé'}</td>
                      <td className="px-3 py-2.5 text-center text-[#141A16]">{r.livreur ? 'Oui' : 'Verrouillé'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-[#E3DDD5] bg-white">
            <div className="flex items-center justify-between border-b border-[#E3DDD5] px-4 py-3">
              <h3 className="text-sm font-bold text-[#141A16]">
                {isAr ? 'أعضاء الفريق' : 'Comptes équipe'}
              </h3>
              <span className="inline-flex items-center gap-1 text-xs font-medium text-[#1F7143]">
                <UserCheck className="h-3.5 w-3.5" />
                {activeMember.name} ({t.roles[activeMember.role]})
              </span>
            </div>
            <ul className="divide-y divide-[#E3DDD5] text-sm">
              {team.map((m) => (
                <li key={m.id} className="flex items-center justify-between px-4 py-2.5">
                  <div>
                    <div className="font-semibold text-[#141A16]">
                      {m.name} {m.id === activeMember.id ? '· Actif' : ''}
                    </div>
                    <div className="text-xs text-[#5C665F]">
                      {t.roles[m.role]} {m.phone ? `· ${m.phone}` : ''}
                    </div>
                  </div>
                  {activeMember.role === 'patron' && m.id !== activeMember.id && (
                    <button
                      type="button"
                      onClick={() => onToggleMember(m.id)}
                      className="rounded-lg border border-[#E3DDD5] px-2.5 py-1 text-xs font-medium text-[#141A16] hover:bg-[#F6F7F6]"
                    >
                      {m.active ? (isAr ? 'تعطيل' : 'Désactiver') : isAr ? 'تفعيل' : 'Activer'}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </div>

          {/* Audit log */}
          <div className="overflow-hidden rounded-xl border border-[#E3DDD5] bg-white">
            <div className="border-b border-[#E3DDD5] px-4 py-3">
              <h3 className="text-sm font-bold text-[#141A16]">
                {isAr ? 'سجل العمليات (Audit)' : 'Journal d’audit opérateurs'}
              </h3>
            </div>
            <ul className="max-h-52 divide-y divide-[#E3DDD5] overflow-y-auto text-xs">
              {auditLog.slice(0, 15).map((entry) => (
                <li key={entry.id} className="flex items-start justify-between gap-3 px-4 py-2">
                  <div>
                    <span className="font-semibold text-[#141A16]">{entry.operatorName}</span>{' '}
                    <span className="text-[#5C665F]">({t.roles[entry.role]})</span> — {entry.action} :{' '}
                    <span className="text-[#5C665F]">{entry.detail}</span>
                  </div>
                  <span className="whitespace-nowrap font-mono text-[11px] tabular-nums text-[#5C665F]">
                    {entry.timestamp.slice(11, 16)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};
