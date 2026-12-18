"use client";

import { useRef, useState } from "react";
import { checkDesignNumberAction } from "@/app/admin/design-actions";

/**
 * The form of a design (add or change). Before it is sent, the design number is checked on the server, so a number
 * that is already in the list shows its message here and nothing typed or chosen is lost.
 */
export function DesignForm({ action, ownId, className, children }: { action: (f: FormData) => void | Promise<void>; ownId?: number; className?: string; children: React.ReactNode }) {
  const [error, setError] = useState("");
  const checked = useRef(false); // the number was just checked: let this send through
  const busy = useRef(false);

  return (
    <form
      action={action}
      className={className}
      onSubmit={(e) => {
        if (checked.current) {
          checked.current = false;
          return;
        }
        e.preventDefault();
        if (busy.current) return; // a second press while the first is being checked
        busy.current = true;
        const form = e.currentTarget;
        const by = (e.nativeEvent as SubmitEvent).submitter;
        const name = String(new FormData(form).get("name") ?? "");
        checkDesignNumberAction(name, ownId)
          .catch(() => "Could not check the design number. Try again.")
          .then((problem) => {
            busy.current = false;
            setError(problem);
            if (problem) return;
            checked.current = true;
            form.requestSubmit(by instanceof HTMLElement ? by : undefined);
          });
      }}
    >
      {error && (
        <p role="alert" className="alert alert-error m-4 mb-0 text-base font-medium">
          {error}
        </p>
      )}
      {children}
    </form>
  );
}
