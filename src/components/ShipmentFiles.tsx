"use client";

import { useRef, useState, useTransition } from "react";
import { addShipmentFilesAction, deleteShipmentFileAction, renameShipmentFileAction, type FilesResult } from "@/app/admin/shipments/actions";
import { Icon } from "./Icon";
import { input } from "./ui";

export type FileTile = { id: number; name: string; kind: "image" | "pdf" };
type Doing = { kind: "rename"; id: number } | { kind: "delete"; id: number } | null;

const round = "grid h-9 w-9 shrink-0 place-items-center rounded-full";

/**
 * The office's own files on a shipment: an "Add files" button (pictures and PDFs, several at once), and each file with
 * Open, a pencil to rename it and a bin to delete it (asked first). Every change is saved at once.
 */
export function ShipmentFiles({ shipmentId, files }: { shipmentId: number; files: FileTile[] }) {
  const pick = useRef<HTMLInputElement>(null);
  const [doing, setDoing] = useState<Doing>(null);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, start] = useTransition();

  const run = (work: () => Promise<FilesResult>, after?: () => void) =>
    start(async () => {
      let result: FilesResult;
      try {
        result = await work();
      } catch {
        result = { error: "Could not save. Try again." }; // the connection dropped, or the files were too big to send
      }
      setError(result.error ?? "");
      if (!result.error) after?.();
    });

  const add = (list: FileList | null) => {
    if (!list || list.length === 0) return;
    const data = new FormData();
    data.set("shipmentId", String(shipmentId));
    for (const file of Array.from(list)) data.append("files", file);
    run(() => addShipmentFilesAction(data));
    if (pick.current) pick.current.value = ""; // the same file can be chosen again
  };
  const close = () => {
    setDoing(null);
    setName("");
  };

  return (
    <div className="border-b border-rule px-4 py-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold uppercase tracking-wide text-muted">
          Your files {files.length > 0 && <span className="ms-1 rounded-full bg-paper-3 px-2 py-0.5 font-medium normal-case tracking-normal text-ink-2">{files.length}</span>}
        </p>
        <input ref={pick} type="file" accept="image/*,application/pdf" multiple className="hidden" onChange={(e) => add(e.target.files)} />
        <button type="button" disabled={busy} onClick={() => pick.current?.click()} className="inline-flex min-h-10 items-center gap-2 rounded-full bg-accent-soft px-4 text-base font-medium text-accent-deep hover:brightness-95 disabled:opacity-60">
          <Icon name={busy ? "clock" : "plus"} className="h-4 w-4" /> {busy ? "Saving..." : "Add files"}
        </button>
      </div>

      {error && (
        <p role="alert" className="mt-2 rounded-xl bg-bad-soft px-3 py-2 text-base font-medium text-bad">
          {error}
        </p>
      )}

      {files.length === 0 ? (
        <p className="mt-1 text-sm text-muted">Add the bill or any paper for this shipment: pictures or PDFs. Only the office sees them.</p>
      ) : (
        <ul className="mt-3 grid grid-cols-1 gap-2 lg:grid-cols-2">
          {files.map((f) => {
            const url = `/api/admin/shipment-files/${f.id}`;
            return (
              <li key={f.id} className="rounded-xl border border-rule bg-paper-2 p-2">
                {doing?.kind === "rename" && doing.id === f.id ? (
                  <div className="flex items-center gap-1.5">
                    <input
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") run(() => renameShipmentFileAction(f.id, name), close);
                        if (e.key === "Escape") close();
                      }}
                      maxLength={80}
                      aria-label={`New name for ${f.name}`}
                      autoFocus
                      className={`${input} min-w-0 flex-1`}
                    />
                    <button type="button" disabled={busy} onClick={() => run(() => renameShipmentFileAction(f.id, name), close)} aria-label="Save the new name" className={`${round} bg-ink text-white disabled:opacity-50`}>
                      <Icon name="check" className="h-4 w-4 !text-white" />
                    </button>
                    <button type="button" onClick={close} aria-label="Cancel" className={`${round} border border-rule-2 bg-white`}>
                      <Icon name="close" className="h-4 w-4" />
                    </button>
                  </div>
                ) : doing?.kind === "delete" && doing.id === f.id ? (
                  <div className="flex items-center gap-1.5 rounded-lg bg-bad-soft p-1.5">
                    <p className="min-w-0 flex-1 break-words text-sm font-medium">Delete {f.name}?</p>
                    <button type="button" disabled={busy} onClick={() => run(() => deleteShipmentFileAction(f.id), close)} className="min-h-9 rounded-full bg-bad px-3 text-sm font-medium text-white disabled:opacity-50">
                      Yes
                    </button>
                    <button type="button" onClick={close} className="min-h-9 rounded-full bg-white px-3 text-sm font-medium text-ink">
                      No
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <a href={url} target="_blank" rel="noreferrer" title="Open" className="flex min-w-0 flex-1 items-center gap-2.5">
                      {f.kind === "image" ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={`${url}?thumb=1`} alt="" loading="lazy" className="h-12 w-12 shrink-0 rounded-lg border border-rule object-cover" />
                      ) : (
                        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-lg bg-bad-soft text-xs font-bold text-bad">PDF</span>
                      )}
                      <span className="min-w-0">
                        <bdi className="block truncate text-base font-medium">{f.name}</bdi>
                        <span className="block text-sm text-muted">{f.kind === "pdf" ? "PDF" : "Picture"}</span>
                      </span>
                    </a>
                    <a href={`${url}?download=1`} download aria-label={`Download ${f.name}`} title="Download" className={`${round} text-muted hover:bg-paper-3`}>
                      <Icon name="download" className="h-4 w-4" />
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        setDoing({ kind: "rename", id: f.id });
                        setName(f.name);
                        setError("");
                      }}
                      aria-label={`Rename ${f.name}`}
                      title="Rename"
                      className={`${round} text-muted hover:bg-paper-3`}
                    >
                      <Icon name="pencil" className="h-4 w-4" />
                    </button>
                    <button type="button" onClick={() => setDoing({ kind: "delete", id: f.id })} aria-label={`Delete ${f.name}`} title="Delete" className={`${round} text-muted hover:bg-bad-soft`}>
                      <Icon name="trash" className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
