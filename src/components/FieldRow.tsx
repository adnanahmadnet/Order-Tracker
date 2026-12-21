import type { FieldDef } from "@/db/schema";
import { splitMulti } from "@/lib/items";
import { AutoText } from "./AutoText";
import { DesignNumberSelect, type DesignOption } from "./DesignPicker";
import { SavedPictures } from "./SavedPictures";
import { ColorInput } from "./ColorInput";
import { PictureInput } from "./PictureInput";
import { DateInput } from "./DateInput";
import { Icon } from "./Icon";
import { RequiredMark, SIDE_LABEL, input, select, textarea } from "./ui";

/** Fields that need the whole row (long writing, pictures, choices, headings); the rest can sit two to a row. */
export function isWideField(f: FieldDef): boolean {
  return ["longtext", "picture", "radio", "checkboxes", "heading", "note"].includes(f.type);
}

/**
 * One form field of any type, with its label. Used for Admin's customer form and the master's form.
 * `value` is the saved answer (checkboxes: one choice per line). Pictures are handled by the caller.
 * `compact` is Admin's tight version: smaller labels, choices in a row, a red * for a required field.
 */
export function FieldRow({
  f,
  name,
  value,
  pictureNote,
  saved,
  pasteFrom = [],
  compact = false,
  missing = false,
  designs = [],
  designPick,
  bigPictures = false,
  side = false,
  after,
}: {
  /** side layout only: something that sits right of the box in the same row (the small note of a measurement) */
  after?: React.ReactNode;
  /** the office form since 21 Dec 2026: one box to a row, its name on the left and the box on the right (stacked on a phone) */
  side?: boolean;
  /** the Front desk form: a box with pictures gets the full picture area under it instead of the small + */
  bigPictures?: boolean;
  f: FieldDef;
  name: string;
  value: string;
  pictureNote?: string;
  /** on an existing customer: the pictures already saved for this field, shown right here */
  saved?: { itemId: number; photos: { id: number }[] };
  /** a picture field: names of the item's text boxes whose pasted pictures (Ctrl+V) are added to it */
  pasteFrom?: string[];
  compact?: boolean;
  /** the form was saved with this required field empty: mark it and say so right here */
  missing?: boolean;
  /** the office's design library: a Design number box becomes a dropdown of it */
  designs?: DesignOption[];
  /** a Design number box: the design whose pictures the item carries, now and as saved */
  designPick?: { now: string; saved: string; photos?: number[]; section?: "men" | "women" | null };
}) {
  const unit = f.unit && f.type === "number" ? ` (${f.unit})` : "";
  // the master reads "(please fill in)"; Admin gets a clear red * instead, and the form says once what it means
  const label = compact ? (
    <>
      {f.label}
      {unit}
      {f.required && <RequiredMark />}
    </>
  ) : (
    `${f.label}${unit}${f.required ? " (please fill in)" : ""}`
  );
  const labelClass = side ? SIDE_LABEL : compact ? "mb-1 block text-base font-medium" : "mb-1 block text-lg font-medium";
  // name left, box right; everything after the name sits in the right column
  const rowGrid = side ? "sm:grid sm:grid-cols-[minmax(0,13rem)_minmax(0,15rem)_minmax(0,19rem)] sm:items-start sm:gap-x-3" : "";
  const right = side ? "sm:col-start-2 sm:col-span-2 min-w-0" : undefined;
  // the box itself: with something beside it, it keeps to the middle column
  const boxCell = side ? (after ? "sm:col-start-2 min-w-0" : right) : undefined;
  const afterCell = side && after ? <div className="mt-1.5 min-w-0 sm:col-start-3 sm:mt-0">{after}</div> : null;
  const options = f.options ?? [];

  if (f.type === "heading") {
    if (side) return <h3 className="rounded-xl bg-accent-soft/60 px-3 py-2 max-w-none text-sm font-semibold uppercase tracking-wider text-accent-deep">{f.label}</h3>;
    return <h3 className={compact ? "border-b border-rule pb-1 pt-1 text-lg font-medium" : "border-b-2 border-base-300 pb-1 pt-2 text-xl font-medium"}>{f.label}</h3>;
  }
  if (f.type === "note") {
    return <p className={`whitespace-pre-wrap opacity-80 ${compact ? "text-sm" : "text-base"}`}>{f.label}</p>;
  }

  if (f.type === "picture") {
    return (
      <div className={rowGrid}>
        <span className={labelClass}>{label}</span>
        <div className={right}>
          {saved && <SavedPictures photos={saved.photos} label={f.label} itemId={saved.itemId} />}
          {pictureNote ? <p className="bg-base-200 p-3 text-base">{pictureNote}</p> : <PictureInput name={name.replace(/^v:/, "pic:")} pasteInto={pasteFrom} />}
        </div>
      </div>
    );
  }

  if (f.type === "color") {
    return (
      <div className={rowGrid}>
        <span className={labelClass}>{label}</span>
        <div className={right}>
          <ColorInput name={name} value={value} />
        </div>
      </div>
    );
  }

  if (f.type === "radio" || f.type === "checkboxes") {
    const picked = new Set(f.type === "checkboxes" ? splitMulti(value) : [value]);
    const choice = compact
      ? "inline-flex min-h-9 items-center gap-2 rounded-full bg-paper-3 px-3 py-1 text-base shadow-[inset_0_0_0_1.5px_var(--color-muted)]"
      : "flex min-h-12 items-center gap-3 rounded-full bg-paper-3 shadow-[inset_0_0_0_1.5px_var(--color-muted)] px-3 py-2 text-lg";
    return (
      <fieldset className={side ? rowGrid : compact ? "" : "space-y-2"}>
        {/* a legend cannot sit in a grid column, so the side layout names the group and shows a plain label */}
        {side ? <span className={labelClass} aria-hidden>{label}</span> : <legend className={compact ? "mb-1 text-base font-medium" : "mb-1 text-lg font-medium"}>{label}</legend>}
        {side && <legend className="sr-only">{f.label}</legend>}
        {options.length === 0 && <p className={`text-base ${right ?? ""}`}>No choices set for this field yet.</p>}
        <div className={side ? `flex flex-wrap gap-2 sm:pt-1 ${right}` : compact ? "flex flex-wrap gap-2" : "contents"}>
          {options.map((o) => (
            <label key={o} className={choice}>
              <input
                type={f.type === "radio" ? "radio" : "checkbox"}
                name={name}
                value={o}
                defaultChecked={picked.has(o)}
                className={f.type === "radio" ? "radio radio-primary" : "checkbox checkbox-primary"}
              />
              {o}
            </label>
          ))}
        </div>
      </fieldset>
    );
  }

  const withPictures = ((!!f.pictures && (f.type === "text" || f.type === "longtext" || f.type === "number")) || f.type === "designnumber") && !pictureNote; // a design number box always has the + for its own pictures
  const control =
    f.type === "longtext" ? (
      <textarea name={name} rows={compact ? 3 : 4} defaultValue={value} className={textarea} aria-label={withPictures ? f.label : undefined} aria-invalid={missing || undefined} />
    ) : f.type === "select" ? (
      <select name={name} defaultValue={value} className={select} aria-invalid={missing || undefined}>
        <option value="">-</option>
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    ) : f.type === "yesno" ? (
      <select name={name} defaultValue={value} className={select} aria-invalid={missing || undefined}>
        <option value="">-</option>
        <option value="yes">Yes</option>
        <option value="no">No</option>
      </select>
    ) : f.type === "designnumber" && designs.length > 0 ? (
      <DesignNumberSelect name={name} value={value} designs={designs} label={f.label} missing={missing} pickName={name.replace(/^v:([^:]+):.*$/, "dsg:$1")} picked={designPick?.now} saved={designPick?.saved} savedPhotos={designPick?.photos} section={designPick?.section ?? null} ownPhotos={saved?.photos.map((p) => p.id)} />
    ) : f.type === "text" ? (
      // a text box takes several lines: Enter starts a new line and pasted lines stay apart
      <AutoText name={name} defaultValue={value} ariaLabel={withPictures ? f.label : undefined} invalid={missing} />
    ) : f.type === "date" && compact ? (
      // the office form: our own calendar; the master keeps his phone's own date picker
      <DateInput name={name} defaultValue={value} invalid={missing} label={f.label} />
    ) : (
      <input
        name={name}
        type={f.type === "date" ? "date" : f.type === "time" ? "time" : f.type === "phone" ? "tel" : "text"} // a "number" box takes words too (the unit still shows)
        inputMode={f.type === "phone" ? "tel" : undefined}
        defaultValue={value}
        placeholder={["customername", "deliverydate", "ordernumber", "designnumber"].includes(f.type) ? "Filled in from the order" : undefined}
        className={input}
        aria-label={withPictures ? f.label : undefined}
        aria-invalid={missing || undefined}
      />
    );

  return (
    // a field that has pictures gets a soft frame, so the pictures clearly belong to this box
    <div className={`${compact && !side ? "rounded-2xl has-[img]:border has-[img]:border-accent/25 has-[img]:bg-accent-soft/30 has-[img]:p-2.5" : ""} ${withPictures && bigPictures ? "" : rowGrid}`.trim() || undefined}>
      {withPictures && bigPictures ? (
        <div className="space-y-3">
          <label className="block">
            <span className={labelClass}>{label}</span>
            {control}
          </label>
          <div>
            <span className={labelClass}>Pictures</span>
            {saved && !(f.type === "designnumber" && designs.length > 0) && <SavedPictures photos={saved.photos} label={f.label} itemId={saved.itemId} />}
            <PictureInput name={name.replace(/^v:/, "pic:")} pasteInto={[name]} />
          </div>
        </div>
      ) : withPictures ? (
        <>
          <span className={labelClass}>{label}</span>
          {/* the small + sits at the end of the box, in the same row; the pictures sit under the box */}
          <div className={boxCell}>
            <PictureInput name={name.replace(/^v:/, "pic:")} pasteInto={[name]} inline={control} tall={f.type === "longtext"} top={f.type === "designnumber"} />
            {/* a Design number box with the library shows its own saved pictures in one row with the design's (DesignNumberSelect) */}
            {saved && !(f.type === "designnumber" && designs.length > 0) && <SavedPictures photos={saved.photos} label={f.label} itemId={saved.itemId} />}
          </div>
          {afterCell}
        </>
      ) : (
        <>
          <label className={side ? "block sm:contents" : "block"}>
            <span className={labelClass}>{label}</span>
            {side ? <span className={`block ${boxCell}`}>{control}</span> : control}
          </label>
          {afterCell}
          {/* any text or number box keeps a picture pasted into it, shown right under that box */}
          {compact && (f.type === "text" || f.type === "longtext" || f.type === "number") && !pictureNote && (
            <div className={right}>
              {saved && <SavedPictures photos={saved.photos} label={f.label} itemId={saved.itemId} />}
              <PictureInput name={name.replace(/^v:/, "pic:")} pasteInto={[name]} pasteOnly />
            </div>
          )}
        </>
      )}
      {missing && (
        <p role="alert" className={`mt-1 flex items-center gap-1.5 text-sm font-medium text-bad ${right ?? ""}`}>
          <Icon name="alert" className="h-4 w-4 shrink-0" />
          Please fill in {f.label}
        </p>
      )}
    </div>
  );
}
