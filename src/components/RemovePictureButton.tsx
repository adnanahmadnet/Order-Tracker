"use client";

import { useState } from "react";
import { Icon } from "./Icon";

/** The cross on a saved picture. It asks first, on the picture itself: Yes sends the form around it. */
export function RemovePictureButton() {
  const [ask, setAsk] = useState(false);
  if (!ask) {
    return (
      <button type="button" onClick={() => setAsk(true)} aria-label="Remove this picture" className="absolute right-2 top-2 grid h-8 w-8 place-items-center rounded-full bg-ink/80 text-white hover:bg-bad">
        <Icon name="close" className="h-4 w-4 !text-white" />
      </button>
    );
  }
  return (
    <div className="absolute inset-0 grid place-items-center rounded-xl bg-ink/75 p-2 text-center text-white">
      <div className="space-y-2">
        <p className="text-base font-medium">Remove it?</p>
        <div className="flex flex-wrap justify-center gap-2">
          <button className="min-h-9 rounded-full bg-bad px-3 text-sm font-medium text-white">Yes</button>
          <button type="button" onClick={() => setAsk(false)} className="min-h-9 rounded-full bg-white px-3 text-sm font-medium text-ink">
            No
          </button>
        </div>
      </div>
    </div>
  );
}
