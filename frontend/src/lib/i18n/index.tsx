/**
 * Picking the interface language, and remembering it.
 *
 * French is the default and the reference: a visitor who has never chosen gets
 * French, whatever their browser says, because that is the language of the
 * farms this is built for. A choice is remembered in localStorage, which is
 * absent on the server and can throw in a private window, so every access goes
 * through a try/catch.
 *
 * `setLanguage` swaps the copy bindings in src/lib/texts.ts and then sets state,
 * which re-renders the tree: that ordering is what keeps a render from mixing
 * the two languages.
 */

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";

import { activeLanguage, applyLanguage, isLanguage, type Language } from "../texts";

const STORAGE_KEY = "w2w.lang";

/** The remembered choice, or null when there is none to read. */
function storedLanguage(): Language | null {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    return isLanguage(value) ? value : null;
  } catch {
    return null;
  }
}

function remember(language: Language): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, language);
  } catch {
    // A private window can refuse to store. The choice still applies to this
    // visit; it is only forgotten on the next one.
  }
}

type LanguageContextValue = {
  language: Language;
  setLanguage: (language: Language) => void;
};

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setState] = useState<Language>(activeLanguage());

  // The server renders French; the browser then applies the remembered choice.
  // Done in an effect rather than in `useState`, because reading localStorage
  // during the first render would not match what the server sent.
  useEffect(() => {
    const stored = storedLanguage();
    if (stored && stored !== activeLanguage()) {
      applyLanguage(stored);
      setState(stored);
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const setLanguage = useCallback((next: Language) => {
    applyLanguage(next);
    remember(next);
    setState(next);
  }, []);

  const value = useMemo(() => ({ language, setLanguage }), [language, setLanguage]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

/**
 * The current language and how to change it.
 *
 * A component that only reads copy does not need this: it imports the strings
 * from src/lib/texts.ts and is re-rendered when the language changes.
 */
export function useLanguage(): LanguageContextValue {
  const context = useContext(LanguageContext);
  if (!context) throw new Error("useLanguage must be used inside LanguageProvider");
  return context;
}
