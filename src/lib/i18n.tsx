import { createContext, useContext, useEffect, type ReactNode } from "react";
import type { AppLanguage } from "../types";
import { PL_DICTIONARY } from "./i18n.pl";
import { JA_DICTIONARY, RU_DICTIONARY } from "./i18n.extra";

export const LANGUAGE_OPTIONS: { id: AppLanguage; label: string; native: string }[] = [
  { id: "fr", label: "Français", native: "FR" },
  { id: "en", label: "English", native: "EN" },
  { id: "es", label: "Español", native: "ES" },
  { id: "de", label: "Deutsch", native: "DE" },
  { id: "pl", label: "Polski", native: "PL" },
  { id: "ja", label: "日本語", native: "JA" },
  { id: "ru", label: "Русский", native: "RU" },
];

export const LOCALE_BY_LANG: Record<AppLanguage, string> = {
  fr: "fr-FR",
  en: "en-US",
  es: "es-ES",
  de: "de-DE",
  pl: "pl-PL",
  ja: "ja-JP",
  ru: "ru-RU",
};

export function detectSystemLanguage(): AppLanguage {
  if (typeof navigator === "undefined") return "en";
  const candidates: string[] = [
    ...(Array.isArray(navigator.languages) ? navigator.languages : []),
    navigator.language || "",
    typeof Intl !== "undefined"
      ? Intl.DateTimeFormat().resolvedOptions().locale || ""
      : "",
  ];
  for (const raw of candidates) {
    const code = raw.trim().toLowerCase().split(/[-_]/)[0];
    const supported = LANGUAGE_OPTIONS.find(({ id }) => id === code);
    if (supported) return supported.id;
  }
  return "en";
}

let activeLang: AppLanguage = detectSystemLanguage();

export function normalizeLang(raw?: string | null): AppLanguage {
  const clean = raw?.trim().toLowerCase().split(/[-_]/)[0];
  return LANGUAGE_OPTIONS.find(({ id }) => id === clean)?.id ?? detectSystemLanguage();
}

export function getActiveLanguage(): AppLanguage {
  return activeLang;
}

export function setActiveLanguage(lang: AppLanguage) {
  activeLang = normalizeLang(lang);
}

export function pickText(
  lang: AppLanguage,
  fr: string,
  en: string,
  es?: string,
  de?: string,
  pl?: string
): string {
  switch (lang) {
    case "ja":
      return JA_DICTIONARY[en] ?? en;
    case "ru":
      return RU_DICTIONARY[en] ?? en;
    case "pl":
      return pl ?? PL_DICTIONARY[en] ?? en;
    case "en":
      return en;
    case "es":
      return es ?? en;
    case "de":
      return de ?? en;
    default:
      return fr;
  }
}

export type PickFn = (
  fr: string,
  en: string,
  es?: string,
  de?: string,
  pl?: string
) => string;

interface I18nContextValue {
  lang: AppLanguage;
  locale: string;
  pick: PickFn;
}

const initialSystemLang = detectSystemLanguage();

const I18nContext = createContext<I18nContextValue>({
  lang: initialSystemLang,
  locale: LOCALE_BY_LANG[initialSystemLang],
  pick: (fr, en, es, de, pl) => pickText(initialSystemLang, fr, en, es, de, pl),
});

export function I18nProvider({
  language,
  children,
}: {
  language?: string | null;
  children: ReactNode;
}) {
  const lang = normalizeLang(language);
  setActiveLanguage(lang);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const value: I18nContextValue = {
    lang,
    locale: LOCALE_BY_LANG[lang],
    pick: (fr, en, es, de, pl) => pickText(lang, fr, en, es, de, pl),
  };

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}