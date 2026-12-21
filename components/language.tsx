"use client";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { ChevronDown, Globe2 } from "lucide-react";
import { labels, preferredLanguage, type Language } from "@/i18n/messages";
import { getPreference, savePreference } from "./use-table";
import { useBrowserReady } from "./use-browser-ready";

const LanguageContext = createContext<{
  language: Language;
  choose: (value: Language) => void;
} | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  // Start with the same language as the server, then apply this player's
  // preference. Neither a room URL nor another player's settings override it.
  const ready = useBrowserReady();
  const [chosen, setLanguage] = useState<Language>(() =>
    typeof window === "undefined"
      ? "en"
      : preferredLanguage(
          getPreference("language"),
          navigator.languages?.length
            ? navigator.languages
            : [navigator.language],
        ),
  );
  const language = ready ? chosen : "en";
  useEffect(() => {
    document.documentElement.lang = language;
    const description = document.querySelector<HTMLMetaElement>(
      'meta[name="description"]',
    );
    if (description) description.content = labels[language].description;
  }, [language]);
  function choose(value: Language) {
    setLanguage(value);
    savePreference("language", value);
  }
  return (
    <LanguageContext.Provider value={{ language, choose }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const value = useContext(LanguageContext);
  if (!value) throw new Error("Missing LanguageProvider");
  return { ...value, t: labels[value.language] };
}

export function LanguageSelect() {
  const { language, choose, t } = useLanguage();
  return (
    <label className="language-choice">
      <Globe2 aria-hidden="true" />
      <select
        aria-label={t.language}
        value={language}
        onChange={(e) => choose(e.target.value === "pl" ? "pl" : "en")}
      >
        <option lang="en" value="en">
          English
        </option>
        <option lang="pl" value="pl">
          Polski
        </option>
      </select>
      <ChevronDown aria-hidden="true" />
    </label>
  );
}
