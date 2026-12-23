# 11 - Studio link: sending a consultation to Custom Order Manager

This page is for the developer of the studio app (the program on the Raspberry Pi that the consultants use on the iPad). It says what to send, where, and what comes back.

## The idea

1. When the consultant saves a consultation, the studio app **sends it** to Custom Order Manager (one HTTPS request, plus the photos).
2. The answer contains an address, `open_url`. The studio app **opens it on the iPad**, and the consultant lands on that customer's Front desk form.

Custom Order Manager never connects to the Raspberry Pi. The Pi only needs outbound internet access.

A customer is recognised by **phone number**: the same phone number is the same person, so a returning customer is never created twice.

## What you get from the office

| | |
|---|---|
| Address | `https://orders.labtasks.com/api/studio/consultation` |
| Secret key | Shown on Settings > Studio link in Custom Order Manager |

Send the key with **every** request, in this header:

```
Authorization: Bearer <key>
```

(`X-Studio-Key: <key>` works too.) Keep the key on the Raspberry Pi. If the request is sent from JavaScript in the iPad's page instead, it works, but anyone who can open that page can read the key.

## Check the connection

```
curl -H "Authorization: Bearer <key>" https://orders.labtasks.com/api/studio/ping
```

Answers `{"ok":true,"message":"The key is right."}`. It saves nothing.

## Send a consultation

`POST https://orders.labtasks.com/api/studio/consultation` with `Content-Type: application/json`.

```json
{
  "id": "c-1001",
  "name": "Ayaan Siddiqui",
  "phone": "8325550148",
  "event_date": "2027-03-20",
  "consent": true,
  "dept": "men",
  "visit": 1,
  "ref": "M-1042",
  "consultant": "Anas",
  "event_role": ["Groom"],
  "silhouette": ["Sherwani", "Prince Coat"],
  "color_palette": ["Ivory", "Gold"],
  "craftsmanship": ["Zardozi", "Dabka"],
  "notes": "Wants a long cut.",
  "order_deadline": "January 23, 2027"
}
```

| Field | Needed | Format | Meaning |
|---|---|---|---|
| `id` | strongly advised | text, up to 120 characters | Your own id of this consultation. **Sending the same `id` again updates the same consultation** instead of making a second one. Without it, one is made from the phone, `ref` and `visit`. |
| `name` | yes | text | The customer's full name. The first word is saved as the first name, the rest as the last name. `first_name` and `last_name` can be sent instead. |
| `phone` | yes | 10-digit US number | Dashes, spaces, brackets and a leading `+1` are accepted. Anything else is refused. |
| `event_date` | no | `YYYY-MM-DD` | The event or wedding date. |
| `consent` | no | `true` / `false` | The customer's answer to "may we contact you". Leave it out if it was not asked. |
| `consent_text` | no | text | The exact sentence the customer saw, kept as the record of what they agreed to. |
| `dept` | no | `men` or `women` | Which studio. |
| `visit` | no | whole number | 1 = first visit. Defaults to 1. |
| `ref` | no | text | The studio's reference code, for example `M-1042`. |
| `consultant` | no | text | Who did the consultation. |
| `event_role` | no | list of text | For example `["Groom"]`. |
| `silhouette` | no | list of text | |
| `color_palette` | no | list of text | |
| `craftsmanship` | no | list of text | |
| `notes` | no | text, up to 4000 characters | The visit notes. Line breaks are kept. |
| `order_deadline` | no | text | The "order date deadline", written as you show it. |

A list can also be sent as one text with commas (`"Ivory, Gold"`). Names in camelCase (`eventDate`, `colorPalette`) are accepted as well.

### The answer

```json
{
  "ok": true,
  "consultation_id": 1,
  "customer_id": 5,
  "new_customer": true,
  "new_consultation": true,
  "photos_saved": 0,
  "photos_skipped": 0,
  "open_url": "https://orders.labtasks.com/admin/front-desk?start=5#desk-5"
}
```

Open `open_url` on the iPad.

## Send the photos

There are two ways. Photos are re-encoded on arrival; send JPEG, PNG or WebP, **12 MB each at most**, and **20 per consultation at most**.

**A. After the consultation**, to its own address, using your `id`:

```
curl -H "Authorization: Bearer <key>" \
     -F "photos=@photo1.jpg" -F "photos=@photo2.jpg" \
     https://orders.labtasks.com/api/studio/consultation/c-1001/photos
```

Answers `{"ok":true,"consultation_id":1,"photos_saved":2,"photos_skipped":0}`. Sending the same photo again saves it again, so send each photo once.

**B. Together with the consultation**, as one `multipart/form-data` request to `/api/studio/consultation`: the fields above as one JSON text under the name `data`, and each picture under the name `photos`.

```
curl -H "Authorization: Bearer <key>" \
     -F 'data={"id":"c-1001","name":"Ayaan Siddiqui","phone":"8325550148","visit":1}' \
     -F "photos=@photo1.jpg" \
     https://orders.labtasks.com/api/studio/consultation
```

## When something is wrong

Every answer is JSON with `ok`. On a problem `ok` is `false` and `error` says why.

| Status | Meaning | What to do |
|---|---|---|
| 200 | Saved | Open `open_url`. |
| 400 | The body could not be read | Check the JSON or the form. |
| 401 | Wrong or missing key | Check the key on Settings > Studio link. |
| 404 | (photos) no consultation with that id | Send the consultation first. |
| 422 | A value is missing or wrong (`error` names it) | Fix the value and send again. |
| no answer | No internet, or the site is being updated | Keep the consultation and try again later. Sending it twice is safe when it has an `id`. |

`photos_skipped` counts pictures that were not saved: not a picture, bigger than 12 MB, or over the limit of 20.

## The simple link (no sending)

Opening this address on the iPad also works, without the key, and is enough when only the customer's basic details are needed:

```
https://orders.labtasks.com/admin/front-desk?name=Ayaan%20Siddiqui&phone=8325550148&event_date=2027-03-20&dept=men&visit=1&ref=M-1042
```

It finds or creates the person by phone number and opens their form. `consent=1` or `consent=0` can be added. The choices, the notes and the photos cannot travel this way: they need the sending described above. Using both is fine: a visit sent in full and then opened by this link is still one visit.

The iPad must be signed in with the **studio password** (a limited sign-in the office sets on Settings > Studio link: it opens Front desk only, to find a client and read what the studio sent; nothing else). It is typed once and kept for 30 days. If the iPad is not signed in, the sign-in page shows first and then continues to the customer.

## Rules to know

- Only what is sent is stored. A later change in the studio app reaches Custom Order Manager only when the consultation is sent again with the same `id`.
- A person the office already has keeps the name the office saved; the studio's `consent` answer replaces the earlier one.
- Nothing sent here is ever shown to a master (the workshop). It is for the office only.
