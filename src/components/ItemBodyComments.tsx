"use client";

import { useEffect, useRef, useState } from "react";
import { BODY_COMMENTS_MAX, GENERAL, commentNote, commentsForItem, formTags, type BodyComment } from "@/lib/body-measure";
import { guessKind } from "@/lib/boutique-catalog";
import { Icon } from "./Icon";

const kindOf = (n: string) => guessKind(n)?.key ?? null;

/**
 * The body measurement comments named after an item. They are read from the form as it is right now, so they follow
 * an item that was just added and a comment that is being typed.
 *
 * With a Notes box on the item (notesName), the words go into that box by themselves while the box is empty or still
 * holds what was put there (with a "Tags: ..." line under them); once the office types in the box it is theirs, and a comment that is not in it is offered
 * in a strip with a "Put in Notes" button. An item with no Notes box shows the strip only.
 */
export function ItemBodyComments({ label, typeName, kind, saved = [], notesName }: { label: string; typeName: string; kind: string | null; saved?: BodyComment[]; notesName?: string }) {
  const [list, setList] = useState<BodyComment[]>(notesName ? [] : saved); // the comments still to show in the strip
  const spot = useRef<HTMLSpanElement>(null);
  const put = useRef<string | null>(null); // what this put in the Notes box last
  const theirs = useRef(false); // the office typed in the Notes box: leave it alone

  const box = () => {
    const el = notesName ? spot.current?.closest("form")?.elements.namedItem(notesName) : null;
    return el instanceof HTMLTextAreaElement || el instanceof HTMLInputElement ? el : null;
  };

  useEffect(() => {
    const form = spot.current?.closest("form");
    if (!form || !form.elements.namedItem("b:on")) return; // no body measurements in this form
    const read = (e?: Event) => {
      const data = new FormData(form);
      const comments: BodyComment[] = [];
      for (let i = 0; i < BODY_COMMENTS_MAX; i++) {
        const text = String(data.get(`b:c:${i}:text`) ?? "").trim();
        const tags = formTags((n) => String(data.get(n) ?? ""), i);
        if (text || tags.length) comments.push({ name: String(data.get(`b:c:${i}:name`) ?? "").trim() || GENERAL, text, ...(tags.length ? { tags } : {}) });
      }
      let next = commentsForItem({ rows: [], comments }, { label, typeName, kind }, kindOf);
      const el = box();
      if (el) {
        if (e && e.target === el) theirs.current = true;
        const want = next.map(commentNote).join("\n");
        if (!theirs.current && (el.value.trim() === "" || el.value === put.current) && el.value !== want) {
          el.value = want;
          put.current = want;
        }
        next = next.filter((c) => !el.value.includes(commentNote(c)));
      }
      setList((old) => (JSON.stringify(old) === JSON.stringify(next) ? old : next));
    };
    const later = () => setTimeout(read, 0); // a removed comment is gone from the form only after the click
    read();
    form.addEventListener("input", read);
    form.addEventListener("click", later);
    return () => {
      form.removeEventListener("input", read);
      form.removeEventListener("click", later);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [label, typeName, kind, notesName]);

  function add(c: BodyComment) {
    const el = box();
    if (!el) return;
    el.value = el.value.trim() ? `${el.value.replace(/\s+$/, "")}\n${commentNote(c)}` : commentNote(c);
    theirs.current = true;
    setList((old) => old.filter((x) => x !== c));
    el.focus();
  }

  return (
    <>
      <span ref={spot} hidden />
      {list.map((c, i) => (
        <div key={`${c.name}:${i}`} className="flex flex-wrap items-start gap-3 rounded-2xl border border-accent/25 bg-accent-soft/50 px-4 py-3">
          <Icon name="note" className="mt-0.5 h-5 w-5 shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-accent-deep">
              Comment for {c.name} <span className="font-normal text-muted">from Body measurements</span>
            </p>
            <p className="whitespace-pre-wrap break-words text-base">{commentNote(c)}</p>
          </div>
          {notesName && (
            <button type="button" onClick={() => add(c)} className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border border-accent/40 bg-paper-2 px-3 text-sm font-semibold text-accent-deep hover:bg-accent-soft">
              <Icon name="plus" className="h-4 w-4 text-current" /> Put in Notes
            </button>
          )}
        </div>
      ))}
    </>
  );
}
