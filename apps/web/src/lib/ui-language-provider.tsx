"use client";

import { createContext, useCallback, useContext, useLayoutEffect, useMemo, useState, type ReactNode } from "react";
import { normalizeUiLanguage, translateUiText, type UiDictionary, type UiLanguage, type UiValues } from "@/lib/ui-language";

type UiLanguageContextValue = {
  language: UiLanguage;
  setLanguage: (language: unknown) => void;
};

const UiLanguageContext = createContext<UiLanguageContextValue>({
  language: "pt-BR",
  setLanguage: () => undefined,
});

export function UiLanguageProvider({ children, initialLanguage }: { children: ReactNode; initialLanguage: UiLanguage }) {
  const [language, setCurrentLanguage] = useState(initialLanguage);
  const setLanguage = useCallback((value: unknown) => setCurrentLanguage(normalizeUiLanguage(value)), []);
  const context = useMemo(() => ({ language, setLanguage }), [language, setLanguage]);

  useLayoutEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  return <UiLanguageContext.Provider value={context}>{children}</UiLanguageContext.Provider>;
}

export function useUiLanguage() {
  return useContext(UiLanguageContext);
}

export function useUiText(dictionary: UiDictionary) {
  const { language } = useUiLanguage();
  return useCallback((source: string, values?: UiValues) => translateUiText(language, source, dictionary, values), [dictionary, language]);
}
