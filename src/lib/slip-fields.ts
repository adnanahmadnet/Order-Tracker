// Which fields go on the tailor slip. Plain data only (no database), so the item builder in the browser can use it too.

/** Field types that never go on the tailor slip: pictures, text on the form, the automatic fields (dates!) and a builder group. */
const NEVER = new Set(["picture", "heading", "note", "customername", "ordernumber", "designnumber", "deliverydate", "group"]);

/** Can this kind of field be put on the tailor slip at all? */
export const slipEligible = (type: string) => !NEVER.has(type);

/**
 * For each field, whether it sits under a Measurements heading (a heading, or a builder group, whose name contains
 * "measure"). That is the default for "On tailor slip" when the office has not switched it.
 */
export function underMeasurements(fields: { type: string; label: string }[]): boolean[] {
  let inMeasure = false;
  return fields.map((f) => {
    if (f.type === "heading" || f.type === "group") {
      inMeasure = /measure/i.test(f.label);
      return false;
    }
    return inMeasure;
  });
}

/**
 * The fields without their "On tailor slip" switch: used to tell a real form change from a printout-only change, which
 * reaches customers in progress quietly (the master has nothing new to look at).
 */
export const withoutSlip = <T extends { slip?: boolean; contract?: boolean; check?: boolean }>(fields: T[]) =>
  fields.map((f) => {
    // the "Show on contract" switch is the same kind of change: the master has nothing new to look at
    // and so is the "Check when it arrives" switch: only the receiving employee looks at it
    const { slip, contract, check, ...rest } = f;
    void slip;
    void contract;
    void check;
    return rest;
  });

/** Can this kind of field be on the contract the customer reviews? Everything that holds an answer or a picture, */
// Never: the automatic boxes. The delivery date box holds the KARIGAR due date, which a customer must not see; the name and
// order number are already at the top of the contract.
export const contractEligible = (type: string) => !["heading", "note", "group", "deliverydate", "customername", "ordernumber"].includes(type);

/** Can this box be checked when the item arrives at the shop? Anything that holds a typed answer (not pictures, headings or the automatic boxes). */
export const checkEligible = (type: string) =>
  !["heading", "note", "group", "picture", "designnumber", "deliverydate", "customername", "ordernumber"].includes(type);

/** Is this box checked when the item arrives? Only when the office switched it on. */
export const onCheck = (f: { type: string; check?: boolean }) => checkEligible(f.type) && f.check === true;

/** Is this field shown on the customer's contract? On unless the office switched it off. */
export const onContract = (f: { type: string; contract?: boolean }) => contractEligible(f.type) && f.contract !== false;

/** Is this field printed on the tailor slip? Its own switch wins; without one, it is when under a Measurements heading. */
export const onSlip = (f: { type: string; slip?: boolean }, under: boolean) => slipEligible(f.type) && (f.slip ?? under);
