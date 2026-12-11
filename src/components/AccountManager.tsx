import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  Phone,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  Unlock,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import type {
  CreateUserAccountPayload,
  Student,
  TeacherProfile,
  UserAccount,
  UserRole,
} from '../types/school';
import { getLocalizedRoleLabel } from '../utils/i18n';
import { formatTeacherDisplayName } from '../utils/permissions';

interface AccountManagerProps {
  currentUserId: string;
  hasServerAuthSession: boolean;
  accounts: UserAccount[];
  isLoading: boolean;
  teachers: TeacherProfile[];
  students: Student[];
  showCreateModal: boolean;
  onOpenCreateModal: () => void;
  onCloseCreateModal: () => void;
  onCreateAccount: (
    payload: CreateUserAccountPayload,
  ) => Promise<{
    ok: boolean;
    account?: UserAccount;
    error?: string;
    fieldErrors?: Record<string, string>;
  }>;
  onToggleStatus: (accountId: string) => Promise<{ ok: boolean; error?: string }>;
  onResetPassword: (
    accountId: string,
    newPassword: string,
  ) => Promise<{ ok: boolean; error?: string }>;
  onDeleteAccount: (accountId: string) => Promise<{ ok: boolean; error?: string }>;
}

const INITIAL_FORM: CreateUserAccountPayload = {
  lastName: '',
  firstName: '',
  phone: '',
  email: '',
  username: '',
  password: '',
  role: 'teacher',
  linkedTeacherUid: '',
  linkedStudentCode: '',
};

