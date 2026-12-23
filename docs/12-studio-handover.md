# Connecting the Poshak Custom Studio app to Custom Order Manager

**For:** the developer (or the Claude) working on the Poshak Custom Studio app that runs on the Raspberry Pi and is used on the iPad.
**From:** the team that built Custom Order Manager (the office system at `https://orders.labtasks.com`).

Everything on our side is built and tested. This file tells you what to add to the studio app so that a finished consultation reaches the office by itself, and what the office sees when it arrives. You do not need any access to our server or database: you only send web requests to us.

---

## 1. The result you are building

When the consultant finishes a consultation on the studio app:

1. The studio app sends the customer's details, choices, notes and reference photos to Custom Order Manager.
2. Custom Order Manager answers with an address (`open_url`).
3. The studio app opens that address on the iPad. The consultant lands on the customer's card on our **Front desk** screen, with everything from the studio shown in a "From the studio" box.

```
Consultant presses Save/Send
        |
        v
Studio app (Raspberry Pi)  ---- 1. POST consultation + photos (with the secret key) ---->  Custom Order Manager
        ^                                                                                         |
        |                                                                                         |
        +------------------------ 2. answer: { ..., "open_url": "https://orders..." } <-----------+
        |
        v
3. iPad opens open_url  ->  Front desk, that customer's card, "From the studio" box
```

Important facts:

- **We never connect to the Raspberry Pi.** The Pi only needs ordinary outbound internet. No port forwarding, no public address for the Pi, no VPN.
- **The same phone number is the same person.** A returning customer is never created twice; a new consultation is added to the person we already have.
- **The same `id` sent again updates the same consultation** instead of creating a second one. This makes retries safe.
- Everything you send is **office only**. It is never shown to the workshop (the masters) and never printed.

---

## 2. What you need (the office gives you these)

| | Value |
|---|---|
| Address to send consultations to | `https://orders.labtasks.com/api/studio/consultation` |
| Address to send photos to afterwards | `https://orders.labtasks.com/api/studio/consultation/<your id>/photos` |
| Address to test the key | `https://orders.labtasks.com/api/studio/ping` |
| **Secret key** | `PASTE-THE-KEY-HERE` (see the note below) |

> **Note for Anas (not for the developer):** the key is not written in this file on purpose. After the live site has been updated, sign in at `https://orders.labtasks.com/admin`, open **Settings > Studio link**, press **Copy** under "2. The secret key" and replace `PASTE-THE-KEY-HERE` above with it, or send the key to the developer separately (not in a group chat). The key shown on a local test copy of the site does not work on the live site. "New key" on that page makes a new key and stops the old one at once.

**Where to keep the key:** in the studio app's server-side settings on the Raspberry Pi (an environment variable or a config file that is not committed to git). Do not put it in the iPad's web page: anyone who can open that page could read it.

**How to send the key:** with every request, in this header:

```
Authorization: Bearer <the key>
```

(`X-Studio-Key: <the key>` is accepted too.) A request without the right key is refused with status 401.

---

## 3. Step 1: check the connection

Run this once from the Pi. It saves nothing.

```bash
curl -H "Authorization: Bearer <the key>" https://orders.labtasks.com/api/studio/ping
```

Right key: `{"ok":true,"message":"The key is right."}`. Wrong or missing key: status 401.

---

## 4. Step 2: send the consultation

`POST https://orders.labtasks.com/api/studio/consultation`
Headers: `Authorization: Bearer <key>`, `Content-Type: application/json`

