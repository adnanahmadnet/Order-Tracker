"use client";

import imageCompression from "browser-image-compression";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { completeStageAction } from "@/app/m/actions";
import { Icon } from "./Icon";
import { btnPrimary, btnSecondary } from "./ui";

/**
 * "Mark complete" on My pending work. When the office asked for a photo on the step and none counts yet (`askPhoto`),
 * a pop-up asks first: take the photo (it is sent, then the step is finished; a photo the office must approve is only
 * sent and waits). Only when the photo is optional can he finish without one; a photo the office made a must is still
 * needed (the server refuses the step without it). Otherwise the button finishes the step at once.
 */
export function CompleteStep({
  token,
  orderId,
  itemId,
  stageKey,
  title,
  askPhoto,
  mustPhoto,
  needsApproval,
}: {
  token: string;
  orderId: number;
  itemId: number;
  stageKey: string;
  title: string; // "Sherwani: Cutting", shown in the pop-up so he knows which step it is
  askPhoto: boolean;
  mustPhoto: boolean; // the office made the photo a must: no "Finish without a photo"
  needsApproval: boolean; // the office approves the photo before the step can be finished with it
}) {
  const router = useRouter();
  const form = useRef<HTMLFormElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<"idle" | "working" | "error">("idle");
  const [message, setMessage] = useState("");

  const finish = () => form.current?.requestSubmit();

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setState("working");
    try {
      setMessage("Preparing...");
      const small = await imageCompression(file, { maxSizeMB: 0.4, maxWidthOrHeight: 1600, useWebWorker: true });
      setMessage("Sending...");
      const body = new FormData();
      body.set("itemId", String(itemId));
      body.set("stageKey", stageKey);
      body.set("file", small, "photo.jpg");
      const res = await fetch(`/api/m/${token}/photos`, { method: "POST", body });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Upload failed. Please try again.");
      if (needsApproval) {
        // the office looks at it first: the line then says "Waiting for approval"
        dialog.current?.close();
        setState("idle");
        router.refresh();
      } else {
        finish();
      }
    } catch (err) {
      setState("error");
      setMessage(err instanceof Error ? err.message : "Upload failed. Please try again.");
    } finally {
      if (camera.current) camera.current.value = "";
    }
  }

  const working = state === "working";
  return (
    <>
      <form ref={form} action={completeStageAction} className="shrink-0">
        <input type="hidden" name="token" value={token} />
        <input type="hidden" name="orderId" value={orderId} />
        <input type="hidden" name="itemId" value={itemId} />
        <input type="hidden" name="stageKey" value={stageKey} />
        <input type="hidden" name="from" value="pending" />
        <button
          type={askPhoto ? "button" : "submit"}
          onClick={askPhoto ? () => dialog.current?.showModal() : undefined}
          className={`${btnPrimary} step-btn gap-2`}
        >
          <Icon name="check" className="h-5 w-5" /> Mark complete
        </button>
      </form>

      {askPhoto && (
        <dialog
          ref={dialog}
          onCancel={(e) => working && e.preventDefault()}
          className="m-auto w-[min(92vw,24rem)] rounded-2xl border border-rule-2 bg-white p-5 text-ink shadow-xl backdrop:bg-black/50"
        >
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              <Icon name="photos" className="h-9 w-9 shrink-0" />
              <div className="min-w-0 flex-1">
                <h2 className="text-xl font-medium leading-snug">Take a photo of the work?</h2>
                <p className="break-words text-base text-muted">{title}</p>
                {mustPhoto && <p className="text-base font-medium">Add a photo to finish this step.</p>}
              </div>
            </div>
            <input ref={camera} type="file" accept="image/*" capture="environment" onChange={onPick} className="hidden" />
            <button type="button" disabled={working} onClick={() => camera.current?.click()} className={`${btnPrimary} w-full gap-2`}>
              <Icon name="photos" className="h-5 w-5" /> {working ? message : "Take photo"}
            </button>
            {!mustPhoto && (
              <button type="button" disabled={working} onClick={finish} className={`${btnSecondary} w-full`}>
                Finish without a photo
              </button>
            )}
            {state === "error" && <p role="alert" className="text-base font-medium text-thread">{message}</p>}
            <button type="button" disabled={working} onClick={() => dialog.current?.close()} className="link mx-auto flex min-h-12 items-center text-base font-medium">
              Not now
            </button>
          </div>
        </dialog>
      )}
    </>
  );
}
