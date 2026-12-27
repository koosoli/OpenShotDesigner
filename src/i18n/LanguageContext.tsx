import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import {
  detectLanguage,
  persistLanguage,
  translate,
  type AppLanguage,
  type I18nKey,
  type I18nParams,
} from './dictionary';

interface LanguageContextValue {
  lang: AppLanguage;
  setLang: (lang: AppLanguage) => void;
  t: (key: I18nKey, params?: I18nParams) => string;
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: 'en',
  setLang: () => {},
  t: (key, params) => translate('en', key, params),
});

/** BCP-47 tag for the document element, per interface language. */
const DOCUMENT_LANG: Record<AppLanguage, string> = { en: 'en', zh: 'zh-CN', de: 'de' };

export const LanguageProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  // The interface language is always switchable. It is deliberately decoupled
  // from LANGUAGE_SWITCHING_ENABLED (config/features.ts), which gates only
  // the paperwork/document language setting in the inspector.
  const [lang, setLangState] = useState<AppLanguage>(() => detectLanguage());
  const setLang = useCallback((next: AppLanguage) => {
    setLangState(next);
    persistLanguage(next);
  }, []);
  useEffect(() => {
    document.documentElement.lang = DOCUMENT_LANG[lang];
  }, [lang]);
  const t = useCallback((key: I18nKey, params?: I18nParams) => translate(lang, key, params), [lang]);
  return <LanguageContext.Provider value={{ lang, setLang, t }}>{children}</LanguageContext.Provider>;
};

export const useLanguage = (): LanguageContextValue => useContext(LanguageContext);
