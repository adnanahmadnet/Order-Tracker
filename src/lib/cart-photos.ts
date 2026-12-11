import { getSetting, setSetting } from "./settings";

const KEY = "cart_photo_rules";

/** Which shipment photos the master must add before he can send (set by the office on Settings; both optional by default). */
export type CartPhotoRules = { bill: boolean; pack: boolean };

export function cartPhotoRules(): CartPhotoRules {
  try {
    const v = JSON.parse(getSetting(KEY) || "{}");
    return { bill: v?.bill === true, pack: v?.pack === true };
  } catch {
    return { bill: false, pack: false };
  }
}

export function saveCartPhotoRules(rules: CartPhotoRules): CartPhotoRules {
  const clean = { bill: rules.bill === true, pack: rules.pack === true };
  setSetting(KEY, clean.bill || clean.pack ? JSON.stringify(clean) : "");
  return clean;
}