```json
{
  "id": "c-1001",
  "name": "Ayaan Siddiqui",
  "phone": "8325550148",
  "event_date": "2027-03-20",
  "consent": true,
  "consent_text": "I agree to be contacted about my order.",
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

### The fields

| Field | Needed | Format | What it is |
|---|---|---|---|
| `id` | **strongly advised** | text, up to 120 characters | The studio app's own id for this consultation (its database id is fine). **Sending the same `id` again updates the same consultation.** Without it we make one from the phone, `ref` and `visit`. |
| `name` | **yes** | text | The customer's full name. The first word is saved as the first name, the rest as the last name. You may send `first_name` and `last_name` instead. |
| `phone` | **yes** | 10-digit US number | Dashes, spaces, brackets and a leading `+1` are accepted. Anything else is refused with status 422. |
| `event_date` | no | `YYYY-MM-DD` | The wedding or event date. It is carried onto the customer's order later. |
| `consent` | no | `true` / `false` | The customer's answer to "may we contact you". Leave it out if it was not asked. |
| `consent_text` | no | text | The exact sentence the customer saw. Kept as the record of what they agreed to. |
| `dept` | no | `men` or `women` | Which studio. |
| `visit` | no | whole number | 1 = first visit. Defaults to 1. |
| `ref` | no | text | The studio's reference code, for example `M-1042`. |
| `consultant` | no | text | Who did the consultation. |
| `event_role` | no | list of text | For example `["Groom"]`. |
| `silhouette` | no | list of text | The garments or cuts chosen. |
| `color_palette` | no | list of text | |
| `craftsmanship` | no | list of text | The embroidery or work chosen. |
| `notes` | no | text, up to 4000 characters | The visit notes. Line breaks are kept. |
| `order_deadline` | no | text | The "order date deadline", written as you show it. |

A list can also be sent as one text with commas (`"Ivory, Gold"`). Names in camelCase (`eventDate`, `colorPalette`) are accepted too, so you do not have to match our spelling exactly.

### Matching the studio app's screens to these fields

From the screens of the studio app (the consultation page, the reference-code page, the previous-consultations list), the mapping is:

| On the studio screen | Send as |
|---|---|
| Customer name | `name` |
| Phone number | `phone` |
| Event date | `event_date` |
| Event role (Groom, Bride...) | `event_role` |
| Silhouette | `silhouette` |
| Colour palette | `color_palette` |
| Craftsmanship | `craftsmanship` |
| Visit notes | `notes` |
| Order date deadline | `order_deadline` |
| Reference code (for example `M-1042`) | `ref` |
| Visit number (1st, 2nd...) | `visit` |
| Consultant | `consultant` |
| Men's or Women's studio | `dept` |
| Reference photos | sent as photos, section 5 |

Anything the studio app holds that is not in this table can be put into `notes` as plain text if the office should see it.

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

**Open `open_url` on the iPad.** That is how the consultant lands on the customer.

---

## 5. Step 3: send the photos

Photos are re-encoded on arrival. Send **JPEG, PNG or WebP, at most 12 MB each and at most 20 per consultation.** Resize on the Pi first if the originals are large; the office does not need more than about 2400 px on the long side.

**Way A: after the consultation**, using your `id`:

```bash
curl -H "Authorization: Bearer <the key>" \
     -F "photos=@photo1.jpg" -F "photos=@photo2.jpg" \
     https://orders.labtasks.com/api/studio/consultation/c-1001/photos
```

Answer: `{"ok":true,"consultation_id":1,"photos_saved":2,"photos_skipped":0}`. Sending the same photo again saves it again, so **send each photo once**. If the id is unknown the answer is 404: send the consultation first.

**Way B: together with the consultation**, as one `multipart/form-data` request to `/api/studio/consultation`: the fields above as one JSON text under the form name `data`, and each picture under the name `photos`.

```bash
curl -H "Authorization: Bearer <the key>" \
     -F 'data={"id":"c-1001","name":"Ayaan Siddiqui","phone":"8325550148","visit":1}' \
     -F "photos=@photo1.jpg" \
     https://orders.labtasks.com/api/studio/consultation
```

`photos_skipped` counts pictures that were not saved: not a picture, bigger than 12 MB, or over the limit of 20.

---

## 6. Step 4: open the customer on the iPad

Take `open_url` from the answer and open it on the iPad (`window.location = open_url`, or `window.open(open_url)`).

- The iPad must be signed in with the **studio password** (a limited sign-in the office sets on Settings > Studio link: it opens Front desk only, to find a client and read what the studio sent; nothing else). It is typed once and kept for 30 days. If the iPad is not signed in, the sign-in page shows first and then continues to the customer.
- Open it **after** the consultation (and its photos) have been saved, so the "From the studio" box is complete when the consultant sees it.

### Simple alternative: only a link (no sending)

If you only need the basic details to reach the office, opening this address on the iPad works without the key:

```
https://orders.labtasks.com/admin/front-desk?name=Ayaan%20Siddiqui&phone=8325550148&event_date=2027-03-20&dept=men&visit=1&ref=M-1042
```

It finds or creates the person by phone number and opens their form. `consent=1` or `consent=0` can be added. The choices, notes and photos **cannot** travel this way; they need the sending in sections 4 and 5. Using both together is fine: a visit sent in full and then opened by this link is still one visit.

---

## 7. Example code for the Raspberry Pi side

This is a sketch to adapt; change names to match the studio app.

**Python (requests)**

```python
import os, requests

BASE = "https://orders.labtasks.com"
KEY = os.environ["ORDERS_STUDIO_KEY"]          # kept on the Pi, never in the iPad page
HEAD = {"Authorization": f"Bearer {KEY}"}

def send_consultation(c, photo_paths):
    """c = dict of the fields in section 4. Returns the answer, or raises."""
    r = requests.post(f"{BASE}/api/studio/consultation", json=c, headers=HEAD, timeout=30)
    r.raise_for_status()                        # 401 wrong key, 422 bad value, 5xx try later
    answer = r.json()

    if photo_paths:
        files = [("photos", (os.path.basename(p), open(p, "rb"), "image/jpeg")) for p in photo_paths]
        pr = requests.post(f"{BASE}/api/studio/consultation/{c['id']}/photos",
                           files=files, headers=HEAD, timeout=120)
        pr.raise_for_status()
        answer["photos"] = pr.json()
    return answer                               # answer["open_url"] is what the iPad opens
