import React, { useState } from 'react';
import {
  CheckCircle2,
  Cloud,
  GraduationCap,
  LogOut,
  Mail,
  Phone,
  ShieldCheck,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useSchoolStore } from '../context/SchoolStoreContext';
import { getInitials } from '../utils/academics';
import { getLocalizedRoleLabel } from '../utils/i18n';
import { LanguageSwitcher } from './LanguageSwitcher';

export interface NavItem {
  id: string;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface AppShellProps {
  navItems: NavItem[];
  activeTab: string;
  onTabChange: (tabId: string) => void;
  pageTitle: string;
  primaryAction?: React.ReactNode;
  children: React.ReactNode;
}

export function AppShell({
  navItems,
  activeTab,
  onTabChange,
  pageTitle,
  primaryAction,
  children,
}: AppShellProps) {
  const { currentUser, cloudSynced, logout, noticeMessage, clearNotice } = useSchoolStore();
  const { lang, t } = useLanguage();
  const [accountSheetOpen, setAccountSheetOpen] = useState(false);

  if (!currentUser) return null;

  const roleLabel = getLocalizedRoleLabel(currentUser.role, lang);
  const accountSubtitle = currentUser.username
    ? `@${currentUser.username}`
    : currentUser.email || roleLabel;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col lg:flex-row">
      {/* Desktop Fixed Left Sidebar (>= 1024px) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-white border-r border-slate-200 z-30">
        <div className="h-16 px-6 flex items-center gap-2.5 border-b border-slate-200 shrink-0">
          <div className="w-8 h-8 rounded-lg bg-blue-800 text-white flex items-center justify-center shrink-0">
            <GraduationCap className="w-5 h-5" />
          </div>
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
            EduTrack VN
          </span>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto" aria-label={t('shell.mainNav')}>
          <div className="px-3 pb-2 text-xs font-medium text-slate-400">
            {t('shell.portalPrefix', { role: roleLabel })}
          </div>
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`w-full min-h-[42px] px-3 py-2.5 rounded-xl text-sm font-medium flex items-center gap-3 transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-blue-50 text-blue-800 font-semibold'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-blue-800' : 'text-slate-400'}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Sidebar Account Footer */}
        <div className="p-4 border-t border-slate-200 space-y-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-slate-900 text-white text-xs font-semibold flex items-center justify-center shrink-0">
              {getInitials(currentUser.displayName)}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold text-slate-900 truncate">
                {currentUser.displayName}
              </div>
              <div className="text-xs text-slate-500 truncate">
                {accountSubtitle} · {cloudSynced ? t('shell.cloudSynced') : roleLabel}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setAccountSheetOpen(true)}
              className="min-h-[38px] px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <UserIcon className="w-3.5 h-3.5" />
              {t('shell.switchRole')}
            </button>
            <button
              type="button"
              onClick={logout}
              className="min-h-[38px] px-2.5 py-1.5 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              {t('shell.logout')}
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-64">
        {/* Sticky Top Header */}
        <header className="sticky top-0 z-20 h-[52px] lg:h-16 bg-white/95 backdrop-blur-md border-b border-slate-200 px-3 sm:px-4 lg:px-8 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
            <div className="lg:hidden w-7 h-7 rounded-lg bg-blue-800 text-white flex items-center justify-center shrink-0">
              <GraduationCap className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex items-center gap-2 text-sm">
              <span className="hidden lg:inline text-slate-400 whitespace-nowrap">
                {roleLabel}
              </span>
              <span className="hidden lg:inline text-slate-300" aria-hidden="true">
                /
              </span>
              <h1 className="font-display text-sm sm:text-base lg:text-lg font-semibold text-slate-900 truncate">
                {pageTitle}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {primaryAction}
            <button
              type="button"
              onClick={() => setAccountSheetOpen(true)}
              aria-label={t('shell.accountSheetTitle')}
              className="lg:hidden min-w-[36px] min-h-[36px] rounded-full bg-slate-900 text-white text-xs font-semibold flex items-center justify-center shrink-0"
            >
              {getInitials(currentUser.displayName)}
            </button>
            <LanguageSwitcher compact />
          </div>
        </header>

        {/* Inline Feedback Notification Banner */}
        {noticeMessage && (
          <div
            role="status"
            className="mx-4 lg:mx-8 mt-4 px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
              <span className="truncate sm:whitespace-normal">{noticeMessage}</span>
            </div>
            <button
              type="button"
              onClick={clearNotice}
              aria-label={t('shell.closeNotice')}
              className="p-1 rounded-lg text-emerald-700 hover:bg-emerald-100 shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Viewport Content */}
        <main className="flex-1 w-full max-w-7xl mx-auto px-4 lg:px-8 py-5 lg:py-7 pb-24 lg:pb-10">
          {children}
        </main>
      </div>

      {/* Mobile Fixed Bottom Navigation Bar */}
      <nav
        aria-label={t('shell.mobileNav')}
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe"
      >
        <div
          className="grid h-[60px] items-center"
          style={{ gridTemplateColumns: `repeat(${navItems.length}, minmax(0, 1fr))` }}
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 px-0.5 transition-colors ${
                  active ? 'text-blue-800 font-semibold' : 'text-slate-500'
                }`}
              >
                <Icon className="w-4 h-4 sm:w-5 sm:h-5" />
                <span className="text-[10px] sm:text-[11px] leading-tight truncate max-w-full">
                  {item.shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Account Info & Sign Out Modal Sheet (no unauthenticated role bypass) */}
      {accountSheetOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setAccountSheetOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="account-dialog-title"
            className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 p-6 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1.5 bg-slate-200 rounded-full mx-auto sm:hidden" />
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="account-dialog-title" className="font-display text-lg font-bold text-slate-900">
                  {t('shell.accountSheetTitle')}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {currentUser.displayName} {currentUser.username ? `· @${currentUser.username}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAccountSheetOpen(false)}
                aria-label={t('shell.closeAccountSheet')}
                className="min-w-[40px] min-h-[40px] rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2.5 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-500">{t('shell.quickSwitchHeading')}</span>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-blue-100 text-blue-800 text-xs font-semibold">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  {t('shell.portalPrefix', { role: roleLabel })}
                </span>
              </div>
              {currentUser.username && (
                <div className="flex items-center gap-2 text-xs text-slate-700">
                  <UserIcon className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="font-mono">@{currentUser.username}</span>
                </div>
              )}
              {currentUser.phone && (
                <div className="flex items-center gap-2 text-xs text-slate-700">
                  <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>{currentUser.phone}</span>
                </div>
              )}
              {currentUser.email && (
                <div className="flex items-center gap-2 text-xs text-slate-700">
                  <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span className="truncate">{currentUser.email}</span>
                </div>
              )}
            </div>

            <div className="text-xs text-slate-600 flex items-center gap-2 py-2 border-y border-slate-100">
              <Cloud className="w-4 h-4 text-blue-700 shrink-0" />
              <span>
                {cloudSynced ? t('shell.syncStatusCloud') : t('shell.syncStatusDemo')}
              </span>
            </div>

            <button
              type="button"
              onClick={async () => {
                setAccountSheetOpen(false);
                await logout();
              }}
              className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-800 text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
            >
              <LogOut className="w-4 h-4" />
              {t('shell.logoutToLogin')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
