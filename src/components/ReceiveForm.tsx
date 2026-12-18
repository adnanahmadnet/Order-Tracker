"use client";

import { useState } from "react";
import { receiveAction } from "@/app/r/actions";
import type { ReceivingItem } from "@/lib/receiving";
import { Icon } from "./Icon";
import { btn, btnDanger, btnPrimary, btnSecondary } from "./ui";

/**
 * One sent item on the receiving employee's screen: each box the office chose to check, one under the other, shown as
 * "Lower chest = 32" with a tick and a cross. Tick = it is right (good to go). Cross = it is wrong: the card opens and
 * he writes what is wrong. Nothing is kept until he presses Received or Save.
 */
export function ReceiveForm({ token, tab, q, item }: { token: string; tab: string; q: string; item: ReceivingItem }) {
  // the cross: what he writes is wrong with a box; `raising` = the boxes whose note box is open
  const [notes, setNotes] = useState<Record<string, string>>(() => Object.fromEntries(item.checks.map((c) => [c.key, c.note])));
  const [raising, setRaising] = useState<string[]>(() => item.checks.filter((c) => c.note).map((c) => c.key));
  // the tick: the boxes he said are right
  const [good, setGood] = useState<string[]>(() => item.checks.filter((c) => !c.note && c.status === "ok").map((c) => c.key));
  const bad = item.checks.filter((c) => raising.includes(c.key) && (notes[c.key] ?? "").trim() !== "").length;
  const looked = item.checks.filter((c) => good.includes(c.key) || raising.includes(c.key)).length;
  const cancelIssue = (key: string) => {
    setRaising((r) => r.filter((k) => k !== key));
    setNotes((x) => ({ ...x, [key]: "" })); // nothing is raised
  };
  /** The tick: right. Pressed again, the box is not looked at yet. It takes an open issue away. */
  const tick = (key: string) => {
    if (good.includes(key)) return setGood((g) => g.filter((k) => k !== key));
    cancelIssue(key);
    setGood((g) => [...g, key]);
  };
  /** The cross: wrong, the card opens for his words. Pressed again, it closes and nothing is raised. */
  const cross = (key: string) => {
    if (raising.includes(key)) return cancelIssue(key);
    setGood((g) => g.filter((k) => k !== key));
    setRaising((r) => [...r, key]);
  };
  /** Every box without an issue is right. */
  const tickAll = () => setGood(item.checks.filter((c) => !raising.includes(c.key)).map((c) => c.key));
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
            <span className="rounded-full bg-paper-3 px-3 py-1">
              {looked} of {item.checks.length} checked
            </span>
            {bad > 0 && <span className="rounded-full bg-bad px-3 py-1 text-white">{bad} with a problem</span>}
            {bad === 0 && looked === item.checks.length && <span className="rounded-full bg-ok px-3 py-1 text-white">All good</span>}
            {looked < item.checks.length && (
              <button type="button" onClick={tickAll} className="ms-auto inline-flex min-h-9 items-center gap-1.5 rounded-full border border-ok/40 bg-white px-3 text-ok hover:bg-ok-soft">
                <Icon name="check" className="h-4 w-4" /> All are right
              </button>
            )}
          </div>
          <p className="text-sm text-muted">Press the tick if it is right, the cross if it is wrong.</p>
          {/* one box to a row, one under the other, on every screen */}
          <ul className="space-y-2.5">
            {item.checks.map((c) => {
              const open = raising.includes(c.key);
              const right = !open && good.includes(c.key);
              const note = notes[c.key] ?? "";
              const issue = open && note.trim() !== "";
              // "12 inch": the number big, the unit small beside it
              const unit = c.raw && c.ordered.startsWith(c.raw) ? c.ordered.slice(c.raw.length).trim() : "";
              const value = unit ? c.raw : c.ordered;
              const short = value.length <= 14 && !value.includes("\n");
              return (
                <li
                  key={c.key}
                  className={`relative overflow-hidden rounded-2xl border transition-colors ${open ? "border-bad/50 bg-white ring-2 ring-bad/15" : right ? "border-ok/40 bg-ok-soft/40" : "border-rule bg-white"}`}
                >
                  <span aria-hidden className={`absolute inset-y-0 start-0 w-1.5 ${open ? "bg-bad" : right ? "bg-ok" : "bg-rule-2"}`} />
                  <div className="flex items-center gap-3 p-3 ps-5">
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-semibold uppercase tracking-wider text-muted">
                        <bdi className="min-w-0 break-words">{c.label}</bdi>
                        <span className={`rounded-full px-2 py-0.5 normal-case tracking-normal ${open ? "bg-bad text-white" : right ? "bg-ok text-white" : "bg-paper-3 text-ink-2"}`}>{open ? "Issue" : right ? "Good to go" : "To check"}</span>
                      </p>
                      <p className={`mt-1 min-w-0 text-ink ${short ? "text-3xl font-bold leading-none tabular-nums" : "whitespace-pre-line break-words text-base font-semibold"}`}>
                        <bdi>{value}</bdi>
                        {unit && <span className="ms-1.5 text-sm font-medium text-muted">{unit}</span>}
                      </p>
                    </div>
                    <div className="flex shrink-0 gap-2">
                      <button
                        type="button"
                        onClick={() => tick(c.key)}
                        aria-pressed={right}
                        aria-label={`${c.label} is right`}
                        title="It is right"
                        className={`grid h-12 w-12 place-items-center rounded-full border-2 transition-colors ${right ? "border-ok bg-ok" : "border-ok/40 bg-white hover:bg-ok-soft"}`}
                      >
                        <Icon name="check" className={`h-6 w-6 ${right ? "!text-white" : ""}`} />
                      </button>
                      <button
                        type="button"
                        onClick={() => cross(c.key)}
                        aria-pressed={open}
                        aria-expanded={open}
                        aria-label={`${c.label} is wrong`}
                        title="It is wrong"
                        className={`grid h-12 w-12 place-items-center rounded-full border-2 transition-colors ${open ? "border-bad bg-bad" : "border-bad/40 bg-white hover:bg-bad-soft"}`}
                      >
                        <Icon name="close" className={`h-6 w-6 ${open ? "!text-white" : ""}`} />
                      </button>
                    </div>
                  </div>
                  {right && <input type="hidden" name={`ok:${c.key}`} value="1" />}
                  {open ? (
                    <div className="border-t border-bad/20 px-3 pb-3 ps-5 pt-3">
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
