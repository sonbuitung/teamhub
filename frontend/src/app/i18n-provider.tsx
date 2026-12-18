// Bilingual VI/EN provider persisted to localStorage and synced with user profile.
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import type { LanguageCode } from "@/lib/api-types";
import { I18nContext, messages, type MessageKey } from "./i18n-context";

const LANG_KEY = "teamhub_lang";

function readInitialLang(): LanguageCode {
  try {
    const saved = window.localStorage.getItem(LANG_KEY);
    if (saved === "en" || saved === "vi") return saved;
  } catch {
    // Ignore storage access errors
  }
  return "vi";
}

export function I18nProvider({
  children,
  onLanguageChange,
}: {
  children: ReactNode;
  onLanguageChange?: (lang: LanguageCode) => void;
}) {
  const [lang, setLangState] = useState<LanguageCode>(readInitialLang);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = useCallback(
    (next: LanguageCode) => {
      setLangState(next);
      try {
        window.localStorage.setItem(LANG_KEY, next);
      } catch {
        // Ignore
      }
      onLanguageChange?.(next);
    },
    [onLanguageChange],
  );

  const t = useCallback(
    (key: MessageKey) => messages[lang][key] ?? messages.vi[key],
    [lang],
  );

  const value = useMemo(() => ({ lang, setLang, t }), [lang, setLang, t]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}
