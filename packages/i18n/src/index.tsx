import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { IntlProvider, useTranslations, useFormatter, useLocale, type AbstractIntlMessages } from 'use-intl';
import vi from './messages/vi.json';
import en from './messages/en.json';

/**
 * i18n built on use-intl — the framework-agnostic core of next-intl (same API: useTranslations, ICU messages).
 * Messages live in messages/{vi,en}.json, namespaced per module.
 */
export const locales = ['vi', 'en'] as const;
export type Locale = (typeof locales)[number];
export const messages: Record<Locale, AbstractIntlMessages> = { vi, en };
export { useTranslations, useFormatter, useLocale };

let current: Locale = 'vi';
/** Locale for non-React helpers (date formatting). Kept in sync by I18nProvider. */
export const currentLocale = () => current;

function initialLocale(): Locale {
  try {
    const saved = localStorage.getItem('prq.locale');
    if (saved === 'vi' || saved === 'en') return saved;
  } catch { /* storage unavailable */ }
  return typeof navigator !== 'undefined' && !navigator.language.toLowerCase().startsWith('vi') ? 'en' : 'vi';
}

const Ctx = createContext<{ locale: Locale; setLocale: (l: Locale) => void }>({ locale: 'vi', setLocale: () => {} });
export const useLocaleSwitch = () => useContext(Ctx);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(initialLocale);
  current = locale;
  useEffect(() => { document.documentElement.lang = locale; }, [locale]);
  const value = useMemo(() => ({
    locale,
    setLocale: (l: Locale) => { current = l; setLocaleState(l); try { localStorage.setItem('prq.locale', l); } catch { /* ignore */ } },
  }), [locale]);
  return (
    <Ctx.Provider value={value}>
      <IntlProvider locale={locale} messages={messages[locale]} timeZone={Intl.DateTimeFormat().resolvedOptions().timeZone}
        onError={(e) => { if (import.meta.env.DEV) console.warn(e.message); }}
        getMessageFallback={({ namespace, key }) => `${namespace ? `${namespace}.` : ''}${key}`}>
        {children}
      </IntlProvider>
    </Ctx.Provider>
  );
}
