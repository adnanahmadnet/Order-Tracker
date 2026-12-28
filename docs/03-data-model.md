# 03 - Data Model

Design goal: the **only built-in order fields** are the order number (auto), the customer name and the two due dates. Everything else is defined by Admin through templates, stored as JSON, so Anas can add categories and fields without a code change.

## Entities

### Master
| Field | Notes |
|---|---|
| id | |
| name | e.g. "Naseem" |
| token | long random string used in the personal URL |
| pin_hash | hashed personal code; numbers and letters allowed (Anas's example: `1234A`) |
| whatsapp_number | optional, for notifications |
| active | boolean |

### Order
| Field | Notes |
|---|---|
| id | |
| order_number | human-friendly number, primary goal for Anas |
| customer_name | **not unique** (many customers share a name) |
| my_due_date | **admin-only**; Anas's real delivery date |
| event_date | optional, **admin-only**; the customer's event (wedding...), YYYY-MM-DD, so Anas sees how much time is left (added 21 Nov 2026, migration 0022) |
| karigar_due_date | shown to the master |
| master_id | assigned master |
| priority_position | integer sequence; lower = more urgent; only Admin changes it |
| status | `active` / `completed` / `cancelled` / `archived`. Completed when every item is in a submitted shipment, or when Admin marks it complete |
| notes | free text |
| master_seen_at | first time the master opened the order (replaces the WhatsApp "read" tick Anas relies on today) |
| master_last_seen_at | last time the master opened the order |
| changed_for_master_at | last time Admin changed anything the master sees (details, Karigar due date, priority raised); drives the "Updated" / "Moved up" badges |
| created_at / updated_at | |

### Category (two levels)
| Field | Notes |
|---|---|
| id | |
| parent_id | null for a main category (Men, Ladies, Shoes, Toys...), set for a sub-category (Sherwani, Kurta, Sharara...) |
| name | |

### Template (one per sub-category)
| Field | Notes |
|---|---|
| id | |
| category_id | the sub-category it belongs to |
| name | |
| fields | JSON array of field definitions (below) |
| stages | JSON array of stage definitions (below) |
| version | integer; filled orders keep a snapshot, so later template edits do not break old orders |
| print_group | optional label; item types with the same label print on one page (e.g. Pagri + Shoes, because the same karigar makes both) |
| active | boolean |

**Field definition (JSON)**
```json
{
  "key": "sleeve_length",
  "label": "Sleeve length",
  "type": "number",
  "required": true,
  "unit": "inch",
  "order": 4
}
```
Allowed `type`: `text` (short), `longtext` (comments), `number`, `phone`, `date`, `time`, `select` (dropdown), `radio` (choose one), `checkboxes` (choose many), `yesno`, `picture`, `heading` (a note, no answer). Choice types carry `options`. Any field can be `required` and can be marked `masterCanEdit` (the master may fill it: comments, pictures, choices). A `text`, `longtext` or `number` field can also have `pictures: true`: the office can add pictures right under it (stored in `photos` with that field's key).

**Stage definition (JSON)**
```json
{
  "key": "embroidery",
  "label": "Embroidery",
  "photoRequired": true,
  "order": 2
}
```

### OrderItem
One row per garment/accessory in an order (Sherwani, Kurta, Pants, Pagri, Shoes, Shawl, Vest, a second Sherwani...).
| Field | Notes |
|---|---|
| id | |
| order_id | |
| template_id + template_snapshot | snapshot of fields/stages at creation time |
| label | e.g. "Sherwani 1" |
| values | JSON object of filled-in fields, keyed by field key |
| current_stage | key of the active stage |
| position | order within the order |

### StageProgress
| Field | Notes |
|---|---|
| id | |
| item_id | |
| stage_key | |
| status | `locked` / `open` / `done` |
| completed_at | |
| completed_by | master or admin |

### Photo
| Field | Notes |
|---|---|
| id | |
| order_id, item_id, stage_key | where it belongs |
| type | `reference` (Admin), `stage` (Master), `bill` (shipping) |
| file_key | storage path or key, e.g. `orders/42/embroidery-8f3k2.webp` |
| thumb_key | small version for lists |
| uploaded_by | admin or master id |
| status | `pending` / `approved` / `rejected` |
| comment | Admin's note, e.g. "Wrong silver thread, redo the collar" |
| uploaded_at / reviewed_at | |

The database stores only the record; files live in file storage.

### Shipment
| Field | Notes |
|---|---|
| id | |
| order_id | only where the bill picture is filed (an open order of the master); a shipment can hold items of several orders |
| master_id | the master's open `draft` is his cart; he has one at a time |
| status | `draft` / `submitted` |
| bill_photo_id | the uploaded bill/invoice (optional since 16 Nov 2026) |
| package_photo_id | optional photo of the packed items (the "snapshot" Anas asked for) |
| submitted_at | |

### ShipmentItem
| Field | Notes |
|---|---|
| shipment_id, item_id | which items are in this drop-off |
| checked | master ticked it as physically present |

A bill can cover many garments from many customers, so a shipment holds many items, each from its own order. Partial shipments are allowed, but an item can belong to only **one submitted** shipment.

### Notification (optional, later)
| Field | Notes |
|---|---|
| id, master_id, type, message, sent_at, channel | `new_order`, `photo_approved`, `photo_rejected`, `overdue` |

## Relationships
```
Master 1---* Order 1---* OrderItem 1---* StageProgress
                    |          |
                    |          *---* Photo
                    *---* Shipment 1---* ShipmentItem *---1 OrderItem
Category 1---* Category (sub) 1---1 Template ---* OrderItem
```

## Example: Sherwani template (JSON)
```json
{
  "name": "Sherwani",
  "category": "Men > Sherwani",
  "fields": [
    { "key": "design_number", "label": "Design number", "type": "text", "required": true },
    { "key": "fabric", "label": "Fabric", "type": "text", "required": true },
    { "key": "colour", "label": "Colour", "type": "text", "required": true },
    { "key": "embroidery_notes", "label": "Embroidery notes", "type": "text", "required": false },
    { "key": "fitting_notes", "label": "Fitting notes", "type": "text", "required": false },
    { "key": "reference_picture", "label": "Reference picture", "type": "picture", "required": false },
    { "key": "chest", "label": "Chest", "type": "number", "required": true, "unit": "inch" },
    { "key": "waist", "label": "Waist", "type": "number", "required": true, "unit": "inch" },
    { "key": "shoulder", "label": "Shoulder", "type": "number", "required": true, "unit": "inch" },
    { "key": "sleeve_length", "label": "Sleeve length", "type": "number", "required": true, "unit": "inch" },
    { "key": "length", "label": "Length", "type": "number", "required": true, "unit": "inch" },
    { "key": "neck", "label": "Neck", "type": "number", "required": false, "unit": "inch" }
  ],
  "stages": [
    { "key": "cutting", "label": "Cutting", "photoRequired": false },
    { "key": "embroidery", "label": "Embroidery", "photoRequired": true },
    { "key": "stitching", "label": "Stitching", "photoRequired": false },
    { "key": "checking", "label": "Checking", "photoRequired": false },
    { "key": "packing", "label": "Packing", "photoRequired": false }
  ]
}
```
The measurement list above is illustrative. Anas said he used 6 measurements and now uses 9, and he will define the real set himself in the template builder.

The accountant's invoice and the handover to the shipping company are handled by the **Shipment** flow, not by template stages.

## Example: filled order (JSON)
```json
{
  "order_number": 1042,
  "customer_name": "Usha (family)",
  "my_due_date": "2026-12-20",
  "karigar_due_date": "2026-12-05",
  "master": "Naseem",
  "priority_position": 3,
  "items": [
    {
      "template": "Sherwani",
      "values": {
        "design_number": "SH-221",
        "fabric": "Silk, ivory",
        "colour": "Ivory with silver thread",
        "chest": 42, "waist": 38, "shoulder": 18, "sleeve_length": 25, "length": 44
      }
    },
    { "template": "Kurta", "values": { "design_number": "KU-09", "fabric": "Cotton" } },
    { "template": "Shoes", "values": { "size": 10 } }
  ]
}
```

## Storage notes
- SQLite file for records; files for images (see `06-tech-stack.md`).
- Template definitions and filled values use JSON columns.
- Keep `priority_position` unique among active orders and renumber on every move.

## categories.position
`categories.position` (integer, default 0) holds the order chosen by dragging on the Items page; lists sort by position, then name.

## order_files
`order_files` (id, order_id, name, file_key, bytes, uploaded_at): PDFs attached to an order; the file is in the uploads folder.

- `orders.sent_at` (timestamp, nullable): empty = a draft that only the office sees; set when the office presses Send to master. Migration 0014 sets it to `created_at` for every older order.

## Added 13 Nov 2026
- `item_stages.started_at`: when the step became the one being worked on (the expected days count from it). `StageDef.days` (in templates, workflows and item snapshots): expected days, optional.
- `app_settings(key, value)`: small office settings; `office_whatsapp` is the number masters send questions to. `design_sections` is the JSON list of Product sections the office added; `admin_password` (hash of a password chosen on "Change password", 1 Dec 2026). `colour_rules` is the JSON of the Due colours days (`urgentDays`, `soonDays`, `pinkDays`, `flashDays`, `flashSeconds`, and since 7 Dec 2026 `flashOn` true/false `shades`, the key of the chosen shade set, and `paint` (`both`, `date` or `card`: what is coloured); 5 Dec 2026).
- New field types `customername`, `ordernumber`, `designnumber`, `deliverydate`: start with the order's value (name; number; design number; Karigar due date), stored in the item's values like any text.

## Design library (13 Nov 2026)
- `designs`: id, name (the design number, unique ignoring capitals), notes, section ("men", "women" or an added section's name), price, active, created_at (`template_id` exists but is unused). `design_photos`: id, design_id, file_key, thumb_key, bytes (files under `designs/<id>/`).
- `order_items.design_id`: the design whose pictures were copied onto that item. `photos.from_design_id`: set on the reference pictures that were copied from a design (they have no `field_key`). Migration 0016. `order_items.hide_design`: its design number is switched off on the Customers list (migration 0024).

## Measurement notes and rows (13 Nov 2026)
- `FieldDef.perRow` (a heading: boxes in one printed row, 1 to 10) and `FieldDef.newRow` (a text or number box: starts a new printed row) live in the field JSON. The small note under a measurement box is stored in `order_items.values` as `<fieldKey>__note`. No migration.

## Print layout (14 Nov 2026)
- `FieldDef.slip` (14 Nov 2026): "On tailor slip", true / false; missing = on when under a Measurements heading. Stored only when it differs from that default. No migration.
- `templates.print_layout` (JSON `{ slip: tailor|karigar|both|none, karigarRows: string[][], slipShow?: { design?, colour?, count? } }` of field keys; null = tailor slip only; migration 0017). It is copied into `order_items.snapshot.print`.

## text_translations (17 Nov 2026, migration 0019; it replaces `translations` from 0018)
The master's Urdu and Bengali for text the office typed. `lang` (ur, bn or hi), `source` (the English text, spaces tidied), `translated`, `created_at`; primary key (`lang`, `source`). Each text is translated once per language and kept. The fixed words of the app are not here; they are written by hand in `src/lib/urdu.ts`, `src/lib/bengali.ts` and `src/lib/hindi.ts`.

## order_videos (23 Nov 2026, migration 0023)
Videos attached to an order (the Order video box): `id`, `order_id`, `name`, `file_key` (under `orders/<id>/` in the uploads folder), `bytes`, `mime` (video/mp4, video/quicktime or video/webm), `uploaded_at`. Apart from `order_files` (the PDFs). Also `orders.event_date` (22 Nov 2026, migration 0022): the optional, admin-only event date.

## orders.order_number (13 Dec 2026)
Not unique any more: it starts again at 1 each New Year (the year comes from `created_at`). Use the id to find an order.

## master_numbers (13 Dec 2026)
A master's own number for an order: `master_id`, `order_id`, `number` (one row per master and order; a number is used once per master). Given the first time anything reads it, in the order the orders were sent to him (`src/lib/master-number.ts`). `orders.order_number` stays the office's number.

## desk_customers (14 Dec 2026, migration 0028)
One row per sign-in on the counter tablet: `first_name`, `last_name`, `email`, `phone`, `consent` (may we contact them), `consent_text` (the sentence as it was shown), `created_at`. `orders.desk_customer_id` points at the sign-in a customer was started from (empty for every other customer; several customers may share one). The tablet's secret address is `desk_token` in `app_settings`. Office only.

## Contract template (14 Dec 2026)
`app_settings.contract_template`: JSON `{ title, intro, terms, confirmText, show: { orderNumber, contact, eventDate, deliveryDate, notes, pictures } }`. A field of an item form can carry `contract: false` ("Show on contract" switched off; missing = shown). No migration.

## contracts (14 Dec 2026, migration 0029)
One row per signature: `order_id`, `snapshot` (JSON `{ template, data }`, the contract exactly as the customer read it), `hash` (of what was visible), `signature_key` (a PNG in the uploads folder), `signed_at`. Several per customer are possible. `app_settings`: `review_token` (the review page's secret address) and `review_order_id` (the customer the office put on it; empty = the draft saved last).

## orders.order_form (15 Dec 2026, migration 0030)
JSON of what the office types for the customer's Order Form: `deliveryRange`, `deposit`, `address`, `city`, `state`, `eventType`, `price` (all free text, empty ones left out). Office and customer only.

## POS columns on desk_customers (15 Dec 2026, migration 0031)
`pos_id` (the customer's id in the POS), `pos_synced_at`, `pos_error` (the last problem, empty = none), `pos_points` (store credit as the POS gave it, read only). `desk_customers.phone` is now always `+1` and ten digits.

## Customer phone and arrived items (15 Dec 2026, migration 0032)
`orders.customer_phone` (typed by the office, `+` and digits; empty = the front desk number), `order_items.arrived_at` (the office received and checked the sent item) and `order_items.customer_told_at` (the WhatsApp message was opened). Office only; a remake or Take back clears the two item times.

## Receiving (17 Dec 2026, migration 0033)
`receivers` (name, token, pin_hash, session_secret, active) are the receiving employees. `item_checks` holds what he found: one row per item and box (`item_id`, `field_key`, `received`, `note` = what he wrote with Raise issue (migration 0034), `receiver_id`, `checked_at`, `resolved_at`). A field in an item form can carry `check: true` ("Check when it arrives"). Whether a row is a difference is worked out when it is read, against the item's current answer. A row with `field_key` = `__missing` is not a box: it says the whole item was not in the box (its `note` = his words); it is deleted when the item is received, taken back from the shipment or remade.

## Kept forms and item kinds (21 Dec 2026, migration 0036)
`order_items.keep_form` (true = the office said "keep them as they are" when the item form changed: the item no longer follows its form by itself; "Update from the item" clears it) and `templates.kind` (which boutique product the item type is: a key of `src/lib/boutique-catalog.ts`, `none` = never compared, empty = guessed from the name). The office's choices are JSON in `app_settings` under `item_rules` (`update` ask | always | never, `suggest`, `lengthCheck`, `gap`).

## shipment_files (19 Dec 2026, migration 0035)
Files the office adds to a sent shipment. `shipment_id`, `name` (shown to the office, can be renamed), `kind` (image | pdf), `file_key`, `thumb_key` (pictures only), `bytes`, `uploaded_at`. Office only.
- 22 Dec 2026 (migration 0037): `orders.body` JSON `{ rows: [{ name, value, note }] }`, the customer's body measurements (office only). The list and notes are JSON in `app_settings` key `body_measurements`.

## Studio link (22 Dec 2026, migration 0038)
- `studio_consultations`: one row per consultation the studio app sent. `desk_customer_id` (the front desk sign-in, found by phone), `external_id` (the studio's own id, unique), `ref`, `dept`, `visit`, `consultant`, `event_date`, `deadline`, `event_role` / `silhouette` / `palette` / `craft` (JSON lists), `notes`, `created_at`, `updated_at`.
- `studio_photos`: the reference photos of a consultation (`consultation_id`, `file_key`, `thumb_key`, `bytes`, `created_at`).
- `app_settings.studio_key`: the secret key the studio app sends.

## Workspaces (29 Dec 2026, no migration)
Each workspace is a whole database of its own with the same tables: the first one is `data/app.db` with `data/uploads` as before; the others are `data/workspaces/<code>/app.db` with `data/workspaces/<code>/uploads` (`<code>` = four lowercase letters or digits). `data/workspaces.json` lists them: `{ mainName?, list: [{ code, name, createdAt }] }`. No table has a workspace column. Tokens made outside the first workspace start with `<code>.` (masters, receivers, the desk, review and studio keys). A workspace's admin password is in its own `app_settings` (`admin_password`).
