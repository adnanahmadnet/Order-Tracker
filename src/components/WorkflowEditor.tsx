"use client";

import { ExistingAsk } from "@/components/ExistingAsk";
import Link from "next/link";
import { useActionState, useState } from "react";
import type { WorkflowFormState } from "@/app/admin/workflows/actions";
import { stepIconName } from "@/lib/step-icon";
import { Icon } from "./Icon";
import { Notice, btnPrimary, btnSecondary, input } from "./ui";

type Step = { uid: string; key: string; label: string; photo: string; days: string };

// the rule for the work image the master sends on a step
const PHOTO_RULES = [
  { value: "none", label: "No image", hint: "The master sends no image on this step." },
  { value: "optional", label: "Optional", hint: "The master may add an image." },
  { value: "upload", label: "Must add", hint: "The master must add an image to finish the step." },
  { value: "required", label: "You approve", hint: "The master adds a photo and you approve it." },
] as const;

const tool = "grid h-10 w-10 shrink-0 place-items-center rounded-full text-ink-2 hover:bg-paper-3 disabled:opacity-30 disabled:hover:bg-transparent";

/**
 * Make or change a workflow: a name and the steps in order, each with a rule for the work image the master sends
 * (none, optional, required). The steps are not fixed anywhere: add, remove and reorder as needed.
 */
