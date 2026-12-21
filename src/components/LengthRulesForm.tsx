"use client";

import { useState } from "react";
import { RULE_GAP_MAX, RULE_HOWS, RULES_MAX, ruleWords, type LengthRule, type RuleHow } from "@/lib/measure-check";
import { Icon } from "./Icon";
import { btnPrimary, btnSecondary, input, select } from "./ui";

export type SideGroup = { label: string; options: { value: string; label: string }[] };

const LABEL = "mb-1 block text-xs font-semibold uppercase tracking-wider text-ink-2";

/**
 * The office's measurement rules: one card per rule that reads like a sentence
 * ("Kurta: Length must be shorter than Sherwani: Length, by at least 2"), a switch on each, Add a rule, and
 * the "same length on two different items" switch. Everything is sent as one JSON value on Save.
 */
export function LengthRulesForm({
  rules: start,
  sameLength,
  sides,
  usedKinds,
  save,
  reset,
  custom,
}: {
  rules: LengthRule[];
  sameLength: boolean;
  /** what a rule can be about: the office's own item types, then the product kinds */
  sides: SideGroup[];
  /** the product kinds the office has an item type for; a rule about another kind is kept in the folded list */
  usedKinds: string[];
  save: (f: FormData) => Promise<void>;
  reset: (f: FormData) => Promise<void>;
  /** the office already changed the rules (so "put back the usual rules" has something to undo) */
  custom: boolean;
}) {
  const [rules, setRules] = useState(start);
  const [same, setSame] = useState(sameLength);
  const [fresh, setFresh] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);

  const names = new Map(sides.flatMap((g) => g.options.map((o) => [o.value, o.label] as const)));
  const nameOf = (side: string) => names.get(side) ?? (side.startsWith("t:") ? "A deleted item" : side);
  const live = (side: string) => side.startsWith("t:") || usedKinds.includes(side);
  const mine = rules.filter((r) => r.id === fresh || (live(r.a) && live(r.b)));
  const others = rules.filter((r) => !mine.includes(r));
  const first = sides[0]?.options[0]?.value ?? "kurta";
  const second = sides[0]?.options[1]?.value ?? first;

  const change = (id: string, patch: Partial<LengthRule>) => setRules((all) => all.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const remove = (id: string) => setRules((all) => all.filter((r) => r.id !== id));
  function add() {
    const id = `r${Date.now().toString(36)}`;
    setRules((all) => [...all, { id, a: first, how: "less", b: second, box: "", gap: 0, on: true }]);
    setFresh(id);
  }

  const sideSelect = (r: LengthRule, which: "a" | "b", label: string) => (
    <label className="block min-w-0">
      <span className={LABEL}>{label}</span>
      <select value={r[which]} onChange={(e) => change(r.id, { [which]: e.target.value })} className={select} aria-label={label}>
        {!names.has(r[which]) && <option value={r[which]}>{nameOf(r[which])}</option>}
        {sides.map((g) => (
          <optgroup key={g.label} label={g.label}>
            {g.options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
    </label>
  );

  const card = (r: LengthRule) => (
    <li key={r.id} className={`rounded-2xl border border-s-4 bg-paper-2 ${r.on ? "border-rule border-s-accent" : "border-rule border-s-rule-2"}`}>
      <div className="flex flex-wrap items-center gap-3 border-b border-rule/70 px-4 py-2.5">
        <label className="flex min-h-9 cursor-pointer items-center gap-2 text-sm font-semibold">
          <input type="checkbox" checked={r.on} onChange={(e) => change(r.id, { on: e.target.checked })} className="toggle toggle-primary toggle-sm" />
          <span className={r.on ? "text-ok" : "text-muted"}>{r.on ? "On" : "Off"}</span>
        </label>
        <p className={`min-w-0 flex-1 basis-64 text-base ${r.on ? "font-medium text-ink" : "text-muted"}`}>{ruleWords(r, nameOf)}</p>
        <button type="button" onClick={() => remove(r.id)} title="Delete this rule" aria-label="Delete this rule" className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-bad hover:bg-bad-soft">
          <Icon name="trash" className="h-4 w-4 text-current" />
        </button>
      </div>
      <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.8fr)_minmax(0,1.45fr)_minmax(0,1.25fr)_minmax(0,0.65fr)]">
        {sideSelect(r, "a", "This item")}
        <label className="block min-w-0">
          <span className={LABEL}>Which box</span>
          <input value={r.box} onChange={(e) => change(r.id, { box: e.target.value })} maxLength={30} placeholder="Length" className={input} aria-label="Which box" />
        </label>
        <label className="block min-w-0">
          <span className={LABEL}>Must be</span>
          <select value={r.how} onChange={(e) => change(r.id, { how: e.target.value as RuleHow })} className={select} aria-label="Must be">
            {RULE_HOWS.map((h) => (
              <option key={h.key} value={h.key}>
                {h.label}
              </option>
            ))}
          </select>
        </label>
        {sideSelect(r, "b", "That item")}
        <label className="block min-w-0">
          <span className={LABEL}>{r.how === "same" ? "Give or take" : "By at least"}</span>
          <input
            type="number"
            min={0}
            max={RULE_GAP_MAX}
            step={0.5}
            value={r.gap}
            onChange={(e) => change(r.id, { gap: Math.min(RULE_GAP_MAX, Math.max(0, Number(e.target.value) || 0)) })}
            className={input}
            inputMode="decimal"
            aria-label={r.how === "same" ? "Give or take" : "By at least"}
          />
        </label>
      </div>
    </li>
  );

  return (
    <form action={save} className="space-y-5">
      <input type="hidden" name="rules" value={JSON.stringify(rules)} />

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">Rules for your items</h2>
            <p className="text-sm text-muted">Checked when a customer is saved. A broken rule warns once; pressing Save again saves anyway.</p>
          </div>
          <button type="button" onClick={add} disabled={rules.length >= RULES_MAX} className={btnSecondary}>
            <Icon name="plus" className="h-4 w-4" /> Add a rule
          </button>
        </div>
        {mine.length === 0 && <p className="rounded-2xl border border-dashed border-rule-2 p-6 text-center text-base text-muted">No rule for your items yet. Press Add a rule.</p>}
        <ul className="space-y-3">{mine.map(card)}</ul>
      </section>

      {others.length > 0 && (
        <details className="group rounded-2xl border border-rule bg-paper-2">
          <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 px-4 text-base font-medium [&::-webkit-details-marker]:hidden">
            <Icon name="chevron" className="h-4 w-4 transition-transform group-open:rotate-180" />
            Ready-made rules for items you do not have yet ({others.length})
          </summary>
          <div className="space-y-3 border-t border-rule/70 p-4">
            <p className="text-sm text-muted">They start to count when you add an item of that kind, for example a Waistcoat.</p>
            <ul className="space-y-3">{others.map(card)}</ul>
          </div>
        </details>
      )}

      <section className="rounded-2xl border border-rule bg-paper-2 p-4">
        <label className="flex cursor-pointer items-start gap-3">
          <input type="checkbox" name="sameLength" value="1" checked={same} onChange={(e) => setSame(e.target.checked)} className="toggle toggle-primary mt-0.5" />
          <span>
            <span className="block text-base font-semibold">Same length on two different items</span>
            <span className="block text-sm text-muted">Warns when two items of different types have exactly the same length, for example a Kurta copied from a Sherwani and not changed.</span>
          </span>
        </label>
      </section>

      <div className="flex flex-wrap items-center gap-2">
        <button className={btnPrimary}>Save rules</button>
        {custom &&
          (asking ? (
            <span className="flex flex-wrap items-center gap-2 rounded-full bg-bad-soft px-3 py-1.5 text-sm font-medium text-bad">
              Your own rules are removed.
              <button formAction={reset} className="rounded-full bg-bad px-3 py-1 text-white">
                Yes, put them back
              </button>
              <button type="button" onClick={() => setAsking(false)} className="rounded-full bg-paper-2 px-3 py-1 text-ink">
                No
              </button>
            </span>
          ) : (
            <button type="button" onClick={() => setAsking(true)} className={btnSecondary}>
              Put back the usual rules
            </button>
          ))}
      </div>
    </form>
  );
}
