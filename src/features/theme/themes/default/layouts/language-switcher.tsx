import { ChevronDown } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { m } from "@/paraglide/messages";
import { getLocale, setLocale } from "@/paraglide/runtime";

const options = [
  { code: "pt", label: "Português" },
  { code: "en", label: "English" },
  { code: "es", label: "Español" },
] as const;

export function LanguageSwitcher({ className = "" }: { className?: string }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const locale = getLocale();
  useEffect(() => {
    const outside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && open) { setOpen(false); button.current?.focus(); }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);
  return (
    <div className={`relative flex items-center justify-center ${className}`} ref={root}>
      <button ref={button} type="button" onClick={() => setOpen(v => !v)}
        aria-label={m.common_switch_language()} aria-expanded={open}
        className="flex h-full w-full items-center justify-center gap-1 text-xs font-medium tracking-wide text-muted-foreground hover:text-foreground">
        {locale.toUpperCase()} <ChevronDown size={12} aria-hidden="true" />
      </button>
      {open && <div className="absolute right-0 top-full z-50 mt-2 min-w-36 rounded-md border border-border bg-popover p-1 text-popover-foreground shadow-lg">
        {options.map(option => <button key={option.code} type="button" lang={option.code}
          aria-pressed={locale === option.code}
          onClick={() => { setOpen(false); setLocale(option.code); }}
          className={`block w-full rounded px-3 py-2 text-left text-sm hover:bg-accent ${locale === option.code ? "font-semibold bg-accent" : ""}`}>
          {option.label}
        </button>)}
      </div>}
    </div>
  );
}
