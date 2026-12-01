"use client";

import { useState } from "react";
import { removeNotePictureAction } from "@/app/admin/actions";
import { Icon } from "./Icon";
import { PictureInput } from "./PictureInput";
import { TitleIcon, card } from "./ui";

/**
 * A customer's "Extra notes": one card with the writing box and, in the same frame, its pictures (the saved ones: tap to
 * open, cross to take one off; and new ones). There is no switch to turn on: it is always there. `form` ties the boxes to
 * the order form when this sits outside it.
 * It is deliberately not wrapped in a <label>: a tap on the blank space would then press the first button inside.
 */
export function NotePictures({ orderId, saved = [], form, defaultValue }: { orderId?: number; saved?: { id: number }[]; form?: string; defaultValue?: string }) {
  const [gone, setGone] = useState<number[]>([]);
  const shown = saved.filter((p) => !gone.includes(p.id));
  return (
    <section className={`${card} space-y-3`}>
      <div className="flex items-center gap-3">
        <TitleIcon name="note" />
        <div className="min-w-0">
          <h2 className="text-lg font-medium">Extra notes for this customer</h2>
          <p className="text-sm text-muted">The master sees these once the order is sent. The words are printed, the pictures are not.</p>
        </div>
      </div>
      <PictureInput
        name="pic:notes"
        pasteInto={["details"]}
        form={form}
        composer={
          <textarea
            name="details"
            form={form}
            rows={3}
            defaultValue={defaultValue}
            placeholder="Write anything the master should know..."
            aria-label="Extra notes for this customer"
            className="block min-h-24 w-full resize-y bg-transparent px-4 py-3 text-base leading-snug text-ink [field-sizing:content] placeholder:text-muted focus-visible:!outline-none"
          />
        }
        savedThumbs={
          shown.length > 0 &&
          shown.map((p) => (
            <div key={p.id} className="relative h-16 w-16">
              <a href={`/api/admin/photos/${p.id}`} target="_blank" rel="noreferrer" className="block h-full w-full overflow-hidden rounded-lg border border-rule bg-paper-3" aria-label="Open this picture">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/api/admin/photos/${p.id}?thumb=1`} alt="Picture under the notes" className="h-full w-full object-cover" />
              </a>
              {orderId && (
                <button
                  type="button"
                  aria-label="Remove this picture"
                  onClick={async () => {
                    if (!window.confirm("Remove this picture?")) return;
                    setGone((g) => [...g, p.id]);
                    await removeNotePictureAction(orderId, p.id);
                  }}
                  className="absolute -end-1.5 -top-1.5 grid h-6 w-6 place-items-center rounded-full border border-rule bg-white text-ink shadow-sm hover:bg-bad-soft hover:text-bad"
                >
                  <Icon name="close" className="h-3 w-3" />
                </button>
              )}
            </div>
          ))
        }
      />
    </section>
  );
}
