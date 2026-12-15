import { Document, Image, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import sharp from "sharp";
import { DEFAULT_SIZES, printPx } from "./picture-sizes";
import { gridRows, layoutDetails, photoHeightMm, slipExtras, slipItemTitle, type PrintData, type SheetItem } from "./print";
import { getPhoto } from "./stages";
import { get } from "./storage";

const MM = 2.835; // points per millimetre
const GREY = "#8a8a8a";
const s = StyleSheet.create({
  page: { padding: 28, fontFamily: "Helvetica", fontSize: 13 },
  head: { borderWidth: 1.5, borderColor: "#000", marginBottom: 14 },
  headTop: { flexDirection: "row" },
  headLeft: { flex: 1, padding: 8 },
  headRight: { width: 150, padding: 8, borderLeftWidth: 1.5, borderLeftColor: "#000", alignItems: "flex-end" },
  small: { fontSize: 10, letterSpacing: 1, textTransform: "uppercase" },
  customer: { fontSize: 18, fontFamily: "Helvetica-Bold", marginTop: 1 },
  due: { fontSize: 14, fontFamily: "Helvetica-Bold", marginTop: 1, textAlign: "right" },
  title: { fontSize: 24, fontFamily: "Helvetica-Bold", paddingHorizontal: 8, paddingVertical: 6, borderTopWidth: 1.5, borderTopColor: "#000" },
  item: { marginBottom: 16 },
  itemLabel: { fontSize: 15, fontFamily: "Helvetica-Bold", borderBottomWidth: 1.5, borderBottomColor: "#000", paddingBottom: 3, marginBottom: 2 },
  headingLine: { fontFamily: "Helvetica-Bold", fontSize: 11, letterSpacing: 1, textTransform: "uppercase", marginTop: 12, marginBottom: 2, borderBottomWidth: 1.5, borderBottomColor: "#000", paddingBottom: 2 },
  note: { fontSize: 11, fontStyle: "italic", paddingVertical: 3, borderBottomWidth: 0.5, borderBottomColor: GREY },
  row: { paddingVertical: 4, borderBottomWidth: 0.5, borderBottomColor: GREY },
  rowLine: { flexDirection: "row" },
  rowLabel: { width: "34%", fontFamily: "Helvetica-Bold", paddingRight: 8 },
  rowValue: { flex: 1 },
  bold: { fontFamily: "Helvetica-Bold" },
  grid: { marginTop: 4, borderTopWidth: 1, borderLeftWidth: 1, borderColor: "#000" },
  gridRow: { flexDirection: "row" },
  cell: { width: "33.33%", flexShrink: 0, paddingVertical: 4, paddingHorizontal: 6, borderRightWidth: 1, borderBottomWidth: 1, borderColor: "#000" },
  cellLabel: { fontSize: 10 },
  cellValue: { fontSize: 15, fontFamily: "Helvetica-Bold" },
  cellNote: { fontSize: 9, textTransform: "uppercase" },
  photos: { flexDirection: "row", flexWrap: "wrap", marginTop: 4, alignSelf: "stretch" },
  cutLine: { marginTop: 14, paddingTop: 2, borderTopWidth: 1.5, borderTopStyle: "dashed", borderTopColor: "#000", textAlign: "center", fontSize: 7, letterSpacing: 1.5, textTransform: "uppercase" },
  slipTitle: { flexDirection: "row", justifyContent: "space-between", marginTop: 6, fontSize: 10 },
  slipTitleLeft: { flexDirection: "row", flexWrap: "wrap", flex: 1 },
  slipGrid: { marginTop: 10 },
  slipRow: { flexDirection: "row", marginBottom: 10 },
  slipCell: { flexShrink: 0, paddingHorizontal: 3, alignItems: "center" },
  slipLabel: { fontSize: 11, textDecoration: "underline", textAlign: "center" },
  slipValue: { fontSize: 13, textAlign: "center", marginTop: 2, borderBottomWidth: 1, borderBottomColor: "#000", alignSelf: "stretch" },
  slipCellNote: { fontSize: 8, textTransform: "uppercase", textAlign: "center" },
  karigarTitle: { fontSize: 14, textAlign: "center", marginTop: 6, fontFamily: "Helvetica-Bold" },
  karigarValue: { fontSize: 14, textAlign: "center", marginTop: 3 },
  slipNote: { fontSize: 12, marginTop: 6, paddingTop: 4, borderTopWidth: 0.5, borderTopColor: "#000" },
  slipNoteLabel: { fontFamily: "Helvetica-Bold", fontSize: 10, textTransform: "uppercase", letterSpacing: 0.5, marginBottom: 1 },
  galleryHead: { fontFamily: "Helvetica-Bold", fontSize: 11, letterSpacing: 1, textTransform: "uppercase", marginTop: 12, borderBottomWidth: 1.5, borderBottomColor: "#000", paddingBottom: 2 },
  notes: { marginTop: 10, paddingTop: 6, borderTopWidth: 1.5, borderTopColor: "#000" },
});

/**
 * JPEG for a stored photo (react-pdf does not read WebP), with `px` on its long side: enough for the height it is
 * printed at (printPx), so a bigger printed picture gets more pixels and stays as sharp on paper. It was 700 px for
 * every picture until 8 Dec 2026, which printed blurred. A picture stored smaller is not enlarged.
 */
export async function jpeg(photoId: number, px: number): Promise<Buffer | null> {
  const p = getPhoto(photoId);
  const data = p ? await get(p.fileKey) : null;
  return data ? sharp(data).resize({ width: px, height: px, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 82 }).toBuffer() : null;
}

/** The same pages as the on-screen print view, as one PDF file. */
/** The order as a PDF. `only: "slips"` makes just the Tailor slips page(s) (the "Download tailor slips" button). */
export async function renderOrderPdf(data: PrintData, opts: { only?: "slips" } = {}): Promise<Buffer> {
  const sz = data.sizes ?? DEFAULT_SIZES; // the office's picture sizes
  // the height (mm) each picture is printed at, so each gets the pixels that height needs
  const printedMm = new Map<number, number>();
  const printed = (ids: number[] | undefined, mm: number) => ids?.forEach((id) => printedMm.set(id, Math.max(printedMm.get(id) ?? 0, mm)));
  for (const sheet of data.sheets) {
    for (const item of sheet.items) {
      printed(item.photoIds, photoHeightMm(sheet, sz.other));
      printed(item.refPhotoIds, sz.ref);
      for (const d of item.details) printed(d.photoIds, sz.field);
    }
  }
  const images = new Map<number, Buffer>();
  for (const [id, mm] of printedMm) {
    const b = await jpeg(id, printPx(mm));
    if (b) images.set(id, b);
  }
  // inBox: a picture inside a measurement box is never wider than the box (and never taller than twice `mm`)
  // (in a box the pictures sit side by side, sharing the box width, like the print view)
  const pics = (ids: number[], mm: number, inBox = false) => {
    const shown = ids.filter((id) => images.has(id));
    const share = Math.floor(96 / Math.max(shown.length, 1));
    return (
      <View style={s.photos}>
        {shown.map((id) => (
          // eslint-disable-next-line jsx-a11y/alt-text
          <Image
            key={id}
            src={{ data: images.get(id)!, format: "jpg" }}
            style={inBox ? { width: `${share}%`, height: mm * MM, objectFit: "contain", objectPositionX: 0, marginRight: 2, marginBottom: 4 } : { height: mm * MM, maxWidth: "100%", objectFit: "contain", objectPositionX: 0, marginRight: 6, marginBottom: 6 }}
          />
        ))}
      </View>
    );
  };

  // `fixed`: repeated at the top of every page, also when an item type runs on to a second page (by request 14 Nov 2026)
  const head = (title: string, design: string | null | undefined = data.designNumber) => (
    <View style={s.head} fixed>
      <View style={s.headTop}>
        <View style={s.headLeft}>
          <Text style={s.small}>Order #{data.orderNumber}</Text>
          <Text style={s.customer}>{data.customerName}</Text>
          {design ? <Text>Design: {design}</Text> : null}
        </View>
        <View style={s.headRight}>
          <Text style={s.small}>Due date</Text>
          <Text style={s.due}>{data.dueLabel}</Text>
        </View>
      </View>
      <Text style={s.title}>{title}</Text>
    </View>
  );
  const notes = data.notes ? (
    <View style={s.notes}>
      <Text style={[s.small, s.bold]}>Notes</Text>
      <Text>{data.notes}</Text>
    </View>
  ) : null;

  // one tailor slip: the tailor's own sheet, "Customer Name X   Item Measurements", then names (underlined) with the
  // value under a line and a small note. Kept in one piece.
  const tailorSlip = (item: SheetItem, key: string) =>
    item.slip ? (
      <View key={key} wrap={false}>
        <Text style={s.cutLine}>Cut here - tailor slip</Text>
        <View style={s.slipTitle}>
          <View style={s.slipTitleLeft}>
            <Text style={{ marginRight: 24, fontFamily: "Helvetica-Bold" }}>Customer Name: {data.customerName}</Text>
            <Text style={{ marginRight: 24, fontFamily: "Helvetica-Bold" }}>{slipItemTitle(item.label, item.slip.head)}</Text>
            {slipExtras(item.slip.head).map((t) => (
              <Text key={t} style={{ marginRight: 24 }}>
                {t}
              </Text>
            ))}
          </View>
          <Text style={{ fontFamily: "Helvetica-Bold" }}>Order #{data.orderNumber}</Text>
        </View>
        <View style={s.slipGrid}>
          {gridRows(item.slip.cells, item.slip.cols).map((row, r) => (
            <View key={r} style={s.slipRow}>
              {row.map((c, k) => (
                <View key={`${c.label}-${k}`} style={[s.slipCell, { width: `${100 / item.slip!.cols}%` }]}>
                  <Text style={s.slipLabel}>{c.label}</Text>
                  <Text style={s.slipValue}>{c.value}</Text>
                  {c.note ? <Text style={s.slipCellNote}>{c.note}</Text> : null}
                </View>
              ))}
            </View>
          ))}
        </View>
        {item.slip.notes.map((t, k) => (
          <View key={k} style={s.slipNote} wrap={false}>
            {item.slip!.noteLabels?.[k] ? <Text style={s.slipNoteLabel}>{item.slip!.noteLabels[k]}</Text> : null}
            <Text>{t}</Text>
          </View>
        ))}
      </View>
    ) : null;
  // every item's tailor slip, collected at the end of the PDF (by request 14 Nov 2026), so they are cut from one sheet
  const slipItems = data.sheets.flatMap((sh) => sh.items.filter((i) => i.slip));
  const slipsPage = slipItems.length ? (
    <Page key="tailor-slips" size="A4" style={s.page}>
      {head("Tailor slips")}
      {slipItems.map((item, k) => tailorSlip(item, `slip-${k}`))}
    </Page>
  ) : null;

  const pages =
    data.sheets.length === 0
      ? [
          <Page key="empty" size="A4" style={s.page}>
            {head("Order")}
            {notes}
          </Page>,
        ]
      : data.sheets.map((sheet) => {
          const h = photoHeightMm(sheet, sz.other);
          return (
            <Page key={sheet.key} size="A4" style={s.page}>
              {head(sheet.title, sheet.design ?? null)}
              {sheet.items.map((item, k) => (
                <View key={`${item.label}-${k}`} style={s.item}>
                  {sheet.items.length > 1 || item.label !== sheet.title ? <Text style={s.itemLabel}>{item.label}</Text> : null}
                  {layoutDetails(item.details, item.measures).map((b, i) =>
                    b.type === "heading" ? (
                      <Text key={i} style={s.headingLine} minPresenceAhead={80}>
                        {b.label}
                      </Text>
                    ) : b.type === "note" ? (
                      <Text key={i} style={s.note}>
                        {b.label}
                      </Text>
                    ) : b.type === "grid" ? (
                      <View key={i} style={s.grid}>
                        {Array.from({ length: Math.ceil(b.cells.length / 3) }, (_, r) => (
                          <View key={r} style={s.gridRow} wrap={false}>
                            {Array.from({ length: 3 }, (_, k) => {
                              const c = b.cells[r * 3 + k];
                              return (
                                <View key={k} style={s.cell}>
                                  {c ? <Text style={s.cellLabel}>{c.label}</Text> : null}
                                  {c ? <Text style={s.cellValue}>{c.value}</Text> : null}
                                  {c?.note ? <Text style={s.cellNote}>{c.note}</Text> : null}
                                  {c?.photoIds && c.photoIds.length > 0 ? pics(c.photoIds, sz.box, true) : null}
                                </View>
                              );
                            })}
                          </View>
                        ))}
                      </View>
                    ) : (
                      <View key={i} style={s.row} wrap={b.photoIds.length > 0 && sz.field > 70}>
                        <View style={s.rowLine}>
                          <Text style={s.rowLabel}>{b.label}</Text>
                          <Text style={s.rowValue}>{b.value}</Text>
                        </View>
                        {b.photoIds.length > 0 && pics(b.photoIds, sz.field)}
                      </View>
                    ),
                  )}
                  {item.photoIds.length > 0 && (
                    <View>
                      {/* may continue on the next page; the heading never stays alone at the bottom */}
                      <Text style={s.galleryHead} minPresenceAhead={60}>
                        Pictures
                      </Text>
                      {(item.refPhotoIds?.length ?? 0) > 0 && pics(item.refPhotoIds!, sz.ref)}
                      {pics(item.photoIds.filter((id) => !item.refPhotoIds?.includes(id)), h)}
                    </View>
                  )}
                  {/* the tailor slip is not here: all slips are on their own page(s) at the end */}
                  {item.karigar && (
                    <View wrap={false}>
                      <Text style={s.cutLine}>Cut here - karigar paper</Text>
                      {/* the paper the master writes out by hand for the karigar */}
                      <Text style={s.karigarTitle}>{item.karigar.title}</Text>
                      <View style={s.slipGrid}>
                        {item.karigar.rows.map((row, r) => (
                          <View key={r} style={[s.slipRow, { marginBottom: 14 }]}>
                            {row.map((c, k) => (
                              <View key={`${c.label}-${k}`} style={[s.slipCell, { width: `${100 / item.karigar!.cols}%` }]}>
                                <Text style={[s.slipLabel, { fontSize: 11 }]}>{c.label}</Text>
                                <Text style={s.karigarValue}>{c.value}</Text>
                              </View>
                            ))}
                          </View>
                        ))}
                      </View>
                    </View>
                  )}
                </View>
              ))}
              {notes}
            </Page>
          );
        });

  if (opts.only === "slips") {
    return renderToBuffer(<Document title={`Order ${data.orderNumber} tailor slips`}>{slipsPage}</Document>);
  }
  return renderToBuffer(
    <Document title={`Order ${data.orderNumber}`}>
      {pages}
      {slipsPage}
    </Document>,
  );
}