```

**JavaScript (Node on the Pi)**

```js
const BASE = "https://orders.labtasks.com";
const HEAD = { Authorization: `Bearer ${process.env.ORDERS_STUDIO_KEY}` };

async function sendConsultation(c, photoFiles /* array of File/Blob with names */) {
  const r = await fetch(`${BASE}/api/studio/consultation`, {
    method: "POST",
    headers: { ...HEAD, "Content-Type": "application/json" },
    body: JSON.stringify(c),
  });
  const answer = await r.json();
  if (!r.ok) throw new Error(answer.error || `HTTP ${r.status}`);

  if (photoFiles.length) {
    const form = new FormData();
    photoFiles.forEach((f) => form.append("photos", f, f.name));
    const pr = await fetch(`${BASE}/api/studio/consultation/${encodeURIComponent(c.id)}/photos`,
                           { method: "POST", headers: HEAD, body: form });
    if (!pr.ok) throw new Error("photos failed");
  }
  return answer;                                // answer.open_url
}
```

The Pi's server code sends; it then tells the iPad page the `open_url`, and the page opens it.

---

## 8. When something is wrong

Every answer is JSON with `ok`. On a problem `ok` is `false` and `error` says why.

| Status | Meaning | What to do |
|---|---|---|
| 200 | Saved | Open `open_url`. |
| 400 | The body could not be read | Check the JSON or the form. |
| 401 | Wrong or missing key | Check the key (ask the office to copy it again from Settings > Studio link). |
| 404 | (photos) no consultation with that `id` | Send the consultation first. |
| 422 | A value is missing or wrong (`error` names it) | Fix it and send again. The usual one: the phone is not a 10-digit US number. |
| no answer | No internet, or the site is being updated for a few minutes | **Keep the consultation on the Pi and try again later.** Sending twice is safe when it has an `id`. |

**Recommended behaviour on the studio app:**

- Save the consultation on the Pi first, then send. Never lose a consultation because the internet was down.
- Keep a "not sent yet" flag and retry in the background (for example every minute) until it succeeds. Use the same `id` every time.
- Show the consultant a plain message such as "Saved, sending to the office..." and "Sent. Opening the customer." If sending fails, show "Saved here, will send when the internet is back."
- Send each photo once; remember which photos were already accepted so a retry does not send them again.

---

## 9. Rules to know

- **Only what is sent is stored.** A later change in the studio app reaches the office only when the consultation is sent again with the same `id`. If the consultant edits a consultation after sending, send it again.
- **A person the office already has keeps the name the office saved.** The studio's `consent` answer replaces the earlier one.
- **Phone number is the identity.** If the studio app has a customer without a US phone number, we cannot match them; ask the office what to do before sending such customers.
- **Nothing sent here is ever shown to a master**, and none of it is printed.
- Photos are re-encoded to WebP and thumbnails are made on arrival; the original file is not kept.

---

## 10. Test checklist (do this before going live)

1. `ping` with the right key answers `ok: true`; with a wrong key answers 401.
2. Send one consultation **without** photos. The answer has `ok: true` and an `open_url`.
3. Open `open_url` on the iPad. The customer's card is on Front desk, with a "From the studio" box showing the choices and notes.
4. Send the **same** consultation again (same `id`). It still shows one consultation, not two.
5. Send photos. The card shows them (`photos_saved` matches what you sent).
6. Send a **second consultation for the same phone number** with `visit: 2`. It joins the same person, not a new one.
7. Send a consultation with a bad phone number. You get 422 and a clear message.
8. Switch the Pi's internet off, save a consultation, switch it on. It is sent by itself and opens correctly.

Please test with a made-up customer (for example "Test Customer", phone 5550100000) and tell the office so it can be deleted afterwards.

---

## 11. Questions the studio side should answer for the office

These do not block the build, but the office needs the answers:

1. **Consent:** does the studio app ask the customer "may we contact you"? If yes, send `consent` and `consent_text`. If not, leave them out.
2. **Names:** is the customer's name one box or two? Two is better (`first_name`, `last_name`); with one box we split at the first space.
3. **Second and later visits:** will the studio app send a new consultation (new `id`, `visit` 2, 3...) for each visit, or update the first one? Either works; tell the office which.
4. **Reference code:** is `ref` (for example `M-1042`) unique per customer or per consultation?
5. **Who opens it:** is the iPad always the same one, and is it signed in with the studio password (limited sign-in, once)?
6. **Test data:** a real example of one consultation (names and phone can be made up) so the office can check the "From the studio" box looks right.

---

## 12. What the office does (for reference)

- Copies the secret key from Settings > Studio link on the live site and gives it to the developer.
- Gives the studio the studio password (Settings > Studio link, section 4) to sign the iPad in once.
- After a consultation arrives, starts the customer from the Front desk card and adds the items. The event date from the studio is carried onto the order.
- Can press "New key" on the Studio link page at any time if the key leaks; the studio app then needs the new key.

Questions about the connection: ask the office to send the exact request and the answer (without the key) and we will look at it.
