"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { signContractAction, type ReviewState } from "@/app/review/actions";
import { Icon } from "./Icon";
import { Notice } from "./ui";

const THANKS_SECONDS = 8;
const LOOK_SECONDS = 10;

/**
 * The end of the review page: the sentence the customer agrees to, a box to sign in with a finger (or mouse), Clear and
 * Confirm. After Confirm a "Thank you" shows, then the page looks again for the next contract.
 */
export function SignBox({ token, orderId, hash, confirmText }: { token: string; orderId: number; hash: string; confirmText: string }) {
  const router = useRouter();
  const [state, action, pending] = useActionState<ReviewState, FormData>(signContractAction, { done: 0 });
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  // the drawing as a PNG address; kept in state (not written into the hidden box by hand: React puts a hidden box back
  // to its first value whenever the page is drawn again, and the signature was lost)
  const [signature, setSignature] = useState("");
  const signed = signature !== "";

  // the canvas has as many pixels as the screen shows, so the line is sharp on a tablet
  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const ratio = Math.max(1, window.devicePixelRatio || 1);
    c.width = Math.round(c.clientWidth * ratio);
    c.height = Math.round(c.clientHeight * ratio);
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.scale(ratio, ratio);
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#111827";
  }, []);

  // The page stays open all day: while nothing is signed it looks every few seconds for changed details (the box keeps
  // what was drawn unless the contract changed); after Confirm the thanks stay a while, then it looks for the next one.
  useEffect(() => {
    if (state.done === 0) {
      const timer = setInterval(() => router.refresh(), LOOK_SECONDS * 1000);
      return () => clearInterval(timer);
    }
    const t = setTimeout(() => router.refresh(), THANKS_SECONDS * 1000);
    return () => clearTimeout(t);
  }, [state.done, router]);

  const at = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top] as const;
  };
  function down(e: React.PointerEvent<HTMLCanvasElement>) {
    const ctx = e.currentTarget.getContext("2d");
    if (!ctx) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drawing.current = true;
    const [x, y] = at(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 0.1, y + 0.1); // a tap leaves a dot
    ctx.stroke();
  }
  function move(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawing.current) return;
    const ctx = e.currentTarget.getContext("2d");
    if (!ctx) return;
    const [x, y] = at(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  }
  function up() {
    if (!drawing.current) return;
    drawing.current = false;
    if (canvas.current) setSignature(canvas.current.toDataURL("image/png"));
  }
  function clear() {
    const c = canvas.current;
    const ctx = c?.getContext("2d");
    if (c && ctx) ctx.clearRect(0, 0, c.width, c.height);
    setSignature("");
  }

  if (state.done > 0) {
    return (
      <div className="space-y-4 border-t border-rule pt-8 text-center">
        <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-ok-soft text-ok">
          <Icon name="check" className="h-10 w-10" />
        </span>
        <p className="text-3xl font-medium">Thank you.</p>
        <p className="text-xl text-muted">Your order is confirmed.</p>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-4 border-t border-rule pt-6">
      <input type="hidden" name="token" value={token} />
      <input type="hidden" name="orderId" value={orderId} />
      <input type="hidden" name="hash" value={hash} />
      <input type="hidden" name="signature" value={signature} readOnly />
      {state.error && <Notice tone="error">{state.error}</Notice>}
      <p className="text-xl font-medium">{confirmText}</p>
      <div>
        <div className="mb-1.5 flex items-center justify-between gap-3">
          <span className="text-base font-medium">Customer signature</span>
          <button type="button" onClick={clear} disabled={!signed} className="btn btn-quiet h-auto min-h-11 px-5 text-base disabled:opacity-40">
            Clear
          </button>
        </div>
        <canvas
          ref={canvas}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          aria-label="Signature box"
          className="block h-48 w-full touch-none rounded-2xl border-2 border-dashed border-rule bg-white"
        />
      </div>
      <button disabled={pending || !signed} className="btn btn-primary h-auto min-h-16 w-full text-2xl disabled:opacity-50">
        {pending ? "Saving..." : "Confirm"}
      </button>
    </form>
  );
}
