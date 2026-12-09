"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { Lang } from "@/lib/i18n";
import { LANGS } from "@/lib/langs";
import { Icon } from "./Icon";

/**
 * The master's language: kept on the phone (localStorage "master-lang"), read by the globe button here and by
 * LanguageLayer, which does the translating.
 */
const KEY = "master-lang";
const LANG_EVENT = "master-lang-change";

function subscribeLang(cb: () => void) {
  window.addEventListener(LANG_EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(LANG_EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

function readLang(): Lang {
  try {
    const v = localStorage.getItem(KEY);
    return v === "ur" || v === "bn" || v === "hi" ? v : "en";
  } catch {
    return "en";
  }
}

export function useLang(): Lang {
  return useSyncExternalStore(subscribeLang, readLang, () => "en" as Lang);
}

function chooseLang(l: Lang) {
  try {
    localStorage.setItem(KEY, l);
  } catch {
    /* private window: not saved */
  }
  window.dispatchEvent(new Event(LANG_EVENT));
}

// how many globe buttons are on the page: LanguageLayer shows its own at the top only on a page that has none
let mounted = 0;
const watchers = new Set<() => void>();
const tell = () => watchers.forEach((w) => w());
function subscribeMounted(cb: () => void) {
  watchers.add(cb);
  return () => {
    watchers.delete(cb);
  };
}

// Has the page finished loading in the browser (hydrated)? The translation must not touch the text before that, or React
// finds text it did not write and draws the page again ("Hydration failed"). The page's own globe button says so when it
// mounts; a page without one is taken as ready after a short wait (markPageReady from LanguageLayer). It never goes back.
let pageReady = false;
export function markPageReady() {
  if (pageReady) return;
  pageReady = true;
  tell();
}

/** True once the page is ready to be translated. On the server and while loading: not yet. */
export function usePageReady(): boolean {
  return useSyncExternalStore(subscribeMounted, () => pageReady, () => false);
}

/** True when the page itself has a globe button (in its title row). On the server: yes, so nothing jumps while loading. */
export function usePageHasLanguageButton(): boolean {
  return useSyncExternalStore(subscribeMounted, () => mounted > 0, () => true);
}

/**
 * The round globe button that sits at the end of a master page's title row. It opens a list of the languages, each in
 * its own script; picking one changes the language of the master's screens. `fallback` is the one LanguageLayer draws.
 */
export function LanguageButton({ fallback = false }: { fallback?: boolean }) {
  const lang = useLang();
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (fallback) return;
    mounted++;
    markPageReady(); // this button is inside the page: the page has loaded
    tell();
    return () => {
      mounted--;
      tell();
    };
  }, [fallback]);

  // the list closes on a tap anywhere else and on Escape
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!menu.current?.contains(e.target as Node)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", key);
    };
  }, [open]);

  return (
    <div ref={menu} translate="no" className="relative ms-auto shrink-0 print:hidden">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label="Language"
        aria-haspopup="menu"
        aria-expanded={open}
        className="grid h-12 w-12 place-items-center rounded-full border border-rule-2 bg-paper-2 shadow-sm hover:bg-paper-3 active:bg-paper-3"
      >
        <Icon name="globe" className="h-7 w-7" />
      </button>
      {open && (
        <div role="menu" aria-label="Language" className="absolute end-0 top-full z-30 mt-2 w-48 overflow-hidden rounded-2xl border border-rule-2 bg-white py-1 shadow-lg">
          {LANGS.map((l) => (
            <button
              key={l.code}
              type="button"
              role="menuitemradio"
              aria-checked={lang === l.code}
              onClick={() => {
                setOpen(false);
                chooseLang(l.code);
              }}
              lang={l.code}
              dir={l.dir}
              className={`${l.font} flex min-h-12 w-full items-center justify-between gap-3 px-4 text-start text-lg font-normal normal-case tracking-normal hover:bg-paper-3 active:bg-paper-3 ${lang === l.code ? "bg-accent-soft font-medium text-accent-deep" : "text-ink"}`}
            >
              <span>{l.label}</span>
              {lang === l.code && <Icon name="check" className="h-6 w-6 text-accent-deep" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
