import { Globe } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

interface LanguageSwitcherProps {
  compact?: boolean;
}

export function LanguageSwitcher({ compact = false }: LanguageSwitcherProps) {
  const { lang, setLang, t } = useLanguage();

  return (
    <div
      role="group"
      aria-label={t('lang.switchAria')}
      data-testid="language-switcher"
      className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-100/90 p-0.5 shrink-0"
    >
      <Globe
        className={`text-slate-500 shrink-0 ${
          compact ? 'hidden sm:block w-3.5 h-3.5 ml-1.5 mr-1' : 'w-3.5 h-3.5 ml-1.5 mr-1'
        }`}
        aria-hidden="true"
      />
      <button
        type="button"
        onClick={() => setLang('vi')}
        aria-label={t('lang.vi')}
        aria-pressed={lang === 'vi'}
        className={`min-h-[32px] px-2 sm:px-2.5 py-1 rounded-md text-xs font-semibold tracking-wide transition-colors whitespace-nowrap ${
          lang === 'vi'
            ? 'bg-blue-800 text-white shadow-xs'
            : 'text-slate-600 hover:text-slate-900'
        }`}
      >
        VI
      </button>
      <button
        type="button"
        onClick={() => setLang('en')}
        aria-label={t('lang.en')}
        aria-pressed={lang === 'en'}
        className={`min-h-[32px] px-2 sm:px-2.5 py-1 rounded-md text-xs font-semibold tracking-wide transition-colors whitespace-nowrap ${
          lang === 'en'
            ? 'bg-blue-800 text-white shadow-xs'
            : 'text-slate-600 hover:text-slate-900'
        }`}
      >
        EN
      </button>
    </div>
  );
}
