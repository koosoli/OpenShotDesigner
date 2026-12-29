import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import {
  defaultEditionFor,
  detectEdition,
  detectLanguage,
  persistEdition,
  persistLanguage,
  storedEdition,
  translate,
  type AppEdition,
  type AppLanguage,
  type I18nKey,
  type I18nParams,
} from './dictionary';

interface LanguageContextValue {
  lang: AppLanguage;
  setLang: (lang: AppLanguage) => void;
  /** 中国版 ('cn') / 原版 ('intl') layout mode; remembered, data-neutral. */
  edition: AppEdition;
  setEdition: (edition: AppEdition) => void;
  t: (key: I18nKey, params?: I18nParams) => string;
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: 'en',
  setLang: () => {},
  edition: 'intl',
  setEdition: () => {},
  t: (key, params) => translate('en', key, params),
});

/** BCP-47 tag for the document element, per interface language. */
const DOCUMENT_LANG: Record<AppLanguage, string> = { en: 'en', zh: 'zh-CN', de: 'de' };

export const LanguageProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  // The interface language is always switchable. It is deliberately decoupled
  // from LANGUAGE_SWITCHING_ENABLED (config/features.ts), which gates only
  // the paperwork/document language setting in the inspector.
  const [lang, setLangState] = useState<AppLanguage>(() => detectLanguage());
  const [edition, setEditionState] = useState<AppEdition>(() => detectEdition());
  const setLang = useCallback((next: AppLanguage) => {
    setLangState(next);
    persistLanguage(next);
    // Until the person picks an edition themselves, it follows the
    // language: Chinese interface -> 中国版， anything else -> 原版.
    if (!storedEdition()) setEditionState(defaultEditionFor(next));
  }, []);
  const setEdition = useCallback((next: AppEdition) => {
    setEditionState(next);
    persistEdition(next);
  }, []);
  useEffect(() => {
    document.documentElement.lang = DOCUMENT_LANG[lang];
  }, [lang]);
  const t = useCallback((key: I18nKey, params?: I18nParams) => translate(lang, key, params), [lang]);
  return <LanguageContext.Provider value={{ lang, setLang, edition, setEdition, t }}>{children}</LanguageContext.Provider>;
};

export const useLanguage = (): LanguageContextValue => useContext(LanguageContext);
