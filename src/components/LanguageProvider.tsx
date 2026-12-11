"use client";

import { createContext, useContext, useEffect, useState } from "react";
import type { ReactNode } from "react";
import { commonMessages, DEFAULT_LOCALE, isLocale, type Locale } from "@/lib/i18n";
import { toolMessages } from "@/lib/messages";

const STORAGE_KEY = "json-tools:locale";

const LanguageContext = createContext<{
  locale: Locale;
  setLocale: (locale: Locale) => void;
} | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [locale, updateLocale] = useState(DEFAULT_LOCALE);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (isLocale(saved)) updateLocale(saved);
    } catch {
      // Language selection works in memory if storage is unavailable.
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  function setLocale(nextLocale: Locale) {
    updateLocale(nextLocale);
    try {
      localStorage.setItem(STORAGE_KEY, nextLocale);
    } catch {
      // Language selection works in memory if storage is unavailable.
    }
  }

  return (
    <LanguageContext.Provider value={{ locale, setLocale }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const language = useContext(LanguageContext);
  if (!language) throw new Error("Missing LanguageProvider");

  return {
    ...language,
    common: commonMessages[language.locale],
    messages: toolMessages[language.locale],
  };
}
