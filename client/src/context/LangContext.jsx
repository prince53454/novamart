import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { translate } from '../lib/i18n';

const LangContext = createContext(null);
const KEY = 'novamart.lang.v1';

export function LangProvider({ children }) {
  const [lang, setLang] = useState(() => (localStorage.getItem(KEY) === 'hi' ? 'hi' : 'en'));

  useEffect(() => {
    localStorage.setItem(KEY, lang);
    document.documentElement.lang = lang;
  }, [lang]);

  const t = useCallback((key) => translate(lang, key), [lang]);
  const value = useMemo(() => ({ lang, setLang, t }), [lang, t]);

  return <LangContext.Provider value={value}>{children}</LangContext.Provider>;
}

export function useLang() {
  const ctx = useContext(LangContext);
  if (!ctx) throw new Error('useLang must be used inside LangProvider');
  return ctx;
}
