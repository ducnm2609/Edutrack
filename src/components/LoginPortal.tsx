import React, { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Building2,
  Eye,
  EyeOff,
  GraduationCap,
  KeyRound,
  Lock,
  ShieldCheck,
  User,
  Users,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useSchoolStore } from '../context/SchoolStoreContext';
import { LanguageSwitcher } from './LanguageSwitcher';

export function LoginPortal() {
  const {
    authStatus,
    bootstrapAdmin,
    loginWithPassword,
    loginWithGoogle,
    authError,
    schools,
    students,
  } = useSchoolStore();
  const { t } = useLanguage();

  // Single unified username + password login state
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // First-run initial administrator setup state (only when ADMIN_PASSWORD is unset and no admin exists)
  const [setupForm, setSetupForm] = useState({
    lastName: '',
    firstName: '',
    phone: '',
    email: '',
    username: '',
    password: '',
  });
  const [showSetupPassword, setShowSetupPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const [localError, setLocalError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isConnectingGoogle, setIsConnectingGoogle] = useState(false);

  const showFirstRunAdminSetup = authStatus.needsAdminSetup;

  const handlePasswordSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setIsSubmitting(true);
    try {
      const result = await loginWithPassword(username, password);
      if (!result.ok && result.error) {
        setLocalError(result.error);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleBootstrapAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setFieldErrors({});
    setIsSubmitting(true);
    try {
      const result = await bootstrapAdmin(setupForm);
      if (!result.ok) {
        if (result.fieldErrors) setFieldErrors(result.fieldErrors);
        if (result.error) setLocalError(result.error);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setLocalError(null);
    setIsConnectingGoogle(true);
    try {
      await loginWithGoogle();
    } finally {
      setIsConnectingGoogle(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Clean single-row Top Bar */}
      <header className="w-full bg-white border-b border-slate-200 px-3 sm:px-8 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2 sm:gap-2.5 whitespace-nowrap shrink-0">
          <div className="w-8 h-8 rounded-lg bg-blue-800 text-white flex items-center justify-center">
            <GraduationCap className="w-5 h-5" />
          </div>
          <span className="font-display text-base sm:text-lg font-bold tracking-tight text-slate-900">
            EduTrack VN
          </span>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <LanguageSwitcher compact />
        </div>
      </header>

      {/* Main Split Workspace */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-8 py-6 lg:py-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
        {/* Left Column: Editorial Overview & Campus Blueprint Visual */}
        <section className="lg:col-span-6 flex flex-col justify-between bg-slate-900 text-white rounded-2xl p-6 sm:p-10 relative overflow-hidden">
          <div className="relative z-10 space-y-6">
            <p className="text-xs font-medium text-blue-300 tracking-wide">
              {t('login.heroEyebrow')}
            </p>
            <h1 className="font-display text-2xl sm:text-4xl font-bold leading-tight tracking-tight text-balance">
              {t('login.heroTitle')}
            </h1>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-xl">
              {t('login.heroSubtitle')}
            </p>

            {/* Clean unboxed metrics bar */}
            <div className="grid grid-cols-3 gap-4 pt-4 border-t border-slate-800">
              <div>
                <div className="font-mono tabular-nums text-2xl font-semibold text-white">
                  {schools.length}
                </div>
                <div className="text-xs text-slate-400 mt-1">{t('login.metricSchools')}</div>
              </div>
              <div>
                <div className="font-mono tabular-nums text-2xl font-semibold text-white">
                  {students.length}
                </div>
                <div className="text-xs text-slate-400 mt-1">{t('login.metricStudents')}</div>
              </div>
              <div>
                <div className="text-2xl font-semibold text-white flex items-baseline gap-1.5">
                  <span className="font-mono tabular-nums">3</span>
                  <span className="font-display text-lg font-semibold">
                    {t('login.metricPortalsUnit')}
                  </span>
                </div>
                <div className="text-xs text-slate-400 mt-1">{t('login.metricPortalsLabel')}</div>
              </div>
            </div>
          </div>

          {/* Crisp Architectural Campus Blueprint SVG */}
          <div className="relative z-10 mt-8 pt-6 border-t border-slate-800/80">
            <svg
              viewBox="0 0 520 180"
              className="w-full h-auto text-slate-700"
              role="img"
              aria-label="EduTrack VN school network architecture illustration"
            >
              <rect x="8" y="16" width="504" height="148" rx="12" fill="#0F172A" stroke="#334155" strokeWidth="1" />
              <path d="M40 132 H480" stroke="#334155" strokeWidth="1.5" />
              <rect x="70" y="54" width="150" height="78" fill="#1E293B" stroke="#475569" strokeWidth="1.2" />
              <path d="M62 54 L145 28 L228 54 Z" fill="#1E3A8A" stroke="#60A5FA" strokeWidth="1.2" />
              <rect x="88" y="72" width="22" height="24" rx="2" fill="#3B82F6" fillOpacity="0.35" />
              <rect x="122" y="72" width="22" height="24" rx="2" fill="#3B82F6" fillOpacity="0.35" />
              <rect x="156" y="72" width="22" height="24" rx="2" fill="#3B82F6" fillOpacity="0.35" />
              <rect x="190" y="72" width="16" height="24" rx="2" fill="#3B82F6" fillOpacity="0.25" />
              <rect x="132" y="106" width="26" height="26" rx="2" fill="#0F172A" stroke="#60A5FA" strokeWidth="1" />
              <rect x="256" y="68" width="112" height="64" fill="#1E293B" stroke="#475569" strokeWidth="1.2" />
              <rect x="272" y="84" width="20" height="16" rx="2" fill="#94A3B8" fillOpacity="0.25" />
              <rect x="302" y="84" width="20" height="16" rx="2" fill="#94A3B8" fillOpacity="0.25" />
              <rect x="332" y="84" width="20" height="16" rx="2" fill="#94A3B8" fillOpacity="0.25" />
              <rect x="272" y="108" width="80" height="8" rx="2" fill="#334155" />
              <rect x="394" y="42" width="86" height="90" rx="8" fill="#1E293B" stroke="#60A5FA" strokeWidth="1.2" />
              <rect x="406" y="56" width="42" height="6" rx="2" fill="#60A5FA" />
              <rect x="406" y="70" width="62" height="4" rx="2" fill="#475569" />
              <rect x="406" y="82" width="54" height="18" rx="4" fill="#15803D" fillOpacity="0.35" stroke="#22C55E" strokeWidth="0.8" />
              <rect x="406" y="106" width="62" height="14" rx="4" fill="#1E3A8A" fillOpacity="0.5" />
            </svg>
            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
              <span>THPT Chu Văn An</span>
              <span aria-hidden="true">·</span>
              <span>THCS Nguyễn Trường Tộ</span>
              <span aria-hidden="true">·</span>
              <span>Tiểu học Đoàn Thị Điểm</span>
            </div>
          </div>
        </section>

        {/* Right Column: Single Unified Login Portal for Admin, Teacher & Parent */}
        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-2xl p-6 sm:p-10 flex flex-col justify-between">
          <div className="my-auto py-2">
            <div className="mb-6">
              <h2 className="font-display text-2xl font-bold text-slate-900">
                {t('login.unifiedTitle')}
              </h2>
              <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                {t('login.unifiedSubtitle')}
              </p>

              {/* Non-interactive scope indicator showing all 3 roles share this single portal */}
              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-500 border-y border-slate-100 py-2.5">
                <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                  <ShieldCheck className="w-3.5 h-3.5 text-blue-700 shrink-0" />
                  {t('role.admin')}
                </span>
                <span className="text-slate-300" aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                  <BookOpen className="w-3.5 h-3.5 text-blue-700 shrink-0" />
                  {t('role.teacher')}
                </span>
                <span className="text-slate-300" aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                  <Users className="w-3.5 h-3.5 text-blue-700 shrink-0" />
                  {t('role.parent')}
                </span>
              </div>
            </div>

            {/* CASE A: First-Run Initial Admin Setup (only when ADMIN_PASSWORD is unset and no admin exists) */}
            {showFirstRunAdminSetup ? (
              <form onSubmit={handleBootstrapAdminSubmit} className="space-y-3.5" noValidate>
                <div className="p-3.5 rounded-xl bg-blue-50/80 border border-blue-200 space-y-1">
                  <div className="flex items-center gap-2 text-sm font-semibold text-blue-900">
                    <KeyRound className="w-4 h-4 text-blue-700 shrink-0" />
                    <span>{t('login.setupAdminTitle')}</span>
                  </div>
                  <p className="text-xs text-blue-800/90 leading-relaxed">
                    {t('login.setupAdminDesc')}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="setup-last-name"
                      className="block text-xs font-medium text-slate-700 mb-1"
                    >
                      {t('account.lastName')} <span className="text-rose-600">*</span>
                    </label>
                    <input
                      id="setup-last-name"
                      type="text"
                      required
                      value={setupForm.lastName}
                      onChange={(e) => {
                        setSetupForm((prev) => ({ ...prev, lastName: e.target.value }));
                        setFieldErrors((prev) => ({ ...prev, lastName: '' }));
                      }}
                      placeholder={t('account.lastNamePlaceholder')}
                      className="w-full min-h-[42px] px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
                    />
                    {fieldErrors.lastName && (
                      <p className="text-xs text-rose-600 mt-1">{fieldErrors.lastName}</p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="setup-first-name"
                      className="block text-xs font-medium text-slate-700 mb-1"
                    >
                      {t('account.firstName')} <span className="text-rose-600">*</span>
                    </label>
                    <input
                      id="setup-first-name"
                      type="text"
                      required
                      value={setupForm.firstName}
                      onChange={(e) => {
                        setSetupForm((prev) => ({ ...prev, firstName: e.target.value }));
                        setFieldErrors((prev) => ({ ...prev, firstName: '' }));
                      }}
                      placeholder={t('account.firstNamePlaceholder')}
                      className="w-full min-h-[42px] px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
                    />
                    {fieldErrors.firstName && (
                      <p className="text-xs text-rose-600 mt-1">{fieldErrors.firstName}</p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="setup-phone"
                      className="block text-xs font-medium text-slate-700 mb-1"
                    >
                      {t('account.phoneOptional')}
                    </label>
                    <input
                      id="setup-phone"
                      type="tel"
                      value={setupForm.phone}
                      onChange={(e) => {
                        setSetupForm((prev) => ({ ...prev, phone: e.target.value }));
                        setFieldErrors((prev) => ({ ...prev, phone: '' }));
                      }}
                      placeholder={t('account.phonePlaceholder')}
                      className="w-full min-h-[42px] px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
                    />
                    {fieldErrors.phone && (
                      <p className="text-xs text-rose-600 mt-1">{fieldErrors.phone}</p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="setup-email"
                      className="block text-xs font-medium text-slate-700 mb-1"
                    >
                      {t('account.emailOptional')}
                    </label>
                    <input
                      id="setup-email"
                      type="email"
                      value={setupForm.email}
                      onChange={(e) => {
                        setSetupForm((prev) => ({ ...prev, email: e.target.value }));
                        setFieldErrors((prev) => ({ ...prev, email: '' }));
                      }}
                      placeholder={t('account.emailPlaceholder')}
                      className="w-full min-h-[42px] px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
                    />
                    {fieldErrors.email && (
                      <p className="text-xs text-rose-600 mt-1">{fieldErrors.email}</p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="setup-username"
                      className="block text-xs font-medium text-slate-700 mb-1"
                    >
                      {t('account.username')} <span className="text-rose-600">*</span>
                    </label>
                    <input
                      id="setup-username"
                      type="text"
                      required
                      autoComplete="username"
                      value={setupForm.username}
                      onChange={(e) => {
                        setSetupForm((prev) => ({ ...prev, username: e.target.value }));
                        setFieldErrors((prev) => ({ ...prev, username: '' }));
                      }}
                      placeholder={t('login.usernamePlaceholder')}
                      className="w-full min-h-[42px] px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
                    />
                    {fieldErrors.username && (
                      <p className="text-xs text-rose-600 mt-1">{fieldErrors.username}</p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="setup-password"
                      className="block text-xs font-medium text-slate-700 mb-1"
                    >
                      {t('account.password')} <span className="text-rose-600">*</span>
                    </label>
                    <div className="relative">
                      <input
                        id="setup-password"
                        type={showSetupPassword ? 'text' : 'password'}
                        required
                        autoComplete="new-password"
                        value={setupForm.password}
                        onChange={(e) => {
                          setSetupForm((prev) => ({ ...prev, password: e.target.value }));
                          setFieldErrors((prev) => ({ ...prev, password: '' }));
                        }}
                        placeholder={t('account.passwordPlaceholder')}
                        className="w-full min-h-[42px] pl-3 pr-10 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
                      />
                      <button
                        type="button"
                        onClick={() => setShowSetupPassword((v) => !v)}
                        aria-label={
                          showSetupPassword ? t('login.hidePassword') : t('login.showPassword')
                        }
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                      >
                        {showSetupPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                    {fieldErrors.password && (
                      <p className="text-xs text-rose-600 mt-1">{fieldErrors.password}</p>
                    )}
                  </div>
                </div>

                {(localError || authError) && (
                  <div
                    role="alert"
                    className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-800"
                  >
                    {localError || authError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-blue-800 hover:bg-blue-900 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
                >
                  <span>
                    {isSubmitting ? t('login.setupAdminCreating') : t('login.setupAdminCta')}
                  </span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </button>
              </form>
            ) : (
              /* CASE B: Single Unified Username + Password Authentication Form */
              <form onSubmit={handlePasswordSignIn} className="space-y-4">
                {authStatus.hasEnvAdmin && authStatus.envAdminUsernameHint && (
                  <div className="px-3.5 py-2.5 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-900">
                    {t('login.envAdminHint', { username: authStatus.envAdminUsernameHint })}
                  </div>
                )}

                <div className="space-y-1.5">
                  <label
                    htmlFor="login-username"
                    className="block text-sm font-medium text-slate-700"
                  >
                    {t('login.usernameLabel')}
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="login-username"
                      type="text"
                      required
                      autoComplete="username"
                      value={username}
                      onChange={(e) => {
                        setUsername(e.target.value);
                        setLocalError(null);
                      }}
                      placeholder={t('login.usernamePlaceholder')}
                      className="w-full min-h-[46px] pl-10 pr-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="login-password"
                    className="block text-sm font-medium text-slate-700"
                  >
                    {t('login.passwordLabel')}
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        setLocalError(null);
                      }}
                      placeholder={t('login.passwordPlaceholder')}
                      className="w-full min-h-[46px] pl-10 pr-11 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-700/20 focus:border-blue-700"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? t('login.hidePassword') : t('login.showPassword')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-400 hover:text-slate-700"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <p className="text-xs text-slate-500">{t('login.unifiedAccountHint')}</p>

                {(localError || authError) && (
                  <div
                    role="alert"
                    className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-800"
                  >
                    {localError || authError}
                  </div>
                )}

                <div className="space-y-3 pt-1">
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-blue-800 hover:bg-blue-900 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
                  >
                    <span>{isSubmitting ? t('login.signingIn') : t('login.unifiedCta')}</span>
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  </button>

                  <div className="relative flex items-center py-1">
                    <div className="flex-grow border-t border-slate-200" />
                    <span className="flex-shrink mx-3 text-xs text-slate-400">
                      {t('login.orCloudDivider')}
                    </span>
                    <div className="flex-grow border-t border-slate-200" />
                  </div>

                  <button
                    type="button"
                    disabled={isConnectingGoogle}
                    onClick={handleGoogleSignIn}
                    className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 text-sm font-medium flex items-center justify-center gap-2.5 transition-colors disabled:opacity-60"
                  >
                    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#4285F4"
                        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45c-.28 1.48-1.12 2.74-2.38 3.58v2.98h3.85c2.25-2.07 3.57-5.12 3.57-8.59z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 24c3.24 0 5.95-1.07 7.94-2.9l-3.85-2.98c-1.07.72-2.44 1.15-4.09 1.15-3.14 0-5.8-2.12-6.75-4.97H1.28v3.08C3.25 21.3 7.31 24 12 24z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.25 14.3A7.2 7.2 0 0 1 4.87 12c0-.8.14-1.57.38-2.3V6.62H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.38l3.97-3.08z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 4.73c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.18 15.24 0 12 0 7.31 0 3.25 2.7 1.28 6.62L5.25 9.7c.95-2.85 3.61-4.97 6.75-4.97z"
                      />
                    </svg>
                    <span>
                      {isConnectingGoogle
                        ? t('login.connectingGoogle')
                        : t('login.unifiedGoogleCta')}
                    </span>
                  </button>
                </div>
              </form>
            )}
          </div>

          <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between gap-2 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              {t('login.footerDeviceSupport')}
            </span>
            <span className="text-right">{t('login.footerSecurity')}</span>
          </div>
        </section>
      </main>
    </div>
  );
}
