import { saveColourRulesAction } from "../actions";
import { btnPrimary, Field, input, Notice, PageHeader } from "@/components/ui";
import { FLASH_SECONDS, heatOf, heatProps, MAX_RULE_DAYS, SHADES } from "@/lib/colour";
import { colourRules } from "@/lib/colour-rules";
import { FlashSpeed } from "@/components/FlashSpeed";
import { DueColourLook } from "@/components/DueColourLook";

const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export default async function DueColours({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const { saved } = await searchParams;
  const rules = colourRules();
  const now = new Date();
  // one sample card per day, from one day before the pink starts down to the due date.
  // The samples are drawn flashing and without their own shade colours: DueColourLook gives them the chosen
  // shades and stops the flashing when the switch is off, so a change shows before Save.
  const sampleRules = { ...rules, flashOn: true, shades: "pink" as const };
  const first = Math.min(Math.max(rules.pinkDays, rules.flashDays) + 1, 15);
  const samples = Array.from({ length: first + 1 }, (_, i) => first - i).map((days) => {
    const due = new Date(now.getFullYear(), now.getMonth(), now.getDate() + days);
    const heat = heatOf(ymd(due), now, sampleRules);
    return { days, heat: heatProps(heat && days <= 0 ? { ...heat, flash: false } : heat) }; // a red card does not flash
  });
  const days = (name: "urgentDays" | "soonDays" | "pinkDays" | "flashDays") => ({ name, type: "number", min: 0, max: MAX_RULE_DAYS, step: 1, required: true, defaultValue: rules[name], className: input, inputMode: "numeric" as const });

  return (
    <div className="space-y-4">
      <PageHeader icon="clock" title="Due date colour" sub="Counted from the Karigar due date. The whole card is red from the due date." />
      {saved && <Notice tone="success">Saved.</Notice>}

      <DueColourLook flashOn={rules.flashOn} shades={rules.shades}>
        <form action={saveColourRulesAction} className="panel space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Pink starts (days before)" hint="The due date box turns light pink, then darker each day.">
              <input {...days("pinkDays")} />
            </Field>
            <Field label="Flashing starts (days before)" hint="The due date box flashes from this day. 0 = no flashing.">
              <input {...days("flashDays")} />
            </Field>
            <Field label="Urgent (days before)" hint="The tag says Urgent from this day.">
              <input {...days("urgentDays")} />
            </Field>
            <Field label="Coming due (days before)" hint="The tag says Coming due from this day. Before it: On Time.">
              <input {...days("soonDays")} />
            </Field>
            <div className="sm:col-span-2">
              <Field label="Flashing" hint="Off = nothing flashes.">
                <input type="checkbox" name="flashOn" value="1" defaultChecked={rules.flashOn} className="toggle toggle-primary toggle-lg" />
              </Field>
            </div>
            <div className="sm:col-span-2">
              <Field label="Flashing speed" hint="Move the bar. The cards below show it at once.">
                <FlashSpeed seconds={rules.flashSeconds} min={FLASH_SECONDS.min} max={FLASH_SECONDS.max} step={FLASH_SECONDS.step} />
              </Field>
            </div>
          </div>

          <fieldset className="space-y-2">
            <legend className="mb-1 block text-base font-medium text-ink">Shades</legend>
            <p className="text-sm text-muted">Pick the colours for the days before the due date.</p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {SHADES.map((s) => (
                <label key={s.key} className="flex cursor-pointer items-center gap-3 rounded-2xl border border-rule-2 p-3 has-checked:border-ink has-checked:ring-2 has-checked:ring-ink">
                  <input type="radio" name="shades" value={s.key} defaultChecked={rules.shades === s.key} className="radio radio-primary peer" />
                  <span className="min-w-0 flex-1 space-y-1.5">
                    <span className="block font-medium">{s.name}</span>
                    <span className="flex gap-1" aria-hidden="true">
                      {[0, 25, 50, 75, 100].map((p) => (
                        <span key={p} className="h-5 flex-1 rounded-md border border-rule-2" style={{ backgroundColor: `color-mix(in oklab, ${s.from}, ${s.to} ${p}%)` }} />
                      ))}
                    </span>
                  </span>
                  <span className="hidden text-sm font-medium text-ink peer-checked:inline">Chosen</span>
                </label>
              ))}
            </div>
          </fieldset>

          <button className={btnPrimary}>Save</button>
        </form>

        <section className="panel space-y-3" aria-label="How it looks">
          <h2 className="text-lg font-medium">How it looks</h2>
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6">
            {samples.map((s) => (
              <li key={s.days} style={s.heat.style} className={`rounded-2xl border border-rule-2 px-3 py-4 text-center text-base font-medium ${s.heat.className}`}>
                {s.days === 0 ? "Due date" : `${s.days} day${s.days === 1 ? "" : "s"} left`}
              </li>
            ))}
          </ul>
        </section>
      </DueColourLook>
    </div>
  );
}
