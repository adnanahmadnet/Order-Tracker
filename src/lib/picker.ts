import type { CategoryPicker } from "@/components/OrderEditor";
import { pickerGroups, templateForItem } from "./templates";

/** The items a new customer can be given, with their fields (used by New customer and the Front desk form). */
export function newCustomerPicker(initial: Record<number, number> = {}): CategoryPicker {
  const groups = pickerGroups();
  const templates: CategoryPicker["templates"] = {};
  for (const g of groups) {
    for (const it of g.items) {
      const tpl = templateForItem(it.templateId);
      if (tpl) templates[it.templateId] = { name: tpl.snapshot.templateName, colour: tpl.snapshot.colour, fields: tpl.snapshot.fields };
    }
  }
  return { groups, templates, initial };
}
