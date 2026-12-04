"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { input } from "./ui";

/**
 * A search box for a list: it writes what is typed into the address as `?q=` a moment after typing stops (or at once on
 * Enter), keeping the page's other choices (tab, filter, sort) in the address. The page does the searching.
 */
export function SearchBox({ q, placeholder, large = false }: { q?: string; placeholder: string; large?: boolean }) {
  const router = useRouter();
  const box = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function apply(value: string) {
    if (timer.current) clearTimeout(timer.current);
    const params = new URLSearchParams(window.location.search);
    if (value.trim()) params.set("q", value.trim());
    else params.delete("q");
    router.replace(`${window.location.pathname}${params.size ? `?${params}` : ""}`, { scroll: false });
  }

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  return (
    <form
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        apply(box.current?.value ?? "");
      }}
      className="flex w-full gap-2"
    >
      <input
        ref={box}
        type="search"
        name="q"
        defaultValue={q ?? ""}
        placeholder={placeholder}
        aria-label={placeholder}
        enterKeyHint="search"
        onChange={(e) => {
          const value = e.currentTarget.value;
          if (timer.current) clearTimeout(timer.current);
          timer.current = setTimeout(() => apply(value), 400);
        }}
        className={`${input} min-w-0 flex-1 ${large ? "!min-h-12 text-lg" : ""}`}
      />
      {q && (
        <button
          type="button"
          onClick={() => {
            if (box.current) box.current.value = "";
            apply("");
          }}
          className={`btn btn-quiet h-auto px-4 py-2 text-base ${large ? "min-h-12" : "min-h-11"}`}
        >
          Clear
        </button>
      )}
    </form>
  );
}
