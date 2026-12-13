import { useTranslation } from "react-i18next";
import { SUPPORTED_LANGUAGES, type SupportedLanguage } from "../utils/languages";

export function useLanguage() {
  const { i18n } = useTranslation(undefined, { useSuspense: false });
  const rawLanguage = i18n.resolvedLanguage ?? i18n.language ?? "en";
  const language: SupportedLanguage = rawLanguage.toLowerCase().startsWith("es") ? "es" : "en";

  const setLanguage = (code: SupportedLanguage) => {
    void i18n.changeLanguage(code);
  };

  return { language, languages: SUPPORTED_LANGUAGES, setLanguage };
}