export function AccountManager({
  currentUserId,
  hasServerAuthSession,
  accounts,
  isLoading,
  teachers,
  students,
  showCreateModal,
  onOpenCreateModal,
  onCloseCreateModal,
  onCreateAccount,
  onToggleStatus,
  onResetPassword,
  onDeleteAccount,
}: AccountManagerProps) {
  const { lang, t } = useLanguage();

  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);

  // Create modal form state
  const [form, setForm] = useState<CreateUserAccountPayload>(INITIAL_FORM);
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Reset password modal state
  const [resetTarget, setResetTarget] = useState<UserAccount | null>(null);
  const [resetPasswordInput, setResetPasswordInput] = useState('');
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);
  const [isResetting, setIsResetting] = useState(false);

  // Inline delete confirmation state (avoids window.confirm inside iframe)
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  const stats = useMemo(() => {
    const active = accounts.filter((a) => a.status === 'active').length;
    const teacherCount = accounts.filter((a) => a.role === 'teacher').length;
    const parentCount = accounts.filter((a) => a.role === 'parent').length;
    return {
      total: accounts.length,
      active,
      teacherCount,
      parentCount,
    };
  }, [accounts]);

  const filteredAccounts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return accounts.filter((acc) => {
      if (roleFilter !== 'all' && acc.role !== roleFilter) return false;
      if (!q) return true;
      return (
        acc.displayName.toLowerCase().includes(q) ||
        acc.username.toLowerCase().includes(q) ||
        acc.phone.toLowerCase().includes(q) ||
        acc.email.toLowerCase().includes(q)
      );
    });
  }, [accounts, roleFilter, searchQuery]);

  const handleCloseCreate = () => {
    setForm(INITIAL_FORM);
    setFieldErrors({});
    setFormError(null);
    setShowPassword(false);
    onCloseCreateModal();
  };

  const handleSubmitCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFieldErrors({});
    setIsSubmitting(true);
    try {
      const result = await onCreateAccount({
        ...form,
        linkedTeacherUid: form.role === 'teacher' ? form.linkedTeacherUid || undefined : undefined,
        linkedStudentCode: form.role === 'parent' ? form.linkedStudentCode || undefined : undefined,
      });
      if (!result.ok) {
        if (result.fieldErrors) setFieldErrors(result.fieldErrors);
        if (result.error) setFormError(result.error);
        return;
      }
      handleCloseCreate();
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleStatus = async (accountId: string) => {
    setActionError(null);
    const res = await onToggleStatus(accountId);
    if (!res.ok && res.error) {
      setActionError(res.error);
    }
  };

  const handleConfirmDelete = async (accountId: string) => {
    setActionError(null);
    const res = await onDeleteAccount(accountId);
    if (!res.ok && res.error) {
      setActionError(res.error);
    }
    setPendingDeleteId(null);
  };

  const handleSubmitResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    setResetError(null);
    setIsResetting(true);
    try {
      const res = await onResetPassword(resetTarget.id, resetPasswordInput);
      if (!res.ok) {
        setResetError(res.error || 'Không thể đặt lại mật khẩu.');
        return;
      }
      setResetTarget(null);
      setResetPasswordInput('');
      setShowResetPassword(false);
    } finally {
      setIsResetting(false);
    }
  };

  const roleBadgeClass = (role: UserRole): string => {
    if (role === 'admin') return 'bg-blue-50 text-blue-800 border-blue-200';
    if (role === 'teacher') return 'bg-indigo-50 text-indigo-800 border-indigo-200';
    return 'bg-amber-50 text-amber-800 border-amber-200';
  };

  return (
    <div className="space-y-6">
      {!hasServerAuthSession && (
        <div
          role="alert"
          className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-sm flex items-start gap-3"
        >
          <AlertCircle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
          <p>{t('admin.accounts.noServerSession')}</p>
        </div>
      )}

      {/* Summary KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500">{t('admin.accounts.totalCount')}</div>
          <div className="mt-2 font-mono tabular-nums text-2xl font-bold text-slate-900">
            {stats.total}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500">{t('admin.accounts.activeCount')}</div>
          <div className="mt-2 font-mono tabular-nums text-2xl font-bold text-emerald-700">
            {stats.active}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500">{t('admin.accounts.teacherCount')}</div>
          <div className="mt-2 font-mono tabular-nums text-2xl font-bold text-blue-800">
            {stats.teacherCount}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
          <div className="text-xs font-medium text-slate-500">{t('admin.accounts.parentCount')}</div>
          <div className="mt-2 font-mono tabular-nums text-2xl font-bold text-slate-900">
            {stats.parentCount}
          </div>
        </div>
      </div>

      {/* Main Directory Card */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-blue-700 shrink-0" />
              <span>{t('admin.accounts.heading')}</span>
            </h2>
            <p className="text-xs text-slate-500 mt-1">{t('admin.accounts.subtitle')}</p>
          </div>
          <button
            type="button"
            disabled={!hasServerAuthSession}
            onClick={onOpenCreateModal}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-blue-800 hover:bg-blue-900 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-colors disabled:opacity-50"
          >
            <UserPlus className="w-4 h-4" />
            <span>{t('admin.cta.createAccount')}</span>
          </button>
        </div>

        {/* Filter & Search Bar */}
        <div className="px-5 py-3.5 bg-slate-50/70 border-b border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(['all', 'admin', 'teacher', 'parent'] as const).map((role) => {
              const active = roleFilter === role;
              const label =
                role === 'all'
                  ? t('admin.accounts.filterAll', { count: accounts.length })
                  : getLocalizedRoleLabel(role, lang);
              return (
                <button
                  key={role}
                  type="button"
                  onClick={() => setRoleFilter(role)}
                  className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    active
                      ? 'bg-blue-800 text-white'
                      : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div className="relative w-full md:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('admin.accounts.searchPlaceholder')}
              className="w-full min-h-[38px] pl-9 pr-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
            />
          </div>
        </div>

        {actionError && (
          <div
            role="alert"
            className="mx-5 mt-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-800 flex items-center justify-between gap-2"
          >
            <span>{actionError}</span>
            <button
              type="button"
              onClick={() => setActionError(null)}
              className="p-1 text-rose-600 hover:bg-rose-100 rounded-lg"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {isLoading ? (
          <div className="p-10 text-center text-sm text-slate-500">{t('app.loading')}</div>
        ) : filteredAccounts.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Users className="w-8 h-8 text-slate-300 mx-auto" />
            <div className="font-medium text-sm text-slate-800">{t('admin.accounts.emptyTitle')}</div>
            <p className="text-xs text-slate-500 max-w-md mx-auto">{t('admin.accounts.emptyDesc')}</p>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/50 text-xs font-semibold text-slate-500">
                    <th className="py-3 px-5">{t('admin.accounts.colFullName')}</th>
                    <th className="py-3 px-4">{t('admin.accounts.colUsername')}</th>
                    <th className="py-3 px-4">{t('admin.accounts.colContact')}</th>
                    <th className="py-3 px-4">{t('admin.accounts.colRole')}</th>
                    <th className="py-3 px-4">{t('admin.accounts.colStatus')}</th>
                    <th className="py-3 px-5 text-right">{t('admin.accounts.colActions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredAccounts.map((acc) => {
                    const isSelf = acc.id === currentUserId;
                    const isConfirmingDelete = pendingDeleteId === acc.id;
                    return (
                      <tr key={acc.id} className="hover:bg-slate-50/60 transition-colors">
                        <td className="py-3.5 px-5">
                          <div className="font-semibold text-slate-900">{acc.displayName}</div>
                          <div className="text-xs text-slate-500">
                            {acc.lastName} · {acc.firstName}
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="font-mono text-xs bg-slate-100 text-slate-800 px-2 py-1 rounded-md">
                            @{acc.username}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-xs text-slate-600 space-y-0.5">
                          {acc.phone ? (
                            <div className="flex items-center gap-1.5">
                              <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              <span>{acc.phone}</span>
                            </div>
                          ) : null}
                          {acc.email ? (
                            <div className="flex items-center gap-1.5">
                              <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              <span className="truncate max-w-[200px]">{acc.email}</span>
                            </div>
                          ) : null}
                          {!acc.phone && !acc.email && (
                            <span className="text-slate-400">{t('admin.accounts.noContact')}</span>
                          )}
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md border text-xs font-medium ${roleBadgeClass(acc.role)}`}
                          >
                            <ShieldCheck className="w-3 h-3" />
                            {getLocalizedRoleLabel(acc.role, lang)}
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-medium ${
                              acc.status === 'active'
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-rose-50 text-rose-700'
                            }`}
                          >
                            {acc.status === 'active'
                              ? t('admin.accounts.statusActive')
                              : t('admin.accounts.statusInactive')}
                          </span>
                        </td>
                        <td className="py-3.5 px-5 text-right">
                          {isConfirmingDelete ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleConfirmDelete(acc.id)}
                                className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
                              >
                                {t('admin.accounts.deleteBtn')}
                              </button>
                              <button
                                type="button"
                                onClick={() => setPendingDeleteId(null)}
                                className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 text-xs font-medium"
                              >
                                {t('common.cancel')}
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setResetTarget(acc);
                                  setResetPasswordInput('');
                                  setResetError(null);
                                }}
                                className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 text-xs font-medium inline-flex items-center gap-1"
                              >
                                <KeyRound className="w-3.5 h-3.5" />
                                <span>{t('admin.accounts.resetPasswordBtn')}</span>
                              </button>
                              <button
                                type="button"
                                disabled={isSelf}
                                onClick={() => handleToggleStatus(acc.id)}
                                className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 text-xs font-medium inline-flex items-center gap-1 disabled:opacity-40"
                              >
                                {acc.status === 'active' ? (
                                  <>
                                    <Lock className="w-3.5 h-3.5" />
                                    <span>{t('admin.accounts.lockBtn')}</span>
                                  </>
                                ) : (
                                  <>
                                    <Unlock className="w-3.5 h-3.5" />
                                    <span>{t('admin.accounts.unlockBtn')}</span>
                                  </>
                                )}
                              </button>
                              <button
                                type="button"
                                disabled={isSelf}
                                onClick={() => setPendingDeleteId(acc.id)}
                                aria-label={t('admin.accounts.deleteBtn')}
                                className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 disabled:opacity-40"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Card List (zero horizontal overflow) */}
            <div className="md:hidden divide-y divide-slate-100">
              {filteredAccounts.map((acc) => {
                const isSelf = acc.id === currentUserId;
                return (
                  <div key={acc.id} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-semibold text-sm text-slate-900 truncate">
                          {acc.displayName}
                        </div>
                        <div className="font-mono text-xs text-slate-600 mt-0.5">
                          @{acc.username}
                        </div>
                      </div>
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[11px] font-medium shrink-0 ${roleBadgeClass(acc.role)}`}
                      >
                        {getLocalizedRoleLabel(acc.role, lang)}
                      </span>
                    </div>

                    {(acc.phone || acc.email) && (
                      <div className="text-xs text-slate-600 space-y-1">
                        {acc.phone && <div>{acc.phone}</div>}
                        {acc.email && <div className="truncate">{acc.email}</div>}
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium ${
                          acc.status === 'active'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-rose-50 text-rose-700'
                        }`}
                      >
                        {acc.status === 'active'
                          ? t('admin.accounts.statusActive')
                          : t('admin.accounts.statusInactive')}
                      </span>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setResetTarget(acc);
                            setResetPasswordInput('');
                            setResetError(null);
                          }}
                          className="min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-medium text-slate-700"
                        >
                          {t('admin.accounts.resetPasswordBtn')}
                        </button>
                        <button
                          type="button"
                          disabled={isSelf}
                          onClick={() => handleToggleStatus(acc.id)}
                          className="min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 disabled:opacity-40"
                        >
                          {acc.status === 'active'
                            ? t('admin.accounts.lockBtn')
                            : t('admin.accounts.unlockBtn')}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* CREATE USER ACCOUNT MODAL (Admin-only) */}
      {showCreateModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={handleCloseCreate}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-account-modal-title"
            className="w-full sm:max-w-lg max-h-[92vh] overflow-y-auto bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3
                  id="create-account-modal-title"
                  className="font-display text-lg font-bold text-slate-900 flex items-center gap-2"
                >
                  <Plus className="w-5 h-5 text-blue-700" />
                  <span>{t('admin.accounts.modalTitle')}</span>
                </h3>
                <p className="text-xs text-slate-500 mt-1">{t('admin.accounts.modalSubtitle')}</p>
              </div>
              <button
                type="button"
                onClick={handleCloseCreate}
                aria-label={t('common.close')}
                className="min-w-[38px] min-h-[38px] rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitCreate} className="space-y-4" noValidate>
              {/* Họ & Tên */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label
                    htmlFor="acc-last-name"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    {t('account.lastName')} <span className="text-rose-600">*</span>
                  </label>
                  <input
                    id="acc-last-name"
                    type="text"
                    required
                    value={form.lastName}
                    onChange={(e) => {
                      setForm((prev) => ({ ...prev, lastName: e.target.value }));
                      setFieldErrors((prev) => ({ ...prev, lastName: '' }));
                    }}
                    placeholder={t('account.lastNamePlaceholder')}
                    className="w-full min-h-[42px] px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
                  />
                  {fieldErrors.lastName && (
                    <p className="text-xs text-rose-600 mt-1">{fieldErrors.lastName}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="acc-first-name"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    {t('account.firstName')} <span className="text-rose-600">*</span>
                  </label>
                  <input
                    id="acc-first-name"
                    type="text"
                    required
                    value={form.firstName}
                    onChange={(e) => {
                      setForm((prev) => ({ ...prev, firstName: e.target.value }));
                      setFieldErrors((prev) => ({ ...prev, firstName: '' }));
                    }}
                    placeholder={t('account.firstNamePlaceholder')}
                    className="w-full min-h-[42px] px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
                  />
                  {fieldErrors.firstName && (
                    <p className="text-xs text-rose-600 mt-1">{fieldErrors.firstName}</p>
                  )}
                </div>
              </div>

              {/* Số điện thoại (optional) & Email (optional) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label
                    htmlFor="acc-phone"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    {t('account.phoneOptional')}
                  </label>
                  <input
                    id="acc-phone"
                    type="tel"
                    value={form.phone ?? ''}
                    onChange={(e) => {
                      setForm((prev) => ({ ...prev, phone: e.target.value }));
                      setFieldErrors((prev) => ({ ...prev, phone: '' }));
                    }}
                    placeholder={t('account.phonePlaceholder')}
                    className="w-full min-h-[42px] px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
                  />
                  {fieldErrors.phone && (
                    <p className="text-xs text-rose-600 mt-1">{fieldErrors.phone}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="acc-email"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    {t('account.emailOptional')}
                  </label>
                  <input
                    id="acc-email"
                    type="email"
                    value={form.email ?? ''}
                    onChange={(e) => {
                      setForm((prev) => ({ ...prev, email: e.target.value }));
                      setFieldErrors((prev) => ({ ...prev, email: '' }));
                    }}
                    placeholder={t('account.emailPlaceholder')}
                    className="w-full min-h-[42px] px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
                  />
                  {fieldErrors.email && (
                    <p className="text-xs text-rose-600 mt-1">{fieldErrors.email}</p>
                  )}
                </div>
              </div>

              {/* Tên tài khoản & Mật khẩu */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label
                    htmlFor="acc-username"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    {t('account.username')} <span className="text-rose-600">*</span>
                  </label>
                  <input
                    id="acc-username"
                    type="text"
                    required
                    autoComplete="off"
                    value={form.username}
                    onChange={(e) => {
                      setForm((prev) => ({ ...prev, username: e.target.value }));
                      setFieldErrors((prev) => ({ ...prev, username: '' }));
                    }}
                    placeholder={t('account.usernamePlaceholder')}
                    className="w-full min-h-[42px] px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
                  />
                  {fieldErrors.username ? (
                    <p className="text-xs text-rose-600 mt-1">{fieldErrors.username}</p>
                  ) : (
                    <p className="text-[11px] text-slate-500 mt-1">{t('account.usernameHint')}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="acc-password"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    {t('account.password')} <span className="text-rose-600">*</span>
                  </label>
                  <div className="relative">
                    <input
                      id="acc-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete="new-password"
                      value={form.password}
                      onChange={(e) => {
                        setForm((prev) => ({ ...prev, password: e.target.value }));
                        setFieldErrors((prev) => ({ ...prev, password: '' }));
                      }}
                      placeholder={t('account.passwordPlaceholder')}
                      className="w-full min-h-[42px] pl-3.5 pr-10 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? t('login.hidePassword') : t('login.showPassword')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {fieldErrors.password && (
                    <p className="text-xs text-rose-600 mt-1">{fieldErrors.password}</p>
                  )}
                </div>
              </div>

              {/* Role Portal Selector */}
              <div>
                <label
                  htmlFor="acc-role"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  {t('account.roleLabel')} <span className="text-rose-600">*</span>
                </label>
                <select
                  id="acc-role"
                  value={form.role}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      role: e.target.value as UserRole,
                      linkedTeacherUid: '',
                      linkedStudentCode: '',
                    }))
                  }
                  className="w-full min-h-[42px] px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
                >
                  <option value="teacher">{getLocalizedRoleLabel('teacher', lang)}</option>
                  <option value="parent">{getLocalizedRoleLabel('parent', lang)}</option>
                  <option value="admin">{getLocalizedRoleLabel('admin', lang)}</option>
                </select>
              </div>

              {/* Optional teacher profile linking */}
              {form.role === 'teacher' && (
                <div>
                  <label
                    htmlFor="acc-link-teacher"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    {t('account.linkTeacherLabel')}
                  </label>
                  <select
                    id="acc-link-teacher"
                    value={form.linkedTeacherUid ?? ''}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, linkedTeacherUid: e.target.value }))
                    }
                    className="w-full min-h-[42px] px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
                  >
                    <option value="">{t('account.linkTeacherAuto')}</option>
                    {teachers.map((teacher) => (
                      <option key={teacher.uid} value={teacher.uid}>
                        {formatTeacherDisplayName(teacher)} ({teacher.assignedClassIds.length} lớp)
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Optional student code linking for parents */}
              {form.role === 'parent' && (
                <div>
                  <label
                    htmlFor="acc-link-student"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    {t('account.linkStudentLabel')}
                  </label>
                  <input
                    id="acc-link-student"
                    type="text"
                    list="student-code-suggestions"
                    value={form.linkedStudentCode ?? ''}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, linkedStudentCode: e.target.value }))
                    }
                    placeholder={t('account.linkStudentPlaceholder')}
                    className="w-full min-h-[42px] px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
                  />
                  <datalist id="student-code-suggestions">
                    {students.slice(0, 30).map((stu) => (
                      <option key={stu.id} value={stu.studentCode}>
                        {stu.fullName} ({stu.className})
                      </option>
                    ))}
                  </datalist>
                </div>
              )}

              {formError && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-800"
                >
                  {formError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={handleCloseCreate}
                  className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="min-h-[42px] px-5 py-2 rounded-xl bg-blue-800 hover:bg-blue-900 text-white text-sm font-semibold transition-colors disabled:opacity-60"
                >
                  {isSubmitting ? t('admin.accounts.creating') : t('admin.accounts.submitCreate')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* RESET PASSWORD MODAL */}
      {resetTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setResetTarget(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="reset-password-modal-title"
            className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3
                  id="reset-password-modal-title"
                  className="font-display text-base font-bold text-slate-900"
                >
                  {t('admin.accounts.resetPasswordTitle')}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {resetTarget.displayName} (@{resetTarget.username})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitResetPassword} className="space-y-4">
              <div>
                <label
                  htmlFor="reset-new-password"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  {t('admin.accounts.newPasswordLabel')} <span className="text-rose-600">*</span>
                </label>
                <div className="relative">
                  <input
                    id="reset-new-password"
                    type={showResetPassword ? 'text' : 'password'}
                    required
                    autoComplete="new-password"
                    value={resetPasswordInput}
                    onChange={(e) => {
                      setResetPasswordInput(e.target.value);
                      setResetError(null);
                    }}
                    placeholder={t('account.passwordPlaceholder')}
                    className="w-full min-h-[42px] pl-3.5 pr-10 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
                  />
                  <button
                    type="button"
                    onClick={() => setShowResetPassword((v) => !v)}
                    aria-label={showResetPassword ? t('login.hidePassword') : t('login.showPassword')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                  >
                    {showResetPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              {resetError && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800"
                >
                  {resetError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setResetTarget(null)}
                  className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm font-medium text-slate-700"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={isResetting}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-blue-800 hover:bg-blue-900 text-white text-xs sm:text-sm font-semibold disabled:opacity-60"
                >
                  {t('admin.accounts.confirmResetBtn')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
