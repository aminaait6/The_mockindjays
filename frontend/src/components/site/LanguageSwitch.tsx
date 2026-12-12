/**
 * The FR / EN switch.
 *
 * Two segments rather than a dropdown: there are two languages, and a farmer
 * on a phone should reach the other one in one tap. The codes are not
 * translated, so the switch reads the same whichever language is on.
 */

import { useLanguage } from "@/lib/i18n";
import { LANGUAGES, site } from "@/lib/texts";
import { cn } from "@/lib/utils";

export function LanguageSwitch({
  className,
  tone = "light",
}: {
  className?: string | undefined;
  /** `dark` for the sidebar and the hero, where the background is coloured. */
  tone?: "light" | "dark" | undefined;
}) {
  const { language, setLanguage } = useLanguage();

  return (
    <div
      role="group"
      aria-label={site.nav.language}
      className={cn(
        "inline-flex shrink-0 items-center rounded-full border p-0.5 text-xs font-semibold",
        tone === "dark" ? "border-white/30" : "border-border",
        className,
      )}
    >
      {LANGUAGES.map((code) => {
        const active = code === language;
        return (
          <button
            key={code}
            type="button"
            lang={code}
            aria-pressed={active}
            onClick={() => setLanguage(code)}
            className={cn(
              "min-w-9 rounded-full px-2.5 py-1 uppercase transition-colors",
              active
                ? "bg-primary text-primary-foreground"
                : tone === "dark"
                  ? "text-white/70 hover:text-white"
                  : "text-muted-foreground hover:text-foreground",
            )}
          >
            {code}
          </button>
        );
      })}
    </div>
  );
}
