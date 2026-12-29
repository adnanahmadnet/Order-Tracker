import { saveColourRulesAction, saveItemRulesAction, savePictureSizesAction, saveTickWaitAction } from "@/app/admin/actions";
import Link from "next/link";
import { UPDATE_MODES, itemRules } from "@/lib/item-rules";
import { SizeSettings, ThemeSettings } from "@/components/ThemeSettings";
import { btnPrimary, Field, input, Notice, PageHeader } from "@/components/ui";
import { FLASH_SECONDS, heatOf, MAX_RULE_DAYS, PAINTS, SHADES } from "@/lib/colour";
import { colourRules } from "@/lib/colour-rules";
import { FlashSpeed } from "@/components/FlashSpeed";
import { DueColourLook, DueColourSamples, type DueSample } from "@/components/DueColourLook";
import { PictureSizeForm } from "@/components/PictureSizeForm";
import { pictureSizes } from "@/lib/picture-size-settings";
import { TICK_WAIT, tickWaitSeconds } from "@/lib/tick-wait";
import { cartPhotoRules } from "@/lib/cart-photos";

const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export default async function DueColours({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const { saved } = await searchParams;
  const rules = colourRules();
  const photos = cartPhotoRules();
  const items = itemRules();
  const now = new Date();
  // one sample card per day, from one day before the pink starts down to the due date.
  // The samples are drawn flashing and without their own shade colours: DueColourLook gives them the chosen
  // shades and stops the flashing when the switch is off, so a change shows before Save.
  const sampleRules = { ...rules, flashOn: true, shades: "pink" as const };
  const first = Math.min(Math.max(rules.pinkDays, rules.flashDays) + 1, 15);
  // What is coloured comes from DueColourLook too (the live paint choice); heatParts stops the flashing on the due date.
  const samples: DueSample[] = Array.from({ length: first + 1 }, (_, i) => first - i).map((days) => {
    const due = new Date(now.getFullYear(), now.getMonth(), now.getDate() + days);
    return {
      days,
      label: days === 0 ? "Due date" : `${days} day${days === 1 ? "" : "s"} left`,
      date: due.toLocaleDateString("en-GB", { day: "numeric", month: "long" }),
      heat: heatOf(ymd(due), now, sampleRules),
    };
  });
  const days = (name: "urgentDays" | "soonDays" | "pinkDays" | "flashDays") => ({ name, type: "number", min: 0, max: MAX_RULE_DAYS, step: 1, required: true, defaultValue: rules[name], className: input, inputMode: "numeric" as const });

  return (
    <div className="space-y-4">
      <PageHeader icon="clock" title="Settings" />
      {saved && <Notice tone="success">{saved === "pictures" ? "Picture sizes saved." : saved === "cart" ? "Cart check saved." : saved === "items" ? "Items and checks saved." : "Saved."}</Notice>}

      <DueColourLook flashOn={rules.flashOn} shades={rules.shades} paint={rules.paint}>
        <form action={saveColourRulesAction} className="panel space-y-4">
          <div>
            <h2 className="text-lg font-medium">Due date colour</h2>
            <p className="text-sm text-muted">Counted from the Karigar due date.</p>
          </div>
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
            <legend className="mb-1 block text-base font-medium text-ink">What is coloured</legend>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {PAINTS.map((p) => (
                <label key={p.key} className="flex cursor-pointer items-center gap-3 rounded-2xl border border-rule-2 p-3 has-checked:border-ink has-checked:ring-2 has-checked:ring-ink">
                  <input type="radio" name="paint" value={p.key} defaultChecked={rules.paint === p.key} className="radio radio-primary peer" />
                  <span className="min-w-0 flex-1 space-y-0.5">
                    <span className="block font-medium">{p.name}</span>
                    <span className="block text-sm text-muted">{p.hint}</span>
                  </span>
                  <span className="hidden text-sm font-medium text-ink peer-checked:inline">Chosen</span>
                </label>
              ))}
            </div>
          </fieldset>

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
          <DueColourSamples samples={samples} />
        </section>
      </DueColourLook>

      <section id="pictures" className="panel scroll-mt-4 space-y-4" aria-label="Picture size on the printout">
        <div>
          <h2 className="text-lg font-medium">Picture size on the printout</h2>
          <p className="text-sm text-muted">Move a bar and the sample page changes. Save keeps it. Pictures stay sharp at any size.</p>
        </div>
        <form action={savePictureSizesAction}>
          <PictureSizeForm sizes={pictureSizes()} />
        </form>
      </section>

      <section id="cart" className="panel scroll-mt-4 space-y-4" aria-label="Cart check">
        <div>
          <h2 className="text-lg font-medium">Cart check</h2>
          <p className="text-sm text-muted">Before sending, the master ticks the items. Moving to the next customer too fast asks him to confirm that item.</p>
        </div>
        <form action={saveTickWaitAction} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Field label="Seconds before the next customer" hint="Ticks inside one customer are never asked about. 0 = never ask.">
              <input name="seconds" type="number" min={TICK_WAIT.min} max={TICK_WAIT.max} step={1} required defaultValue={tickWaitSeconds()} className={input} inputMode="numeric" />
            </Field>
            <Field label="Bill photo" hint="Must be added = the master cannot send without it.">
              <select name="bill" defaultValue={photos.bill ? "must" : "optional"} className={input}>
                <option value="optional">Optional</option>
                <option value="must">Must be added</option>
              </select>
            </Field>
            <Field label="Packed items photo" hint="Must be added = the master cannot send without it.">
              <select name="pack" defaultValue={photos.pack ? "must" : "optional"} className={input}>
                <option value="optional">Optional</option>
                <option value="must">Must be added</option>
              </select>
            </Field>
          </div>
          <button className={btnPrimary}>Save</button>
        </form>
      </section>

      <section id="theme" className="panel scroll-mt-4 space-y-4" aria-label="Theme">
        <div>
          <h2 className="text-lg font-medium">Theme</h2>
          <p className="text-sm text-muted">The colours of the office screens. A change shows at once.</p>
        </div>
        <ThemeSettings />
      </section>

      <section id="size" className="panel scroll-mt-4 space-y-4" aria-label="Size">
        <div>
          <h2 className="text-lg font-medium">Size</h2>
          <p className="text-sm text-muted">How big the text, buttons and boxes are. A change shows at once.</p>
        </div>
        <SizeSettings />
      </section>

      <section id="items" className="panel scroll-mt-4 space-y-4" aria-label="Items and checks">
        <div>
          <h2 className="text-lg font-medium">Items and checks</h2>
          <p className="text-sm text-muted">What happens when an item form changes, and what is checked before a customer is sent.</p>
        </div>
        <form action={saveItemRulesAction} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="When an item form is changed" hint="About customers in progress. Finished customers are never changed.">
              <select name="update" defaultValue={items.update} className={input}>
                {UPDATE_MODES.map((m) => (
                  <option key={m.key} value={m.key}>
                    {m.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Usual items when adding an item" hint="Sherwani, Kurta, Churidar... offered on the Items page.">
              <select name="suggest" defaultValue={items.suggest ? "on" : "off"} className={input}>
                <option value="on">Show them</option>
                <option value="off">Do not show</option>
              </select>
            </Field>
            <Field label="Measurement check before saving" hint="Warns once when a rule is broken, for example a kurta not shorter than its sherwani.">
              <select name="lengthCheck" defaultValue={items.lengthCheck ? "on" : "off"} className={input}>
                <option value="on">On</option>
                <option value="off">Off</option>
              </select>
            </Field>
            <div className="flex flex-col justify-end">
              <input type="hidden" name="gap" value={items.gap} />
              <Link href="/admin/length-rules" className="flex min-h-11 items-center justify-between gap-2 rounded-2xl border border-accent/30 bg-accent-soft/60 px-4 text-base font-semibold text-accent-deep hover:border-accent">
                Change the measurement rules
                <span aria-hidden>&rarr;</span>
              </Link>
              <span className="mt-1.5 text-sm text-muted">Which items are compared, and by how much.</span>
            </div>
          </div>
          <button className={btnPrimary}>Save</button>
        </form>
      </section>
    </div>
  );
}