export function WorkflowEditor({
  id,
  initialName,
  initialSteps,
  usedBy,
  followers = 0,
  askExisting = false,
  action,
}: {
  id?: number;
  initialName: string;
  initialSteps: { key: string; label: string; photo: string; days?: string }[];
  usedBy: { templateId: number; name: string }[];
  /** how many items of customers in progress use these steps, and whether Save asks before changing them */
  followers?: number;
  askExisting?: boolean;
  action: (prev: WorkflowFormState, f: FormData) => Promise<WorkflowFormState>;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const [name, setName] = useState(initialName);
  const [steps, setSteps] = useState<Step[]>(() => initialSteps.map((s, i) => ({ ...s, days: s.days ?? "", uid: `s${i}` })));
  const [next, setNext] = useState(1000);

  const patch = (uid: string, p: Partial<Step>) => setSteps((rows) => rows.map((r) => (r.uid === uid ? { ...r, ...p } : r)));
  const move = (i: number, dir: -1 | 1) =>
    setSteps((rows) => {
      const j = i + dir;
      if (j < 0 || j >= rows.length) return rows;
      const copy = [...rows];
      [copy[i], copy[j]] = [copy[j], copy[i]];
      return copy;
    });
  const stagesJson = JSON.stringify(steps.map(({ key, label, photo, days }) => ({ key, label, photo, days, needs: [] })));
  const named = steps.filter((s) => s.label.trim());
  const totalDays = steps.reduce((n, s) => n + (Number(s.days) > 0 ? Number(s.days) : 0), 0);

  return (
    <form action={formAction} className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
      {id ? <input type="hidden" name="id" value={id} /> : null}
      <input type="hidden" name="stages" value={stagesJson} />
      <ExistingAsk count={followers} ask={askExisting} />

      <div className="space-y-4">
        {state.error && <Notice tone="error">{state.error}</Notice>}

        <label className="panel block">
          <span className="mb-1 block text-sm font-semibold uppercase tracking-wide text-muted">Name of the steps</span>
          <input name="name" value={name} onChange={(e) => setName(e.target.value)} required placeholder="For example: Shoes, or Bridal" className={`${input} !min-h-12 text-lg`} />
        </label>

        <section aria-label="Steps" className="space-y-0">
          <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="text-xl font-medium">Steps, in order</h2>
              <p className="text-base text-muted">The first one is done first. Use the arrows to change the order.</p>
            </div>
            <span className="rounded-full bg-paper-3 px-3 py-1 text-sm font-medium">
              {steps.length} {steps.length === 1 ? "step" : "steps"}
            </span>
          </div>

          <ol>
            {steps.map((s, i) => {
              const icon = stepIconName(s.label);
              const rule = PHOTO_RULES.find((r) => r.value === s.photo) ?? PHOTO_RULES[1];
              return (
                <li key={s.uid} className="relative flex gap-3 pb-3">
                  {/* the line that joins this step to the next one */}
                  {i < steps.length - 1 && <span aria-hidden className="absolute bottom-0 left-[1.4rem] top-12 w-0.5 -translate-x-1/2 bg-rule-2" />}
                  <span aria-hidden className="relative z-10 mt-3 grid h-11 w-11 shrink-0 place-items-center rounded-full bg-accent text-lg font-semibold text-white shadow-sm">
                    {i + 1}
                  </span>
                  <div className="min-w-0 flex-1 rounded-2xl border border-rule bg-paper-2 p-3 focus-within:border-accent/60 sm:p-4">
                    <div className="flex items-center gap-2">
                      <span aria-hidden className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-paper-3 text-muted" title="The picture the master sees for this step">
                        <Icon name={icon ?? "note"} className={`h-6 w-6 ${icon ? "" : "opacity-40"}`} />
                      </span>
                      <input
                        value={s.label}
                        onChange={(e) => patch(s.uid, { label: e.target.value })}
                        placeholder="Step name (for example Embroidery)"
                        aria-label={`Step ${i + 1} name`}
                        className={`${input} min-w-0 flex-1 font-medium`}
                      />
                      <div className="hidden gap-0.5 sm:flex">
                        <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className={tool} aria-label="Move step up">
                          <Icon name="up" />
                        </button>
                        <button type="button" onClick={() => move(i, 1)} disabled={i === steps.length - 1} className={tool} aria-label="Move step down">
                          <Icon name="down" />
                        </button>
                        <button type="button" onClick={() => setSteps((rows) => rows.filter((r) => r.uid !== s.uid))} className={`${tool} hover:!bg-bad-soft`} aria-label="Remove step">
                          <Icon name="trash" />
                        </button>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap items-end gap-x-5 gap-y-3">
                      <div className="min-w-0">
                        <p className="mb-1 text-sm font-medium text-ink-2">Work image</p>
                        <div role="group" aria-label={`Step ${i + 1}: work image`} className="grid grid-cols-2 gap-1 rounded-2xl bg-paper-3 p-1 sm:flex sm:flex-wrap">
                          {PHOTO_RULES.map((r) => (
                            <button
                              key={r.value}
                              type="button"
                              aria-pressed={s.photo === r.value}
                              title={r.hint}
                              onClick={() => patch(s.uid, { photo: r.value })}
                              className={`min-h-9 rounded-xl px-3 text-sm font-medium transition-colors ${s.photo === r.value ? "bg-paper-2 text-accent-deep shadow-sm" : "text-ink-2 hover:bg-paper-2/60"}`}
                            >
                              {r.label}
                            </button>
                          ))}
                        </div>
                      </div>
                      <label className="block">
                        <span className="mb-1 block text-sm font-medium text-ink-2">Should take</span>
                        <span className="flex items-center gap-1.5 text-base">
                          <input
                            type="number"
                            min={1}
                            max={365}
                            inputMode="numeric"
                            value={s.days}
                            onChange={(e) => patch(s.uid, { days: e.target.value })}
                            placeholder="-"
                            aria-label={`Step ${i + 1}: days it should take`}
                            className={`${input} !w-20`}
                          />
                          days
                        </span>
                      </label>
                    </div>
                    <p className="mt-2 text-sm text-muted">{rule.hint}</p>

                    {/* on a phone the tools sit under the step, so the name box keeps its width */}
                    <div className="mt-2 flex justify-end gap-0.5 border-t border-rule pt-2 sm:hidden">
                      <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className={tool} aria-label="Move step up">
                        <Icon name="up" />
                      </button>
                      <button type="button" onClick={() => move(i, 1)} disabled={i === steps.length - 1} className={tool} aria-label="Move step down">
                        <Icon name="down" />
                      </button>
                      <button type="button" onClick={() => setSteps((rows) => rows.filter((r) => r.uid !== s.uid))} className={`${tool} hover:!bg-bad-soft`} aria-label="Remove step">
                        <Icon name="trash" />
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>

          <button
            type="button"
            onClick={() => {
              setSteps((rows) => [...rows, { uid: `t${next}`, key: "", label: "", photo: "optional", days: "" }]);
              setNext(next + 1);
            }}
            className="flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-rule-2 bg-paper text-base font-medium text-accent-deep hover:border-accent hover:bg-accent-soft/40"
          >
            <Icon name="plus" /> Add a step
          </button>
        </section>
      </div>

      <aside className="space-y-4 lg:sticky lg:top-4">
        <div className="panel space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">How the master sees it</h2>
          {named.length === 0 ? (
            <p className="text-base text-muted">Name a step to see it here.</p>
          ) : (
            <ol className="space-y-2">
              {named.map((s, i) => {
                const icon = stepIconName(s.label);
                return (
                  <li key={s.uid} className="flex items-center gap-3">
                    <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ${i === 0 ? "bg-accent-soft ring-2 ring-accent" : "bg-paper-3"}`}>
                      {icon ? <Icon name={icon} className="h-5 w-5" /> : <span className="text-base font-medium text-ink-2">{i + 1}</span>}
                    </span>
                    <span className="min-w-0">
                      <span className="block break-words text-base font-medium leading-tight">{s.label}</span>
                      {Number(s.days) > 0 && <span className="block text-sm text-muted">Should take {s.days} {Number(s.days) === 1 ? "day" : "days"}</span>}
                    </span>
                  </li>
                );
              })}
            </ol>
          )}
          <p className="border-t border-rule pt-3 text-sm text-muted">
            {totalDays > 0 ? `About ${totalDays} ${totalDays === 1 ? "day" : "days"} in all. ` : ""}A step with no picture has no known word in its name.
          </p>
        </div>

        {usedBy.length > 0 && (
          <div className="rounded-2xl bg-accent-soft px-4 py-3 text-base">
            <p className="font-medium">Saving also changes</p>
            <p className="mt-1 flex flex-wrap gap-1.5">
              {usedBy.map((u) => (
                <Link key={u.templateId} href={`/admin/templates/${u.templateId}`} className="rounded-full bg-paper-2 px-2.5 py-0.5 text-sm font-medium text-accent-deep hover:underline">
                  {u.name}
                </Link>
              ))}
            </p>
            <p className="mt-2 text-sm">Customers in progress get the new steps. Finished ones keep theirs.</p>
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          <button disabled={pending} className={`${btnPrimary} flex-1`}>
            {pending ? "Saving..." : "Save steps"}
          </button>
          <Link href="/admin/workflows" className={btnSecondary}>
            Back
          </Link>
        </div>
      </aside>
    </form>
  );
}
