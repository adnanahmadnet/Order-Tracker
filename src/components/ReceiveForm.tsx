"use client";

import { useState } from "react";
import { receiveAction } from "@/app/r/actions";
import type { ReceivingItem } from "@/lib/receiving";
import { Icon } from "./Icon";
import { btn, btnDanger, btnPrimary, btnSecondary } from "./ui";

/**
 * One sent item on the receiving employee's screen: each box the office chose to check, shown as "Lower chest = 32".
 * If it is right he leaves it (good to go). If something is wrong he presses Raise issue and writes what is wrong;
 * nothing is kept until he presses Received or Save.
 */
export function ReceiveForm({ token, tab, q, item }: { token: string; tab: string; q: string; item: ReceivingItem }) {
  // "Raise issue": what he writes is wrong with a box; `raising` = the boxes whose note box is open
  const [notes, setNotes] = useState<Record<string, string>>(() => Object.fromEntries(item.checks.map((c) => [c.key, c.note])));
  const [raising, setRaising] = useState<string[]>(() => item.checks.filter((c) => c.note).map((c) => c.key));
  const bad = item.checks.filter((c) => raising.includes(c.key) && (notes[c.key] ?? "").trim() !== "").length;
  const toggle = (key: string) => {
    if (raising.includes(key)) {
      setRaising((r) => r.filter((k) => k !== key));
      setNotes((x) => ({ ...x, [key]: "" })); // cancelled: nothing is raised
    } else setRaising((r) => [...r, key]);
  };
  const missing = item.state === "missing";
  const waiting = item.state === "waiting" || missing; // a missing item can still turn up and be received
  const [asking, setAsking] = useState(false); // the "Not in the box?" question is open

  return (
    <form action={receiveAction} className="space-y-3">
      <input type="hidden" name="token" value={token} />
      <input type="hidden" name="itemId" value={item.id} />
      <input type="hidden" name="tab" value={tab} />
      <input type="hidden" name="q" value={q} />

      {missing && (
        <div className="flex items-start gap-3 rounded-2xl border border-bad/40 bg-bad-soft px-4 py-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-bad text-white">
            <Icon name="alert" className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-base font-semibold text-bad">You reported this item was not in the box.</p>
            {item.missing?.note && <p className="mt-0.5 whitespace-pre-wrap text-base">&ldquo;<bdi>{item.missing.note}</bdi>&rdquo;</p>}
            <p className="mt-1 text-sm text-muted">{item.missing?.resolved ? "The office has seen it." : "The office will see it."} Found it after all? Check it and press Received.</p>
          </div>
        </div>
      )}

      {item.checks.length === 0 ? (
        <p className="rounded-xl bg-paper-3/60 px-3 py-2 text-base text-muted">Nothing to measure on this item. Check it is the right piece, then press Received.</p>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2 text-sm font-medium">
            <span className="rounded-full bg-paper-3 px-3 py-1">Check each one. If it is right, leave it.</span>
            {bad > 0 ? (
              <span className="rounded-full bg-bad px-3 py-1 text-white">{bad} with a problem</span>
            ) : (
              <span className="rounded-full bg-ok px-3 py-1 text-white">All good</span>
            )}
          </div>
          {/* two boxes to a row from tablet width, one under the other on a phone */}
          {/* items-start: each card keeps its own height, so an open issue box does not stretch its neighbour */}
          <ul className="grid grid-cols-1 items-start gap-3 sm:grid-cols-2">
            {item.checks.map((c) => {
              const open = raising.includes(c.key);
              const note = notes[c.key] ?? "";
              const issue = open && note.trim() !== "";
              // "12 inch": the number big, the unit small beside it
              const unit = c.raw && c.ordered.startsWith(c.raw) ? c.ordered.slice(c.raw.length).trim() : "";
              const value = unit ? c.raw : c.ordered;
              const short = value.length <= 14 && !value.includes("\n");
              return (
                <li
                  key={c.key}
                  className={`relative overflow-hidden rounded-2xl border bg-white transition-colors ${open ? "border-bad/50 ring-2 ring-bad/15" : "border-rule"}`}
                >
                  <span aria-hidden className={`absolute inset-y-0 start-0 w-1.5 ${open ? "bg-bad" : "bg-ok/70"}`} />
                  <div className="p-4 ps-5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="min-w-0 truncate text-xs font-semibold uppercase tracking-wider text-muted"><bdi>{c.label}</bdi></p>
                      <span
                        className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${open ? "bg-bad text-white" : "bg-ok-soft text-ok"}`}
                      >
                        <Icon name={open ? "alert" : "check"} className="h-3.5 w-3.5" />
                        {open ? "Issue" : "Good to go"}
                      </span>
                    </div>
                    <div className="mt-2 flex items-end justify-between gap-3">
                      <p className={`min-w-0 text-ink ${short ? "text-3xl font-bold leading-none tabular-nums" : "whitespace-pre-line text-base font-semibold"}`}>
                        <bdi>{value}</bdi>
                        {unit && <span className="ms-1.5 text-sm font-medium text-muted">{unit}</span>}
                      </p>
                      <button
                        type="button"
                        onClick={() => toggle(c.key)}
                        aria-expanded={open}
                        className={`inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-sm font-medium transition-colors ${open ? "bg-paper-3 text-ink hover:bg-rule" : "border border-bad/30 text-bad hover:bg-bad-soft"}`}
                      >
                        <Icon name={open ? "close" : "alert"} className="h-4 w-4" />
                        {open ? "Cancel" : "Raise issue"}
                      </button>
                    </div>
                    {open ? (
                      <div className="mt-3">
                        <textarea
                          name={`n:${c.key}`}
                          value={note}
                          onChange={(e) => setNotes((x) => ({ ...x, [c.key]: e.target.value }))}
                          rows={2}
                          autoFocus={!c.note}
                          placeholder="What is wrong? e.g. it is 33, not 32"
                          aria-label={`What is wrong with ${c.label}`}
                          className="textarea w-full border-bad/30 bg-bad-soft/40 text-base focus:border-bad"
                        />
                        <p className="mt-1 text-sm text-bad">{issue ? "The office will see this." : "Write what is wrong, then save."}</p>
                      </div>
                    ) : (
                      <input type="hidden" name={`n:${c.key}`} value="" />
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}

      <div className="flex flex-col gap-2 sm:flex-row">
        {waiting ? (
          <button name="intent" value="receive" className={`${btnPrimary} min-h-12 flex-1 text-lg`}>
            <Icon name="check" className="h-5 w-5" /> Received
          </button>
        ) : (
          <button name="intent" value="save" className={`${btnPrimary} min-h-12 flex-1`}>Save</button>
        )}
        {/* only once he wrote an issue: send it to the office without accepting the item */}
        {waiting && bad > 0 && (
          <button name="intent" value="report" className={`${btnSecondary} min-h-12`}>
            Report issues, don&apos;t receive
          </button>
        )}
        {waiting && !missing && !asking && (
          <button type="button" onClick={() => setAsking(true)} className={`${btnDanger} min-h-12`}>
            <Icon name="alert" className="h-5 w-5" /> Not in the box
          </button>
        )}
        {missing && (
          <button name="intent" value="unmissing" className={`${btn} btn-quiet min-h-12`}>
            Take back the report
          </button>
        )}
        {!waiting && !item.told && <button name="intent" value="untick" className={`${btn} btn-quiet min-h-12`}>Not received</button>}
      </div>
      {asking && (
        <div className="space-y-2 rounded-2xl border border-bad/40 bg-bad-soft p-4">
          <p className="flex items-center gap-2 text-base font-semibold text-bad">
            <Icon name="alert" className="h-5 w-5" /> The master sent it, but it was not in the box?
          </p>
          <textarea
            name="missingNote"
            rows={2}
            autoFocus
            placeholder="Anything to add? (you can leave this empty)"
            aria-label="Anything to add about the missing item"
            className="textarea w-full bg-white text-base"
          />
          <div className="flex flex-col gap-2 sm:flex-row">
            <button name="intent" value="missing" className={`${btn} min-h-12 flex-1 !border-transparent !bg-bad !text-white hover:!bg-bad/90`}>
              Yes, tell the office
            </button>
            <button type="button" onClick={() => setAsking(false)} className={`${btn} btn-quiet min-h-12`}>
              Cancel
            </button>
          </div>
        </div>
      )}
      {!waiting && item.told && <p className="text-sm text-muted">The customer was told it arrived. Ask the office to take it back.</p>}
    </form>
  );
}
