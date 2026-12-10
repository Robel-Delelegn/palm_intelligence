import { arabic } from "./arabic";
import { arabicRecords } from "./arabic-records";
import { DEFAULT_LANGUAGE, type Language } from "./languages";

export type Values = Record<string, string | number>;
export type Translate = (text: string, values?: Values) => string;

const missing = new Set<string>();

/** Translate English UI text. Unknown text falls back to English, so a missing
 * entry shows the original wording instead of breaking the interface.
 * `{name}` placeholders are filled from `values` after translation. */
export function translate(language: Language, text: string, values?: Values) {
  let result = text;
  if (language === "ar") {
    const found = arabic[text];
    if (found) result = found;
    else if (process.env.NODE_ENV !== "production" && !missing.has(text)) {
      missing.add(text);
      console.debug(`[i18n] Missing Arabic text: ${JSON.stringify(text)}`);
    }
  }
  if (!values) return result;
  return result.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in values ? String(values[key]) : match,
  );
}

let currentLanguage: Language = DEFAULT_LANGUAGE;

/** Language for code outside React components, such as date helpers. */
export function activeLanguage(): Language {
  return currentLanguage;
}

/** Locale for dates and numbers. English keeps the browser's own format;
 * Arabic uses Arabic month names with Western digits, as is common in the UAE. */
export function activeLocale(): string | undefined {
  return currentLanguage === "ar" ? "ar-AE-u-nu-latn" : undefined;
}

/** Called by the language provider when the language changes. */
export function setActiveLanguage(language: Language) {
  currentLanguage = language;
}

type RecordPattern = { regex: RegExp; names: string[]; arabic: string };
let recordPatterns: RecordPattern[] | null = null;

function patterns(): RecordPattern[] {
  if (recordPatterns) return recordPatterns;
  recordPatterns = Object.entries(arabicRecords)
    .filter(([english]) => /\{\w+\}/.test(english))
    .map(([english, arabicText]) => {
      const names: string[] = [];
      const source = english
        .split(/(\{\w+\})/)
        .map((part) => {
          const name = part.match(/^\{(\w+)\}$/)?.[1];
          if (name) {
            names.push(name);
            return "(.+?)";
          }
          return part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        })
        .join("");
      return { regex: new RegExp(`^${source}$`), names, arabic: arabicText };
    })
    // Longer, more specific sentences first.
    .sort((a, b) => b.regex.source.length - a.regex.source.length);
  return recordPatterns;
}

/** Translate a sentence stored by the backend in English (screening results,
 * notifications, case history). Only whole known sentences or known sentence
 * patterns are translated; any other text, such as AI or farmer writing, is
 * returned unchanged. */
export function translateRecord(
  language: Language,
  text: string | null | undefined,
): string {
  if (!text) return text ?? "";
  if (language !== "ar") return text;
  const trimmed = text.trim();
  const exact = arabicRecords[trimmed] ?? arabic[trimmed];
  if (exact) return exact;
  for (const { regex, names, arabic: template } of patterns()) {
    const match = trimmed.match(regex);
    if (!match) continue;
    return names.reduce((result, name, i) => {
      const value = match[i + 1];
      const translated = arabicRecords[value] ?? arabic[value] ?? value;
      return result.replace(`{${name}}`, translated);
    }, template);
  }
  return text;
}
