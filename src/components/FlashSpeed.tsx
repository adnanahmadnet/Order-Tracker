"use client";

import { useEffect, useState } from "react";

/**
 * The flashing speed as a bar: left is slow, right is fast. Moving it changes the flashing on this page at once
 * (the sample cards); the Save button of the form keeps it. The form gets the seconds one flash takes.
 */
export function FlashSpeed({ seconds, min, max, step }: { seconds: number; min: number; max: number; step: number }) {
  const [value, setValue] = useState(seconds);

  // while this page is open the bar's speed wins over the saved one (see .heat-flash in globals.css)
  useEffect(() => {
    document.documentElement.style.setProperty("--heat-speed-live", `${value}s`);
    return () => {
      document.documentElement.style.removeProperty("--heat-speed-live");
    };
  }, [value]);

  return (
    <div className="space-y-1">
      <input type="hidden" name="flashSeconds" value={value} />
      <input
        type="range"
        aria-label="Flashing speed"
        aria-valuetext={`One flash every ${value} second${value === 1 ? "" : "s"}`}
        min={min}
        max={max}
        step={step}
        value={max + min - value} // the bar grows to the right as the flashing gets faster
        onChange={(e) => setValue(max + min - Number(e.target.value))}
        className="range range-primary w-full"
      />
      <div className="flex justify-between text-sm text-muted">
        <span>Slow</span>
        <span>
          One flash every {value} second{value === 1 ? "" : "s"}
        </span>
        <span>Fast</span>
      </div>
    </div>
  );
}
