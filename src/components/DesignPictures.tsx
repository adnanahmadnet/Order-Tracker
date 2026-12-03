import { referencePhotos } from "@/lib/stages";

/**
 * At the end of an item for the master: "Design number pictures" (copied from a design of the library, 4 Dec 2026 client
 * request: it was called Reference pictures) and "Reference pictures" (the item's Reference picture field), as small
 * pictures. Tap one to open it full size.
 */
/** `only` shows one of the two blocks: the design's pictures sit under Measurements, the Reference pictures at the end of the item. */
/** `boxKeys`: the Design number boxes; pictures added under them show with the design's pictures. */
export function DesignPictures({ token, itemId, fieldKeys, only, boxKeys = [] }: { token: string; itemId: number; fieldKeys: string[]; only?: "design" | "reference"; boxKeys?: string[] }) {
  const all = referencePhotos(itemId);
  const design = all.filter((r) => r.fromDesignId !== null || boxKeys.includes(r.fieldKey ?? ""));
  const reference = all.filter((r) => r.fromDesignId === null && fieldKeys.includes(r.fieldKey ?? ""));
  return (
    <>
      {only !== "reference" && <PictureGrid token={token} title="Design number pictures" pics={design} />}
      {only !== "design" && <PictureGrid token={token} title="Reference pictures" pics={reference} />}
    </>
  );
}

function PictureGrid({ token, title, pics }: { token: string; title: string; pics: { id: number }[] }) {
  if (pics.length === 0) return null;
  const img = (id: number, thumb = false) => `/api/m/${token}/photos/${id}${thumb ? "?thumb=1" : ""}`;
  return (
    <section className="space-y-2">
      <h3 className="flex items-center gap-2 text-xl font-medium">
        <span aria-hidden className="inline-block h-6 w-1.5 rounded-full bg-accent" />
        {title}
      </h3>
      <div className="grid grid-cols-3 gap-2">
        {pics.map((r) => (
          <a
            key={r.id}
            href={img(r.id)}
            target="_blank"
            rel="noreferrer"
            className="block aspect-square overflow-hidden rounded-2xl border border-rule bg-paper-3"
            aria-label={`Open the picture full size, ${title}`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={img(r.id, true)} alt={title} className="h-full w-full object-cover" />
          </a>
        ))}
      </div>
      <p className="text-base text-muted">Tap a picture to see it big.</p>
    </section>
  );
}

/** The pictures attached under one field (for example Embroidery details), as small pictures to tap and open full size. */
export function FieldPictures({ token, itemId, fieldKey, label }: { token: string; itemId: number; fieldKey: string; label: string }) {
  const pics = referencePhotos(itemId).filter((r) => r.fieldKey === fieldKey);
  if (pics.length === 0) return null;
  return (
    <div className="mt-2 grid grid-cols-3 gap-2">
      {pics.map((r) => (
        <a key={r.id} href={`/api/m/${token}/photos/${r.id}`} target="_blank" rel="noreferrer" className="block aspect-square overflow-hidden rounded-2xl border border-rule bg-paper-3" aria-label={`Open the picture of ${label} full size`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/api/m/${token}/photos/${r.id}?thumb=1`} alt={label} className="h-full w-full object-cover" />
        </a>
      ))}
    </div>
  );
}
