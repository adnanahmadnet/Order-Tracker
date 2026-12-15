import { Document, Image, Page, Path, StyleSheet, Svg, Text, View, renderToBuffer } from "@react-pdf/renderer";
import { buildContract, contractTemplate } from "./contract";
import { shownItems, tickedKinds, type ContractData, type ContractTemplate } from "./contract-template";
import { jpeg } from "./pdf";
import { pictureSizes } from "./picture-size-settings";
import { printPx } from "./picture-sizes";
import { contractState, type SignedContract } from "./review";
import { get } from "./storage";

const MM = 2.835; // points per millimetre
const s = StyleSheet.create({
  page: { paddingTop: 34, paddingHorizontal: 40, paddingBottom: 44, fontFamily: "Helvetica", fontSize: 11 },
  top: { flexDirection: "row", alignItems: "flex-end", marginBottom: 14, fontSize: 10 },
  title: { fontSize: 26, fontFamily: "Helvetica-Bold", textAlign: "center" },
  intro: { fontSize: 11, textAlign: "center", marginTop: 4 },
  pair: { flexDirection: "row", marginTop: 8 },
  line: { flexDirection: "row", alignItems: "flex-start" },
  label: { fontFamily: "Helvetica-Bold", marginRight: 5, paddingTop: 1, maxWidth: "50%" },
  value: { flex: 1, borderBottomWidth: 0.75, borderBottomColor: "#555", paddingHorizontal: 3, paddingBottom: 2, minHeight: 16, fontSize: 12 },
  note: { fontSize: 8.5, textTransform: "uppercase", marginTop: 2, color: "#444" },
  section: { fontSize: 13, fontFamily: "Helvetica-Bold", marginTop: 18, paddingBottom: 3, borderBottomWidth: 1, borderBottomColor: "#000" },
  heading: { fontSize: 9.5, fontFamily: "Helvetica-Bold", letterSpacing: 0.8, textTransform: "uppercase", marginTop: 10 },
  tick: { width: "33.33%", flexDirection: "row", alignItems: "center", paddingRight: 8 },
  box: { width: 11, height: 11, borderWidth: 0.9, borderColor: "#000", marginRight: 5, flexShrink: 0 },
  photos: { flexDirection: "row", flexWrap: "wrap", marginTop: 5 },
  body: { marginTop: 6, lineHeight: 1.35 },
  foot: { position: "absolute", left: 40, right: 40, bottom: 20, flexDirection: "row", justifyContent: "space-between", fontSize: 8, color: "#555" },
});

/** The name, then the answer on a ruled line; the line stays when there is no answer, like paper. */
const Line = ({ label, value }: { label: string; value?: string }) => (
  <View style={s.line}>
    <Text style={s.label}>{label}:</Text>
    <Text style={s.value}>{value || " "}</Text>
  </View>
);

type Cell = { wide: boolean; node: React.ReactElement; photoIds?: number[]; what?: "heading" };

/**
 * The customer's Order Form (the contract) as a PDF, with the same parts as the on-screen one (`ContractSheet`).
 * With `signed` it ends with the customer's signature and the time; without, with empty lines to sign on paper.
 */
