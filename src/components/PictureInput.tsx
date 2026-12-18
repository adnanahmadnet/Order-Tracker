"use client";

import imageCompression from "browser-image-compression";
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Icon } from "./Icon";
import { btnSecondary } from "./ui";

/**
 * Pictures picked in the customer form but not saved yet, by field name. The form is shown again after a warning
 * ("You haven't given..."), and a file box cannot be refilled by the page, so the form keeps the pictures here.
 */
export const PictureStore = createContext<Map<string, File[]> | null>(null);

/**
 * A picture field on the customer form: choose several pictures (or take them), see them, remove the wrong ones.
 * They are shrunk on this computer or phone first and are saved together with the customer when Save is pressed.
 * With pasteInto (the names of the item's text boxes), a picture pasted into any of those boxes (Ctrl+V) is added here too,
 * and also waits for Save.
 */
const WAIT = "Wait a moment, the pictures are still being prepared. Then press the button again.";

export function PictureInput({
  name,
  pasteInto = [],
  form,
  inline,
  tall = false,
  pasteOnly = false,
  composer,
  savedThumbs,
  top = false,
  drop = false,
}: {
  name: string;
  pasteInto?: string[];
  form?: string;
  /** a text box to sit in the same row: the picture button then shrinks to a small + at the end of that box */
  inline?: ReactNode;
  /** the box beside the + is a tall one (long writing): the + sits at its bottom */
  tall?: boolean;
  /** no button: only a picture pasted into the named text box is kept (its small thumbnail shows under the box) */
  pasteOnly?: boolean;
  /** a writing box drawn as one frame with its pictures: the text on top, the pictures, then an "Add pictures" bar */
  composer?: ReactNode;
  /** with composer: the pictures saved earlier, shown in the same row as the new ones */
  savedThumbs?: ReactNode;
  /** the box beside the + can grow below its first line (the Design number box): the + stays beside that first line */
  top?: boolean;
  /** a big drop area that fills its column: an icon, a line of help and a Choose pictures button (the Product form) */
  drop?: boolean;
}) {
  const store = useContext(PictureStore);
  const box = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>(() => store?.get(name) ?? []);
  const latest = useRef<File[]>(files); // the newest list, for work that finishes after the render it started in
  useEffect(() => {
    latest.current = files;
  }, [files]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function fill(list: File[]) {
    const data = new DataTransfer();
    list.forEach((f) => data.items.add(f));
    if (box.current) box.current.files = data.files;
  }

  function keep(next: File[]) {
    fill(next);
    store?.set(name, next);
    setFiles(next);
  }

  // the form was shown again: put the pictures back into the file box so they are still sent
  useEffect(() => {
    fill(store?.get(name) ?? []);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function add(picked: File[]) {
    if (picked.length === 0) {
      keep(latest.current);
      return;
    }
    setBusy(true);
    setError("");
    try {
      const small: File[] = [];
      for (const file of picked) {
        // the office's pictures are kept sharp (2400 px, about 1 MB: IMAGE_SIZES.sharp in storage.ts) so the karigar sees the details
        const out = await imageCompression(file, { maxSizeMB: 1, maxWidthOrHeight: 2400, useWebWorker: true });
        small.push(new File([out], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type: out.type || "image/jpeg" }));
      }
      keep([...latest.current, ...small]);
    } catch {
      setError("Could not prepare one of the pictures. Please try again.");
      keep(latest.current);
    } finally {
      setBusy(false);
    }
  }

  // a picture still being prepared is not in the file box yet: hold the form back until it is, or it would be sent without it
  useEffect(() => {
    const form = box.current?.form;
    if (!busy || !form) return;
    const hold = (e: Event) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      setError(WAIT);
    };
    form.addEventListener("submit", hold, true);
    return () => {
      form.removeEventListener("submit", hold, true);
      setError((now) => (now === WAIT ? "" : now)); // ready now: the message has done its work
    };
  }, [busy]);

  function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    return add(Array.from(e.target.files ?? []).filter((f) => f.type.startsWith("image/")));
  }

  // a picture pasted into the text box: keep it here until Save (text pasted as usual still goes into the box)
  useEffect(() => {
    if (pasteInto.length === 0) return;
    const onPaste = (e: ClipboardEvent) => {
      const t = e.target;
      if (!(t instanceof HTMLTextAreaElement || t instanceof HTMLInputElement) || !pasteInto.includes(t.name)) return;
      const images = Array.from(e.clipboardData?.files ?? []).filter((f) => f.type.startsWith("image/"));
      if (images.length === 0) return;
      e.preventDefault();
      void add(images);
    };
    document.addEventListener("paste", onPaste);
    return () => document.removeEventListener("paste", onPaste);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pasteInto.join("|")]);

  const urls = useMemo(() => files.map((f) => URL.createObjectURL(f)), [files]);
  useEffect(() => () => urls.forEach((u) => URL.revokeObjectURL(u)), [urls]);

  /** the chosen pictures: small ones in the row beside a box (small = 40px), a bit bigger on their own */
  const thumbs = (small: boolean, bare = false) =>
    urls.length === 0 ? null : (
      <div className={bare ? "contents" : small ? "mt-2 flex flex-wrap items-center gap-2 border-t border-rule pt-2" : "flex flex-wrap gap-2"}>
        {urls.map((u, i) => (
          <div key={u} className="relative">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={u} alt={`Picture ${i + 1}`} className={`${small ? "h-11 w-11" : "h-16 w-16"} rounded-lg border border-rule object-cover shadow-sm`} />
            <button
              type="button"
              aria-label={`Remove picture ${i + 1}`}
              onClick={() => keep(files.filter((_, n) => n !== i))}
              className={`absolute -end-1.5 -top-1.5 grid place-items-center rounded-full border border-rule bg-white text-ink shadow-sm hover:bg-bad-soft hover:text-bad ${small ? "h-5 w-5" : "h-6 w-6"}`}
            >
              <Icon name="close" className="h-3 w-3" />
            </button>
          </div>
        ))}
      </div>
    );

  if (composer) {
    return (
      <div className="space-y-2">
        <input ref={box} type="file" name={name} form={form} accept="image/*" multiple onChange={onPick} className="hidden" />
        <div className="overflow-hidden rounded-2xl border border-rule-2 bg-white focus-within:border-accent focus-within:ring-2 focus-within:ring-accent">
          {composer}
          {(savedThumbs || urls.length > 0) && (
            <div className="flex flex-wrap gap-3 px-4 pb-3 pt-2">
              {savedThumbs}
              {thumbs(false, true)}
            </div>
          )}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-rule bg-paper px-3 py-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => box.current?.click()}
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-accent-soft px-4 text-base font-medium text-accent-deep hover:brightness-95 disabled:opacity-60"
            >
              <Icon name={busy ? "clock" : "picture"} className="h-5 w-5" />
              {busy ? "Preparing..." : "Add pictures"}
            </button>
            <span className="text-sm text-muted" role="status">
              {files.length > 0 ? `${files.length} new, kept when you save.` : "or paste one with Ctrl+V"}
            </span>
          </div>
        </div>
        {error && <p className="text-base font-medium text-thread">{error}</p>}
      </div>
    );
  }

  if (pasteOnly) {
    return (
      <div className={files.length > 0 || error ? "mt-1 space-y-1" : "hidden"}>
        <input ref={box} type="file" name={name} form={form} accept="image/*" multiple onChange={onPick} className="hidden" />
        {files.length > 0 && thumbs(true)}
        {error && <p className="text-sm font-medium text-thread">{error}</p>}
      </div>
    );
  }

  return (
    <div className={drop ? "flex h-full flex-col gap-2" : "space-y-2"}>
      <input ref={box} type="file" name={name} form={form} accept="image/*" multiple onChange={onPick} className="hidden" />
      {inline ? (
        <>
        <div className={`flex gap-2 ${tall ? "items-end" : top ? "items-start" : "items-center"}`}>
          <div className="min-w-0 flex-1">{inline}</div>
          <button
            type="button"
            disabled={busy}
            onClick={() => box.current?.click()}
            title="Add pictures, or paste one with Ctrl+V"
            aria-label={busy ? "Preparing pictures" : "Add pictures"}
            className={`${btnSecondary} !w-12 shrink-0 !px-0`}
          >
            <Icon name={busy ? "clock" : "plus"} className="h-5 w-5" />
          </button>
        </div>
        {/* the chosen pictures sit under the box they belong to */}
        {thumbs(true)}
        </>
      ) : (
        <>
        {!drop && thumbs(false)}
        <div className={drop ? "relative grid min-h-44 flex-1 place-items-center rounded-2xl border-2 border-dashed border-rule-2 bg-paper transition-colors focus-within:border-accent focus-within:bg-accent-soft/40 hover:border-accent" : "contents"}>
        {/* a spot to paste into: click it, then Ctrl+V (a picture copied from WhatsApp or the screen); files can be dropped on it too */}
        {/* an editable spot, so a phone shows its own "Paste" bubble on a long press (a plain box does not) */}
        <div
          contentEditable
          suppressContentEditableWarning
          inputMode="none"
          spellCheck={false}
          role="textbox"
          aria-label="Paste or drop a picture here"
          data-ph={drop ? undefined : busy ? "Preparing..." : "Press and hold here, then tap Paste"}
          onPaste={(e) => {
            e.preventDefault(); // nothing is ever typed into this spot
            const images = Array.from(e.clipboardData?.files ?? []).filter((f) => f.type.startsWith("image/"));
            if (images.length > 0) void add(images);
            else setError("That was not a picture. Copy the picture itself, then paste.");
          }}
          onBeforeInput={(e) => e.preventDefault()}
          onKeyDown={(e) => {
            if (!(e.ctrlKey || e.metaKey) && e.key.length === 1) e.preventDefault();
          }}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            void add(Array.from(e.dataTransfer.files).filter((f) => f.type.startsWith("image/")));
          }}
          className={drop ? "absolute inset-0 cursor-pointer rounded-2xl caret-transparent outline-none" : "min-h-14 w-full cursor-text rounded-2xl border-2 border-dashed border-rule-2 bg-paper px-4 py-3 text-base text-ink outline-none before:text-muted before:content-[attr(data-ph)] focus:border-accent focus:bg-accent-soft/40"}
        />
        {drop ? (
          <div className="pointer-events-none relative flex flex-col items-center gap-2 px-4 py-5 text-center">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-accent-soft text-accent-deep">
              <Icon name={busy ? "clock" : "picture"} className="h-6 w-6" />
            </span>
            <p className="text-lg font-medium">{busy ? "Preparing..." : "Paste or drop pictures here"}</p>
            <p className="text-sm text-muted">Click here and press Ctrl+V. On a phone, press and hold, then Paste.</p>
            <button type="button" disabled={busy} onClick={() => box.current?.click()} className={`${btnSecondary} pointer-events-auto mt-1`}>
              <Icon name="plus" className="h-4 w-4" /> Choose pictures
            </button>
          </div>
        ) : (
        <button type="button" disabled={busy} onClick={() => box.current?.click()} title="Choose pictures from this device" className="text-base font-medium text-accent-deep underline">
          Or choose files
        </button>
        )}
        </div>
        {drop && thumbs(false)}
        </>
      )}
      {!inline && files.length > 0 && <p className="text-sm text-muted">{files.length} ready. They are saved when you press Save.</p>}
      {error && <p className="text-base font-medium text-thread">{error}</p>}
    </div>
  );
}
