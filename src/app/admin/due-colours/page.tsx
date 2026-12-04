import { saveColourRulesAction } from "../actions";
import { btnPrimary, Field, input, Notice, PageHeader } from "@/components/ui";
import { FLASH_SECONDS, heatOf, heatProps, MAX_RULE_DAYS } from "@/lib/colour";
import { colourRules } from "@/lib/colour-rules";
import { FlashSpeed } from "@/components/FlashSpeed";

const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export default async function DueColours({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const { saved } = await searchParams;
  const rules = colourRules();
  const now = new Date();
  // one sample card per day, from one day before the pink starts down to the due date
  const first = Math.min(Math.max(rules.pinkDays, rules.flashDays) + 1, 15);
  const samples = Array.from({ length: first + 1 }, (_, i) => first - i).map((days) => {
    const due = new Date(now.getFullYear(), now.getMonth(), now.getDate() + days);
    const heat = heatOf(ymd(due), now, rules);
    return { days, heat: heatProps(heat && days <= 0 ? { ...heat, flash: false } : heat) }; // a red card does not flash
  });
  const days = (name: Exclude<keyof typeof rules, "flashSeconds">) => ({ name, type: "number", min: 0, max: MAX_RULE_DAYS, step: 1, required: true, defaultValue: rules[name], className: input, inputMode: "numeric" as const });

  return (
    <div className="space-y-4">
      <PageHeader icon="clock" title="Due date colour" sub="Counted from the Karigar due date. The whole card is red from the due date." />
      {saved && <Notice tone="success">Saved.</Notice>}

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
            <Field label="Flashing speed" hint="Move the bar. The cards below show it at once.">
              <FlashSpeed seconds={rules.flashSeconds} min={FLASH_SECONDS.min} max={FLASH_SECONDS.max} step={FLASH_SECONDS.step} />
            </Field>
          </div>
        </div>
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
    </div>
  );
}
