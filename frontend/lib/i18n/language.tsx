"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import {
  type Translate,
  activeLanguage,
  activeLocale,
  setActiveLanguage,
  translate,
  translateRecord,
} from "./translate";
import {
  DEFAULT_LANGUAGE,
  LANGUAGE_COOKIE,
  type Language,
  directionOf,
  isLanguage,
} from "./languages";

type LanguageState = {
  language: Language;
  setLanguage: (language: Language) => void;
  t: Translate;
};

const LanguageContext = createContext<LanguageState>({
  language: DEFAULT_LANGUAGE,
  setLanguage: () => {},
  t: (text, values) => translate(DEFAULT_LANGUAGE, text, values),
});

export function LanguageProvider({
  initialLanguage,
  children,
}: {
  initialLanguage: Language;
  children: React.ReactNode;
}) {
  const [language, setLanguageState] = useState<Language>(initialLanguage);
  setActiveLanguage(language);

  const setLanguage = useCallback((next: Language) => {
    if (!isLanguage(next)) return;
    setLanguageState(next);
    try {
      document.cookie = `${LANGUAGE_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
    } catch {
      // Cookies can be blocked; the choice still applies for this visit.
    }
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.lang = language;
    root.dir = directionOf(language);
  }, [language]);

  const t = useCallback<Translate>(
    (text, values) => translate(language, text, values),
    [language],
  );

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}

/** Translate fixed backend sentences for display; other text passes through unchanged. */
export function useRecordText(): (text: string | null | undefined) => string {
  const { language } = useContext(LanguageContext);
  return useCallback((text) => translateRecord(language, text), [language]);
}

/** The translate function for the current language. */
export function useT(): Translate {
  return useContext(LanguageContext).t;
}

export function LanguageToggle({ className = "" }: { className?: string }) {
  const { language, setLanguage, t } = useLanguage();
  const next = language === "ar" ? "en" : "ar";
  return (
    <button
      type="button"
      className={`language-toggle ${className}`}
      onClick={() => setLanguage(next)}
      aria-label={t("Switch language to {language}", {
        language: next === "ar" ? "العربية" : "English",
      })}
      title={next === "ar" ? "العربية" : "English"}
    >
      <span lang={next} aria-hidden="true">
        {next === "ar" ? "العربية" : "English"}
      </span>
    </button>
  );
}

export { activeLanguage, activeLocale, translate, translateRecord };
export type { Translate };