export async function renderContractPdf(t: ContractTemplate, data: ContractData, signed?: { signatureKey: string; signedAt: Date }): Promise<Buffer> {
  const show = t.show;
  const form = data.form ?? {};
  const items = shownItems(t, data);
  const mm = pictureSizes().field; // the office's size for a picture under a box

  const images = new Map<number, Buffer>();
  const wanted = show.pictures ? [...items.flatMap((it) => it.rows.flatMap((r) => (r.kind === "field" ? r.photoIds : []))), ...(show.notes ? data.notePhotoIds : [])] : [];
  for (const id of new Set(wanted)) {
    const b = await jpeg(id, printPx(mm));
    if (b) images.set(id, b);
  }
  const signature = signed ? await get(signed.signatureKey) : null;

  const pics = (ids: number[]) => {
    const shown = ids.filter((id) => images.has(id));
    return shown.length === 0 ? null : (
      <View style={s.photos}>
        {shown.map((id) => (
          // eslint-disable-next-line jsx-a11y/alt-text
          <Image key={id} src={{ data: images.get(id)!, format: "jpg" }} style={{ height: mm * MM, maxWidth: "100%", objectFit: "contain", objectPositionX: 0, marginRight: 6, marginBottom: 6 }} />
        ))}
      </View>
    );
  };

  // two short answers to a row, a long one or one with pictures on its own; each row stays in one piece
  const rows = (cells: Cell[], id: string | number = "") => {
    const out: React.ReactElement[] = [];
    for (let i = 0; i < cells.length; i++) {
      const a = cells[i];
      const b = !a.wide && cells[i + 1] && !cells[i + 1].wide ? cells[++i] : null;
      const photos = a.photoIds ? pics(a.photoIds) : null;
      out.push(
        a.wide ? (
          // a heading, and the name above pictures, never stay alone at the bottom of a page
          <View key={`r${id}-${i}`} style={a.what ? undefined : { marginTop: 8 }} wrap={false} minPresenceAhead={photos ? mm * MM + 10 : a.what ? 40 : 0}>
            {a.node}
          </View>
        ) : (
          <View key={`r${id}-${i}`} style={s.pair} wrap={false}>
            <View style={{ flex: 1, marginRight: 18 }}>{a.node}</View>
            <View style={{ flex: 1 }}>{b?.node}</View>
          </View>
        ),
      );
      if (photos) out.push(<View key={`p${id}-${i}`}>{photos}</View>);
    }
    return out;
  };
  const half = (on: boolean, label: string, value?: string): Cell[] => (on ? [{ wide: false, node: <Line label={label} value={value} /> }] : []);
  const full = (on: boolean, label: string, value?: string): Cell[] => (on ? [{ wide: true, node: <Line label={label} value={value} /> }] : []);
  const section = (title: string) => (
    <Text style={s.section} minPresenceAhead={50}>
      {title}
    </Text>
  );

  const kinds = show.itemList ? tickedKinds(data) : [];
  const when = signed?.signedAt.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });

  return renderToBuffer(
    <Document title={`${t.title} ${data.customerName}`}>
      <Page size="A4" style={s.page}>
        {show.deliveryRange || show.deposit || show.orderNumber ? (
          <View style={s.top}>
            {show.deliveryRange ? <View style={{ flex: 1, marginRight: 14 }}><Line label="Delivery Date Range" value={form.deliveryRange} /></View> : null}
            {show.deposit ? <View style={{ width: 130, marginRight: 14 }}><Line label="Deposit" value={form.deposit} /></View> : null}
            {show.orderNumber ? <View style={{ width: 110 }}><Line label="Order" value={data.orderNumber} /></View> : null}
          </View>
        ) : null}
        <Text style={s.title}>{t.title}</Text>
        {t.intro ? <Text style={s.intro}>{t.intro}</Text> : null}

        <View style={{ marginTop: 8 }}>
          {rows([
            ...full(true, "Name", data.customerName),
            ...half(show.contact, "Tel No", data.phone),
            ...half(show.contact, "Email", data.email),
            ...full(show.address, "Mailing Address", form.address),
            ...half(show.address, "City", form.city),
            ...half(show.address, "State", form.state),
            ...half(show.eventDate, "Event Date", data.eventDate),
            ...half(show.eventType, "Event Type", form.eventType),
            ...half(show.deliveryDate, "Delivery Date", data.deliveryDate),
          ])}
        </View>

        {kinds.length > 0 || show.price ? section("Custom Order Items") : null}
        {Array.from({ length: Math.ceil(kinds.length / 3) }, (_, r) => (
          <View key={`k${r}`} style={{ flexDirection: "row", marginTop: 7 }} wrap={false}>
            {kinds.slice(r * 3, r * 3 + 3).map((k) => (
              <View key={k.name} style={s.tick}>
                <View style={s.box}>
                  {k.count > 0 ? (
                    <Svg viewBox="0 0 10 10" style={{ width: 9, height: 9 }}>
                      <Path d="M1.5 5.2 L4 8 L8.8 1.8" stroke="#000" strokeWidth={1.6} fill="none" />
                    </Svg>
                  ) : null}
                </View>
                <Text style={[{ flex: 1 }, k.count > 0 ? { fontFamily: "Helvetica-Bold" } : {}]}>{k.count > 1 ? `${k.name} x ${k.count}` : k.name}</Text>
              </View>
            ))}
          </View>
        ))}
        {show.price ? <View style={{ width: "50%" }}>{rows(full(true, "Price", form.price))}</View> : null}

        {items.map((it) => [
          <Text key={`t${it.id}`} style={s.section} minPresenceAhead={50}>
            {it.label}
          </Text>,
          ...rows(
            it.rows.map((r): Cell =>
              r.kind === "heading"
                ? { wide: true, what: "heading", node: <Text style={s.heading}>{r.label}</Text> }
                : {
                    wide: r.value.length > 32 || r.value.includes("\n") || (show.pictures && r.photoIds.length > 0),
                    photoIds: r.photoIds,
                    node: (
                      <View>
                        {/* only pictures: no empty line to fill in */}
                        {r.value ? <Line label={r.label} value={r.value} /> : <Text style={s.label}>{r.label}:</Text>}
                        {r.note ? <Text style={s.note}>{r.note}</Text> : null}
                      </View>
                    ),
                  },
            ),
            it.id,
          ),
        ])}

        {show.notes ? section("Notes") : null}
        {show.notes ? <Text style={s.body}>{data.notes || " "}</Text> : null}
        {show.notes ? pics(data.notePhotoIds) : null}

        {t.terms ? section("Terms") : null}
        {t.terms ? <Text style={s.body}>{t.terms}</Text> : null}

        <View style={{ marginTop: 24 }} wrap={false}>
          <Text style={{ fontFamily: "Helvetica-Bold", marginBottom: 8 }}>{t.confirmText}</Text>
          {/* eslint-disable-next-line jsx-a11y/alt-text */}
          {signature ? <Image src={{ data: signature, format: "png" }} style={{ height: 80, maxWidth: 260, objectFit: "contain", objectPositionX: 0, alignSelf: "flex-start" }} /> : <View style={{ height: 34 }} />}
          <View style={{ flexDirection: "row" }}>
            <Text style={{ flex: 1, marginRight: 18, borderTopWidth: 0.75, borderTopColor: "#000", paddingTop: 3 }}>Customer signature</Text>
            <Text style={{ width: 170, borderTopWidth: 0.75, borderTopColor: "#000", paddingTop: 3 }}>Date{when ? `: ${when}` : ""}</Text>
          </View>
        </View>

        <View style={s.foot} fixed>
          <Text>{data.customerName}</Text>
          <Text render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`} />
        </View>
      </Page>
    </Document>,
  );
}

export type OrderForm = { template: ContractTemplate; data: ContractData; signed?: SignedContract };

/**
 * The Order Form to print for a customer: the signed copy when it is still what the form says today, else today's
 * details with empty lines to sign on. Null when there is no such customer.
 */
export function orderFormFor(orderId: number): OrderForm | null {
  const data = buildContract(orderId);
  if (!data) return null;
  const { status, latest } = contractState(orderId);
  return status === "signed" && latest ? { template: latest.template, data: latest.data, signed: latest } : { template: contractTemplate(), data };
}

/** The PDF as an answer: downloaded, or with `view` shown in the browser so the Print button can print it. Office only. */
export async function orderFormResponse(f: OrderForm, view: boolean): Promise<Response> {
  const pdf = await renderContractPdf(f.template, f.data, f.signed);
  const no = f.data.orderNumber.replace(/[^0-9]+/g, "-").replace(/^-|-$/g, ""); // "#12 (2026)" -> "12-2026"
  return new Response(new Uint8Array(pdf), {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `${view ? "inline" : "attachment"}; filename="order-form-${no}${f.signed ? "-signed" : ""}.pdf"`,
      "cache-control": "private, no-store",
    },
  });
}
