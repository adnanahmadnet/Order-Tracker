# 04 - Screens and Flows

All screens are mobile-first, with big buttons. The office side is English only; the master's screens have an English / اردو / বাংলা / हिन्दी button (16-17 Nov 2026, see the last section). "It doesn't have to be pretty, just functional."

## Admin screens

### A1. Order list (home)
- All active orders in **priority sequence** (1, 2, 3...).
- Each row: order number, customer name, assigned master, both due dates, current progress, colour band.
- Colour coding: **red = urgent**, **green = coming due**, **blue = low priority** (final thresholds to confirm).
- Move up / move down buttons on each row (drag and drop later). Moving an order up makes it more urgent.
- **Seen** tick per order showing whether (and when) the master opened it. This replaces the WhatsApp "read" tick Anas uses today.
- Badge counts: photos waiting for review, shipments submitted.
- Filters: master, status. Button: New order.

### A2. Create / edit order
1. Enter customer name, order number (no design number here since 30 Nov 2026: it is typed on each item), **My due date**, optional **Event date** (admin only; the Customers list shows it with the days left), **Karigar due date**, and assigned master.
2. Tick which items this order needs (Sherwani, Kurta, Pants, Pagri, Shoes, Shawl, Vest...). Unticked items are skipped, and the same item can be added twice.
3. For each ticked item, the app shows that item's **pre-built template form** (design number, fabric, colour, embroidery notes, measurements, reference picture...).
4. On save, if any item field is empty the app lists what is missing, for example "You haven't given sleeve length", and saves nothing until it is filled.
5. Saving adds the order at the end of the priority sequence and may notify the master.

### A3. Template builder
- Create, rename and delete main categories and sub-categories (Men > Sherwani, Ladies > Sharara, Shoes, Bomber jackets, Toys...).
- Per sub-category: add, remove and reorder fields. Field types: text, number, date, picture, yes/no.
- Per field: required or optional.
- Per stage: add, remove and reorder, and mark **photo required**.
- Must be easy: Anas should add a new sub-category such as Indo-western without a developer.

### A4. Review queue
- Photos waiting for approval, newest first, with order and item context.
- Actions: **Approve**, **Reject** with comment. A voice note was floated (later).
- Approval unlocks the next stage and notifies the master.

### A5. Masters
- Create or deactivate a master, generate the personal link, set or reset the PIN.
- Button to copy a prefilled WhatsApp message with the link.

### A6. Archive
- Completed and cancelled orders, read-only, rarely used.

## Master screens

### M1. PIN screen
Open the personal link, enter the personal code (one large input; numbers and letters allowed, e.g. `1234A`), and go to the dashboard.

### M2. Dashboard
- The master's assigned orders in **Anas's sequence**.
- Cannot reorder. Priority shown by colour band.
- Row: customer name, **Karigar due date** only, current stage, item count.
- Badges: **New** (not opened yet), **Updated** (Admin changed details or the Karigar due date since the master last looked), **Moved up** (priority raised).
- Cancelled orders show "Cancelled" until they time out.

### M3. Order detail (read-only)
- Item boxes: each item (Sherwani, Kurta...) shows its heading and description, all field values, all measurements, and reference pictures.
- Measurements appear in a compact card that fits one phone screen, so the master can **screenshot it and send it to a karigar** on WhatsApp (Anas asked for this).
- Buttons: Print, Open stage actions.

### M4. Stage actions
- Shows the current stage for an item.
- If the stage requires a photo: **Take / upload photo** (camera opens directly), then the status shows "Waiting for approval".
- After Admin approves, a **Mark complete** button appears and the next stage unlocks.
- If rejected: the comment is shown and the master uploads again.

### M5. Shipping checklist
- Finished items of all the master's customers are in his **cart** automatically; he can take out any he is not sending today.
- Tick each item to confirm it is physically present.
- Optionally take a photo of the packed items as proof.
- The **bill** photo and a packed-items photo are optional: in the "Before you send" list each has a round plus that opens the camera (17 Nov 2026; before, they were two sections of the page).
- **Submit** works once all ticked items are confirmed. The bill photo is optional (16 Nov 2026).

### M6. Print / export
- Prints or exports PDF: **one page per item type per order**.
- Admin can configure which items share a page (for example Pagri + Shoes), to save printing cost.
- Measurements and attached pictures **auto-resize** to fit one page.
- Print-friendly black and white layout.
- **Print tailor slips** prints only the tailor slips page, the same way.
- **Print** prints the same PDF as Download PDF (16 Nov 2026), so the paper looks the same on every phone: on a computer the print window opens, on a phone or tablet the PDF opens to print from there (iPhone: Share > Print).
- **Download / share PDF** button. Masters often print at an internet cafe or print shop, so they need a PDF file they can send on WhatsApp, not only the phone's print dialog.

## Key flows

### Create and assign an order
Admin creates order -> ticks items -> fills templates -> assigns master -> order joins end of sequence -> master gets WhatsApp message (optional) -> master sees it on dashboard.

### Reprioritise
Admin moves an order up -> sequence renumbers -> master's dashboard re-sorts, and the order shows as urgent. Admin can also change due dates; the change is reflected immediately.

### Photo gate
Master completes work -> uploads compressed photo -> status `pending` -> Admin approves or rejects with comment -> if approved, next stage unlocks and the master is notified; if rejected, the master re-uploads.

### Shipping
Finished items go into the master's cart (all customers) -> he uploads one bill -> submits -> Admin receives a copy of the bill and the shipment record. The bill photo is optional; checkout is blocked only until the items are ticked as present.

### Cancel an order
Admin sets the order to cancelled -> master sees "Cancelled, stop work" and is notified (they may be mid-work) -> it later moves to archive. It is never hard-deleted.

### Admin alerts
Admin is alerted when a photo is waiting for review and when a shipment is submitted (badge in the app; WhatsApp optional).

### Reminders
If an order is overdue or has had no update for a set period (for example a week), it is flagged in colour, and optionally a reminder is sent to the master.

### Remake
Admin opens the customer, opens **Remake items**, ticks the items that must be made again, writes why, and presses **Send back for remake**. The order goes active again (late, because the due date is unchanged), the master is told through the usual WhatsApp banner and sees a "Remake" tag and the reason. When the item is finished again it goes into the master's cart and is sent in a new shipment.

### Customers list
Filter chips (overdue, urgent, coming due, on time, work stages) plus **Sort by due date** (earliest Karigar due date first; the up/down arrows rest while it is on). The up/down arrows swap an order with the one next to it in the list, whatever its master. An overdue order's whole card turns red (red-tinted background and border, a glowing red dot), not only its due date box.


## Items page order
Admin can drag the categories of a group (Kurta, Pants...) into any order with the dots handle; the order is saved at once and also used in the sidebar and when choosing items for a customer.

## Order PDF
Customer form: "Order PDF" box under the masters (choose a PDF, saved with the customer; View and Remove for saved ones). Master order page: "Order PDF" with a View button per file.

The Masters page shows each master as a card: name and status, progress (items, made, percent), his link with Copy, Send link on WhatsApp, Set PIN, New link, Deactivate, Delete.

## Item builder additions (12 Nov 2026)
- Group of boxes: per box a name, "Words or numbers" / "Numbers only", and "Pictures next to it". A field has a "Kind of box" choice (words, long writing, measurement, or a From-the-order box such as Design number); the box keeps what customers already typed.
- "Copy fields from another item" in the builder; "Make a copy" at the bottom of an item page; "Copy this group with its items" on the Items page.

## Drafts and Send (12 Nov 2026)
- New customer: "Save, send later" (draft) or "Save and send to master". Saving a draft goes back to the Customers list with a "Draft saved" notice; on a draft's page there are "Save draft" and "Send to master". The Customers list tags drafts "Draft, not sent" and has a Drafts chip.

## Notes pictures and Paragraph (12 Nov 2026)
- Under "Extra notes for this customer" there is always a picture box; saved pictures can be removed. The master sees them under the notes.
- The item builder has a "Paragraph" tile (free writing, pictures switched on from the start).

- Fields that allow pictures show a small + at the end of the box (same row); chosen pictures appear below it. Ctrl+V works in the box.

## Compact customer form (12 Nov 2026)
- Customer details three to a row, Order PDF on one row, the item picker one row per group, item fields in a grid (numbers four to a row, text three, long writing two). The notes box shares its row with the picture +.

- Admin customer page: an item's steps are shown side by side as numbered boxes with a status colour on top; an opened box takes the whole row.

- Item builder: "All fields at once" switches Warn if empty and Master can fill on or off for every field. Only fields with Warn if empty get a red * on the customer form and block sending.

- Measurement fields accept words as well as numbers; the unit (No unit, Inches, Meters, Centimetres) is chosen per field in the item builder.
- Picture fields on the customer form have a dashed spot: on a phone press and hold, then tap Paste; on a computer click and press Ctrl+V; or drop a file on it.
- A picture pasted into any text or number box on the customer form stays under that box (also for the master and in print). A sent customer's page has the WhatsApp buttons to tell each master about the new or changed order.
- On the customer form a field with pictures is framed, with its pictures right under its own box.
- Steps have a "Should take N days once started" box (item builder custom steps and the saved steps editor). The office sees the finish date and "Late by N days"; the master sees only the days.
- Masters page: "Your WhatsApp number" box (it was where masters' questions went; the master's "Ask the office a question" button was removed on 17 Nov 2026, so nothing uses the number now).
- Item builder: "From the order" tiles Customer name, Order number, Design number and Delivery date (start filled from the order; the office can change them).
- Master order page: empty fields are hidden; a "Warn if empty" field that is empty shows its name with a blank box.
- Master home: the whole order card opens the order (no Open order button).
- A text box takes several lines (Enter = new line; pasted lines stay apart) and the master sees each line on its own line.
- The printed measurements table holds number and word boxes together in form order; a unit is added only after a plain number.
- Printed sheet / PDF: each item ends with a "Cut here - tailor slip" box (customer name, order number, measurements in short names, notes, no dates). Builder: short name per measurement box, a Notes line tile, and a notes line option on a group of boxes.
- A field that has pictures takes a full row on the customer form (field on top, pictures under it).
- Customer form: back to the earlier look (two columns, larger labels); the new features stay.
- Sending with a "Warn if empty" field still empty: the first press shows the list and sends nothing, the next press sends anyway.

## Design Category, now Product (13 Nov 2026; renamed 4 Dec 2026)
- Sidebar: Design Category, after Masters. The page has an "Add a design" form (design number, notes, pictures) and a grid of design cards; a card opens its edit page (change the number or notes, add or remove pictures, hide from the customer form).
- Customer form: the item's **Design number** box is a dropdown of these design numbers, with the chosen design's pictures shown small under it. Press Save and the pictures are copied onto the item. The master sees them under "Reference pictures" at the end of the item (after the form and the steps); print and PDF include them.

- Customers list (13 Nov 2026): the small "Steps N of M" progress card on each customer card was removed by request; the "Fields" card and everything else stay. The master home cards still show "Steps N of M" as a pill.

- Pictures (13 Nov 2026): every picture the office adds has a cross to remove it (waiting, saved under a field, under the notes, in a design). The master has none: he cannot delete.

- Print and PDF with pictures (13 Nov 2026): a short answer with up to 3 pictures stays in the measurements table with its pictures small inside its box; the PDF draws the table row by row; the Pictures block can continue on the next page.

## Measurement layout like the tailor's sheet (13 Nov 2026)
- The tailor slips are collected on a "Tailor slips" page at the end of the printed order (14 Nov 2026; the karigar paper stays under its item). The print page (office and master) has a "Download tailor slips" button next to Download PDF that downloads only that page (shown only when the order has a slip). Each slip copies the tailor's own paper: "Customer Name X   Item Measurements", then rows of names (underlined) with the value under a line and a small note under a box if there is one. The main sheet keeps its ruled table. Row size is set in the item builder ("Boxes in one printed row" on the Measurements heading or group, "Starts a new row" on a box). On the customer form every measurement box can have a small note under it (for example Add 1 inch); the master sees it under the box.

## Printed slips (14 Nov 2026)
- Item builder, below the Steps: "Printed slips". A dropdown chooses what the printed order has at the bottom of each item: Tailor slip (default), Karigar paper, Both, or No slip. For the karigar paper the office drags the boxes of the form into rows (Add a row; boxes in "Not used" do not print). The printed order then has a second cut-off paper: the customer name and order number, then rows of short names (underlined) with the value under each, for the master to copy by hand.
- What goes on the tailor slip: each field has "Print on the tailor slip" (on by default under Measurements; "All fields at once" has an On tailor slip row). Under Printed slips, "Also on the tailor slip" adds Design number, Colour and Item count (1 of 2) to the slip's header line.

- Links for masters (14 Nov 2026): on the client's machine https is served on the same port 3002 (`deploy/linux/setup-https.sh`, undo with `rollback-https.sh`); `APP_URL` is the https address, so WhatsApp links are blue and open when tapped. Everybody, the office included, then uses the https address.

## Urdu, Bengali and Hindi on the master's screens (16-17 Nov 2026, client request: "they do not understand English")
- A pill button **English | اردو | বাংলা | हिन्दी** sits at the top right of every master page (also on the code screen). The choice is kept on that phone (`localStorage` key `master-lang`) and the next visit opens in the same language. Printing (`/print`) has no button and stays English.
- Urdu on: every text on the page is swapped for Urdu and the page reads right to left, in the Noto Naskh Arabic face. Bengali on: the same, left to right, in the Noto Sans Bengali face (standard Bengali, also fine for West Bengal). Hindi on: the same, left to right, in the Noto Sans Devanagari face. Switching back to English puts every text back exactly as it was.
- How: `src/components/LanguageLayer.tsx` (in `src/app/m/[token]/layout.tsx`) walks the text of the page, also placeholders, titles, aria-labels and alt text, and watches for changes (a refresh, a step finished). Nothing is translated on the server, so the English page is the page.
  1. The words of the app itself come from the hand-written lists in `src/lib/urdu.ts`, `src/lib/bengali.ts` and `src/lib/hindi.ts` (words, months, history lines like "Naseem finished Cutting", dates like "12 November 2026", numbers kept). They are exact, free and work offline.
  2. Any other text (field names, notes, step names, colours the office typed) is asked from `POST /api/m/[token]/translate` (needs the master's code), which uses Google Cloud Translation (`GOOGLE_TRANSLATE_API_KEY`) and saves each answer per language in the `text_translations` table, so a text is translated once per language. Without a key those texts stay English.
- Never translated: anything inside `translate="no"` (customer names, design numbers, the master's name, the cart lines), numbers, codes, links, and the printed sheet and the PDF, which stay English.
- Write new master-screen sentences as ONE piece of text (a template string), not as pieces around `{values}`, and add it to both lists with `{n}` where a number goes. Wrap names in `<bdi translate="no">`.

## Pictures for the steps (17 Nov 2026)
- On the master's screens a step has a picture, with its name small next to or under it: scissors (cutting), a spool of thread and a needle (stitching), a sewing machine (embroidery), magnifier with a tick (quality / final check), hanger (trial), box (packing), truck (shipped), clipboard (order received), iron, button, tape, cloth, drop. A step whose name has no known word has no picture.
- The progress bar of an order or item shows them in circles (done = filled with a small green tick, now = ringed, to come = pale), the names under them in small writing; with many steps the bar swipes sideways when they do not fit (no scrollbar is drawn). On the order page each step box is a big picture with the name beside it, a tick when done and a lock when it cannot be done yet. "My pending work" cards and the "To make" chip show the picture and the words.
- The four tiles of the master's home page are a picture with the name small under it and the count in the corner (hanger = items, clock = my pending work, truck = cart, tick = finished). "I have seen this order" has an eye, "Mark complete" a tick.
- The master's "Ask the office a question" button was removed (17 Nov 2026).
- The picture comes from words in the step name (`src/lib/step-icon.ts`).

## Master order page: tidier steps (17 Nov 2026)
- The order card has no "In Progress" label (only Completed or Cancelled). The days-left chip is bigger.
- A finished step folds up into one row (picture, name, tick); tap it to see its notes and pictures. Steps still to do stay open.
- "Add note" and "Mark complete" are smaller buttons, not full width.

## Step buttons and the shipment photos (17 Nov 2026)
- On the master's order page "Mark complete" is at the end of the step's row, next to its name. A note is optional: tap the round plus under the step to write one.
- On the cart page the two photo boxes are gone; the bill photo and the packed-items photo are plus buttons on their rows in "Before you send".

## Green and red steps, tick or cross in the cart (17 Nov 2026)
- On the master's order page a finished step is a green card, the step to do now a red card, and later steps a paler red.
- In the cart the red cross to take an item out is only in "Your shipment". In the "Pending shipment" list an item that is in the shipment has no button; an item that is out has a red row and a green tick that puts it back. The "Add" button is gone.

## Cart layout (17 Nov 2026)
- On a wide screen "Your shipment" is on the left and the finished items are on the right, under the heading "Pending shipment" (before: "What are you sending?"). On a phone the items come first, then the shipment panel.

## Master History (17 Nov 2026)
- A **History** tile next to Finished opens a list of everything the master has sent, newest first. Each is a folded row (the date, who it was for); tap it to open the customer, design and items, each in its own small box, and a small bill picture with a small Download bill button and the packed-items picture. It stays after the orders are completed (Finished does not keep them). "Sent back" marks an item that came back for a remake. "No bill photo" when none was taken.

## Finished hidden, smaller on a phone (17 Nov 2026)
- The Finished tile is hidden on the master's home page for now (the page still exists). The home tiles are Items, My pending work, Cart and History.
- On a phone the master's screens are a little smaller (text, buttons, tiles). Wider screens are unchanged.

## Narrow phones (17 Nov 2026)
- On a narrow phone the step names under the progress bar no longer overlap (the bar swipes sideways when needed), and in a step card the name is shown in full with "Mark complete" on the next row when it does not fit beside the name.

## Pending shipment (17 Nov 2026)
- In the cart an item is shown once: in "Your shipment". "Pending shipment" only lists items the karigar took out with the cross (a red card with a green tick to put it back); it is hidden when nothing is out.

## Live board: dates, links, sorting (22 Nov 2026)
- Each pending order on the Live board shows My due, Karigar due and Event (with days left). Tapping an order, in the stage columns or in the Pending list, opens that customer.
- The Pending list has Sort by Karigar due / My due / Event date buttons (orders with no event date go last by event) and a "Show all" link instead of "+N more". The board is for the office only: it shows My due date and Event date, so keep it off any screen a master can see.
- The customer form and the Customers list also have the optional Event date (see A2 and rule 2).
- The chosen date is tinted in every row; pressing the chosen Sort button again turns the order round (earliest first or latest first, arrow on the button). A line under the heading says what it is sorted by, and tells when every order has the same date.
- An **All (N)** button next to the Sort buttons shows every pending order, and pressing it again goes back to the first 14.

## Order video (23 Nov 2026)
- The customer form has an **Order video** box under the Order PDF box: choose one or more videos (MP4, MOV or WebM, 50 MB each); they are saved with the customer. The customer page lists them with Watch and a cross (asks first).
- The master sees a **Video** block on his order page with a player; the video downloads only when he taps play. He cannot add or remove videos. The video is not part of the printed sheet or the PDF.
- The Order PDF and Order video boxes sit side by side on a wide screen and one under the other on a phone.

## Undo a step (23 Nov 2026)
- 30 Dec 2026: the office's "Finished by mistake? Reopen this step" is removed from the customer page; only the master's Undo remains.
- On the master order page a finished step is folded; opening the **last step he finished** shows "Pressed Mark complete by mistake? Undo this step". The step opens again and the next one locks again. It cannot be undone once the item was sent, or if a later step is finished, or if the office finished it. The office has "Finished by mistake? Reopen this step" on the last finished step of an item. The history shows "reopened".
- **All (N)** shows every order and clears the sort: no Sort button is lit and no date is tinted. Pressing a Sort button after it sorts all orders; pressing All again returns to the usual list.
- On the master home card the progress bar is one bar: when the order items have different steps (Sherwani and Shoes) it shows the first item steps only, never the steps of the others mixed in; when all items have the same steps it is the merged bar (24 Nov 2026). The order page shows each item own bar.
- Master home card: the items are chips, and Due date + Steps N of M sit in one soft box with a calendar icon (24 Nov 2026).
- Master step card: tile, name and days, full-width Mark complete, then Add image and Add note as full-width buttons (24 Nov 2026).
- Item cards, item lists, the cart and each item's printed page show the item's own design number when its Design number box is filled, else the order's (30 Nov 2026).
- Customer form: with two items of the same kind, a "Copy from another item" card (a button named after the other item) fills one from the other, with the pictures under the boxes (not the design number or reference pictures); the office changes what differs and saves (30 Nov 2026).
- Master "My pending work": each step has Mark complete (or says why it cannot be finished yet); after it the page shows "Step finished." with Undo this step (30 Nov 2026).
- Customers list: the design number beside the name is the top item's; with more, "+N" shows the others side by side and "Show all design numbers" does it for every card; a number opens the customer at its item (1 Dec 2026).
- Admin sign-in: "Change password" asks for the current password and the new one twice, then goes back to sign-in (1 Dec 2026).
- Customer form: each item has a switch "Show design number on main screens" in its card header. The master's home card, order page and pending work show the same numbers as the Customers list, with "+N" for the others; a number opens the order at its item (1 Dec 2026).
- WhatsApp buttons (banner, Masters, Reminders) open WhatsApp in the same window, not a new one (1 Dec 2026).
- Live board: a Master row (All masters, or one master, with order counts) filters the whole board; the address `/live?master=<id>` opens it for that master (1 Dec 2026).
- Reminders: tiles (Overdue, Due soon, No update, Late steps) filter the cards; each card shows the reasons as coloured tags and a WhatsApp button for the master (1 Dec 2026).
- Extra notes (1 Dec 2026): one card with the writing box, its pictures in a row and an "Add pictures" button inside the same frame.
- Design number on an item (3 Dec 2026): type a number (number only), or Choose existing from the library, then answer "Add the default pictures?" (Yes / No, only the number).
- Product (4 Dec 2026, was Design Category): tabs All / Mens / Womens plus added sections (the Section dropdown has Add section: a name box with a tick and a cross; added sections also have rename and delete, delete asks first and moves the designs to Mens); each design has a section and a reference price only the office sees; Choose existing on an item opens on the item's section and shows the price.
- 4 Dec 2026: search boxes on Customers, Finished/Archived, Shipments, Product and the master's History; Name and WhatsApp number on each master card; Change password in the sidebar; Cancel and Mark complete ask first, Make active again on a closed customer; Delete this draft; up/down arrows on a customer's items; Group dropdown on the item page; Take back on a sent shipment item; coloured icons.
- 5 Dec 2026: on the Customers list, the master home page and the Live board the Karigar due date box turns pink to red in the 7 days before the date and flashes; on the date and after it the whole card is red, without flashing. The Due colours page (`/admin/due-colours`) in the sidebar, called Due date colour, sets the days and the flashing speed.
- 7 Dec 2026: the Due date colour page also has a **Flashing** switch (off = nothing flashes anywhere; the days and speed are kept) and a **Shades** chooser with six ready-made light-to-dark sets (Pink to red, Rose, Coral, Red, Soft blush, Berry). It also has **What is coloured**: Date first, then the whole card (as before, the default), Date only, or Whole card. The sample cards are small cards with a date box and show a choice at once; Save keeps it for the Customers list, the master home page and the Live board.
- 8 Dec 2026: pictures the office adds are stored sharper (2400 px, about 1 MB) and print about 1.75 times bigger. The Due date colour page has a second panel, **Picture size on the printout**: four bars (Reference picture, Other pictures, Picture under a box, Picture in a measurement box, in mm), a sample order drawn to scale on A4 pages that changes as a bar moves and says how many pages it takes, **Usual sizes**, and its own **Save picture sizes**. The print view and the PDF use the saved sizes. The page is now called **Color and Pictures Setting** in the sidebar and its title (same address); the colour settings sit under a "Due date colour" heading.
- 7 Dec 2026: the customer page, the New customer page and the Steps editor pages have a back link above the title (All customers, or Finished / Archived for a closed customer; All steps).
- 9 Dec 2026: the master's home page has a fifth tile, **Dashboard**, which opens his own dashboard page: four count tiles (Orders, Late, Due this week, Ready to send; each opens its list), a "Steps N of M" bar over all his orders, a **Needs attention** list (late orders, and orders with no update for 7 days) and a **Due items** list (unfinished items due within 7 days). Late steps are not shown to him. The home tiles are narrower: three to a row on a phone, five from 640 px.
- 9 Dec 2026: master "My pending work": Mark complete sits next to the step's name and the Take photo button is gone. When the office asked for a photo on the step, pressing it opens a pop-up: Take photo (sent, then the step is finished; a photo that needs approval waits), Finish without a photo (only when the photo is optional), or Not now. The card title reads "18) Bilal".

## Cart grouped by order (11 Dec 2026)
- In the master's cart the items sit under their order: a bar with the order number, the customer and the item count, then the items. Tapping the bar folds or unfolds that order's items; all start open. "Your shipment" and "Pending shipment" are both grouped this way. The cross, the tick, the photos and Send are unchanged, and a folded order's items are still sent.

## Cart: check every item before sending (11 Dec 2026)
- The cart's button is **Continue**. It opens "Is every item here?": the items of the shipment under their orders, each with a tick box. Ticks inside one customer are free. A tick on another customer made sooner after the last tick than the office allows (Color and Pictures Setting > Cart check, usual 2 seconds) is not taken: a pop-up asks him to confirm that item by name (changed 12 Dec 2026; no countdown is shown). **Send to shipping** works once one item is ticked, and sends only the ticked items; the others stay in the cart (12 Dec 2026). **Back** returns to the cart. The bill and packed-items photos are optional unless the office makes one a must on Settings > Cart check (12 Dec 2026): the row then says Needed and Continue stays off until the photo is added. The office page once called Color and Pictures Setting is now Settings.


## Front desk (14 Dec 2026)
- **Tablet page** `/desk/<token>`: Welcome, four boxes (first name, last name, email, phone number), the permission tick, Save; then "Thank you" for 8 seconds and an empty form for the next customer. Nothing else can be reached from it.
- **Office page** Front desk (sidebar, under Customers): the tablet link (Copy, Open the form, New link), search, and a card per sign-in with Start customer and Delete (the "May contact" tag was removed on 24 Dec 2026).
- **Flow:** the customer signs in at the counter -> the office opens Front desk -> Start customer -> the customer form opens inside that card, on the same page (18 Dec 2026), with the name filled in: the customer details (no Masters box: the master is chosen later on the customer's page, before sending), every item to tick, and for each ticked item only its design number and a pictures area (no Order PDF, no Order video); while it is open the page shows only that sign-in -> **Save and go to Contracts**: saved as a draft, shown on the review page for the customer to sign, and the Contracts page opens. The other item boxes are filled later on the customer's page, then it is sent to the master. The "From the front desk" box stays on that customer's page.
- This is the first of five modules (contract template, review contract page, contracts record, POS); the others are not built.

## Contract (14 Dec 2026)
- **Office page** Contract (sidebar, under Front desk): the form on the left (title, words under the title, order details to show, terms, the sentence the customer agrees to, Save contract) and the contract drawn on the right for the customer saved last, changing as the office types.
- **Item builder:** each field has "Show on the customer's contract", and "All fields at once" has an "On contract" row.
- The customer-facing review page and the signature are the next module.

## Review page and signing (14 Dec 2026)
- **Tablet page** `/review/<token>`: the contract, "Sign here" box with Clear, Confirm; then "Thank you" for 8 seconds. "Nothing to review right now" when there is nothing to sign. It refreshes itself.
- **Flow:** the office saves a draft (it shows on the review page by itself) or presses **Show on review page** on a customer -> the customer reads and signs on the tablet -> the customer's page in the office says "Customer confirmed" with **See signed contract** -> the office goes on as usual (pictures, master, Send to master).
- **Office:** the Review page panel on the Contract page (link, what is showing now, Back to latest draft), and the contract box on each customer's page.

## Contracts (15 Dec 2026)
- **Office page** Contracts (sidebar): the Review page panel, search, tabs All / Waiting / Approved / Changed, and a card per customer with See signed contract and Show on review page. The contract template is opened from a button on this page.
- **Signed contract page:** the frozen copy with the signature, Open customer, Print Order Form and Download Order Form (PDF).
- **Customers list:** "Customer confirmed" or "Changed since signing" next to the name.

## Order Form look of the contract (15 Dec 2026)
- The contract follows the shop's paper Order Form (see business rule 111). The customer form in the office has a section "For the customer's order form" with seven boxes: Delivery date range, Deposit, Mailing address, City, State, Event type, Price.
- **Print Order Form** and **Download Order Form** are in the contract box on each customer's page: the signed copy while nothing changed since, otherwise today's details with empty signature and date lines.
- 30 Dec 2026: the contract box (status, Print / Download Order Form, Show on review page) is no longer on a customer page. The signed-copy page and the tablet review page stay.

## Items arrived (15 Dec 2026)
- On a customer's page in the office, once items were sent: tick the items received and checked, read the message, press **Send WhatsApp to customer**. WhatsApp opens with the text ready. The page remembers when each item arrived and when the customer was told; "I did not send it" takes the last one back.
- **Shipments** shows "Arrived, customer not told" or "Customer told <day>" next to each customer.
- The customer form has a **Customer phone** box (filled from the front desk when there is one).

## POS (15 Dec 2026)
- The tablet form needs a phone number (10 digits); the email is optional.
- Front desk cards show "In POS" with the time and the store credit, or "Not in POS" with the reason and Try again. With no key set the page says "POS not connected" and shows none of this.

## Front desk sign-ins on Customers (15 Dec 2026)
- The Customers page shows "New from the front desk (N)" on top: the sign-ins with no customer yet, each with Start customer. The Front desk row in the sidebar shows the same count.

## Receiving (17 Dec 2026)
- **Employee** (`/r/<token>`, code first): number tiles (items waiting, received today, not the same), tabs To receive / Received, a Find box, a card per customer with a progress bar, each sent item a fold-out row with its state, and the items not sent yet in a grey "Not here yet" list. A sent item opens to its checked boxes, two to a row on a tablet, each shown as "<name> = <ordered>" ("lower chest = 32") with "Good to go" and a Raise issue button that turns the box red and opens a box for what is wrong (there is no box to type a count), then the buttons Received / Save / Not received (once he raised an issue on an item not received yet, also **Report issues, don't receive**: the office gets his issues, the item stays waiting), and on an item not received yet **Not in the box** (asks first, optional words; the item then shows a red "Not in the box" tag and has Take back the report). An unsent item says "In production" (with the step) or "Finished, not sent yet".
- **Office:** sidebar row **Issues Raised** (`/admin/receiving`; it was called Receiving) with a badge of open issues. The page has number tiles, lists the differences grouped by customer (item, box, ordered, received, who counted it and when, or "Not in the box" for an item that was sent but not found; Dealt with; a second tab for the ones dealt with) and the receiving staff (link, code, New link, Deactivate). A customer with open differences has a red box on its page. In the item builder every box has **Check when it arrives**.
- 18 Dec 2026: Product redesigned (same rules). The list has number tiles (designs, pictures, no picture yet, hidden), Add a design folded into one bar, the section tabs and search in one bar, and bigger picture cards with the section, picture count and price on them. A design page has its pictures on the left (the first one big) and its details on the right, with the hide button in its own box.
- 18 Dec 2026, Product fixes: design numbers are saved in capitals; a number already in the list shows its message in the form and nothing typed is lost; a form waits while a picture is being prepared; the cross on a saved design picture asks first; a picture that could not be saved is reported.
- 18 Dec 2026: Steps redesigned (same rules). The list has number tiles and one card per set with its steps drawn as a line (picture, name, work image tag, days), the items using it, and a Delete that asks first. The editor shows each step as a card on a numbered line with the work image as four buttons, and a "How the master sees it" panel beside it.
- 18 Dec 2026: Change password redesigned (same rules). Signed in it is a normal page with notes beside the form; each box has an eye, a checklist turns green as the new password is good, and a wrong current password no longer empties the boxes.
- 19 Dec 2026: Shipments redesigned. Four tiles on top that also filter (new, on the way, arrived and customer not told, with a problem), a chip per master and the search. Pressing a customer opens it in place: the items sent with where each stands, the bill and the packed photo; no measurements. A small link still opens the customer's page.
- 19 Dec 2026: each shipment has "Your files": the office adds pictures and PDFs (Add files), opens, downloads, renames (pencil) and deletes (bin, asks first) them. Only the office sees them.
- 19 Dec 2026, the receiving employee: each box to check is one card, one under the other, with a tick (right) and a cross (wrong, the card opens for his words) instead of the Raise issue button. A card starts as "To check"; "All are right" ticks them all.
- 19 Dec 2026: the office sidebar is two panels: a slim dark rail with Home, four section icons (Customers, Production, Follow up, Settings) and Log out, and a white panel that lists the pages of the chosen section, with count badges and what is waiting.
- 21 Dec 2026: saving a changed item form (Save item, the small Save, a set of steps) asks "Change the saved orders too?": Yes, change them too / No, keep them as they are / Cancel. A kept customer's item says "This customer kept the old form." with Update from the item.
- 21 Dec 2026: Items page, "Or pick a usual item" under each group's Add an item: the usual products of the group's gender by family, ticked when the group has one; pressing one adds it. The item page has a "Kind" dropdown.
- 21 Dec 2026: sending or saving a sent customer warns once with "Check the lengths:" when a Kurta is not shorter than its Sherwani; the two boxes are marked; pressing again saves anyway.
- 21 Dec 2026: Settings has a fourth panel, Items and checks: what happens when an item form changes, the usual items on or off, the length check on or off, and by how much it must be shorter.
- 21 Dec 2026: the office sidebar is one column: New customer, a Find box (pages, item types, customers by name or order number), Pinned pages (a star on a page), Home, then Customers / Production / Follow up / Settings folding open and closed, and Log out. On a computer it can be made small (icons only; a section icon shows its pages in a pop-out; a double click on a section or Home makes it small).
- 21 Dec 2026: Settings has a Theme panel: six ready-made themes, your own main and menu colour, a light or filled menu, and light or dark. It shows at once and is kept on that computer only; masters and printouts do not change.
- 29 Dec 2026: Settings also has a Size panel under Theme (six sizes from Very small to Very large, with a sample) for the office pages; kept on that computer only.
- 30 Dec 2026: on Settings > Theme the Menu (Light / Filled with colour) and Brightness (Light / Dark) choices are picture tiles instead of small toggle buttons.
- 21 Dec 2026: Items page redesigned: three tiles on top, one card per group with an Edit group button (rename, colour, copy, delete after a question), the items as tiles in a grid that can still be dragged into order, and one row under them to add an item or pick a usual one.
- 21 Dec 2026: customer form, "Copy from another item" lists every other item that shares a box name, also of another kind; only the boxes with the same name are filled.
- 21 Dec 2026: customer form, the "Check the lengths" warning also lists two different items that have the same length; pressing the button again saves anyway.
- 21 Dec 2026: the length warning on the customer form is a pop-up with Change it and Save anyway (it also shows when a draft is saved).
- 21 Dec 2026: customer form, the boxes of an item are one to a row: name on the left, box on the right, the small note of a measurement beside its box; stacked on a phone.
- 21 Dec 2026: customer form, Customer details and the order form boxes are one to a row (name left, box right), and an item's Steps are one step to a row with Mark done at the end.
- 21 Dec 2026: customer form, each box name is a small capital label with a purple dot, and "For the customer's order form" is a highlighted band.
- 21 Dec 2026: customer form, item card header: colour tile with the first letter, status tags, a Design chip, one progress bar, the arrows in one group, measurements as chips when closed.
- 21 Dec 2026: customer form, an item already sent shows a small lock ("Already sent, cannot be removed") in place of the Remove cross.
- 21 Dec 2026: customer form, "Download all" under a box with saved pictures is a highlighted purple pill.
- 21 Dec 2026: customer form, the date boxes open the app's own calendar (month arrows, Today, Clear) instead of the browser's.
- 21 Dec 2026: the Contracts page is called "Order form" in the sidebar, its title, back links and the Front desk save button (address unchanged).
- 28 Dec 2026: the Order form page (sidebar row, record, review-page controls, template editor) was removed at the user's request; its addresses go to Front desk. Signed copies and the tablet signing keep working.
- 21 Dec 2026: customer page, the WhatsApp buttons are one slim bar (New order, Order changed) instead of two cards.
- 21 Dec 2026: customer page, each step of an item is one slim line with "Instruction and notes" as a small pill at its end.
- 21 Dec 2026: Home redesigned: welcome card, four number tiles, Due items and Needs attention cards with coloured chips, Masters as small cards.
- 21 Dec 2026: the office Home page and its sidebar row are called "Dashboard".
- 21 Dec 2026: Masters page redesigned: number tiles, one card per master (who he is and progress, his link, then small buttons that open Edit details, PIN code, New link, Deactivate and Delete one at a time).
- 21 Dec 2026: Masters, the Add a master form is one row of three boxes with a header band and Cancel / Add master at the bottom.
- 21 Dec 2026: new page Settings > Measurement rules (`/admin/length-rules`): the office adds, changes, switches off and deletes the rules checked before a customer is saved, and can put the usual rules back.
- 22 Dec 2026: Front desk form has no Customer details card and no order form boxes; the customer is saved with the name from the sign-in and no due dates, which the office sets on the customer's page before sending.
- 22 Dec 2026: each Front desk sign-in card shows the name in a header, Email and Phone as large tiles, and has Edit (first name, last name, email, phone; the permission to contact cannot be changed).
- 22 Dec 2026: the Front desk form, the New customer form and the customer page have a Body measurements block for the customer ("Add body measurements" opens it; one line per measurement with a box and a note dropdown). Settings > Body measurements edits the one list and the notes.
- 22 Dec 2026: the Front desk form has no item picker any more: body measurements, notes, Save. Items are added later on the customer page.
- 22 Dec 2026: on the customer page each measurement box of an item has a round + that lists the customer's body measurements; picking one fills that box and its small note.
- 22 Dec 2026: the Front desk form ends with Save customer and Close the form; saving makes the draft and stays on Front desk with a notice that links to the customer (it no longer opens the Order form page).
- 22 Dec 2026: on the Front desk form the Body measurements block is open from the start and shows the measurements saved last for that person.
- 22 Dec 2026: the Body measurements block ends with a Comment box and tags to tick; Settings > Body measurements has the list of tags.
- 22 Dec 2026: the Body measurements block has named comments (Add a comment; a name such as Sherwani); on the customer page a comment shows in the card of the item of that name. The Front desk form no longer has Extra notes.
- 22 Dec 2026: saving the Front desk form again changes the person's unsent customer (button "Save changes to #N") instead of making another; a new one is made only when there is none or it was already sent.

- Customer form (22 Dec 2026): the "Comment for <name> from Body measurements" strip on an item follows the form live. It shows when the item is added and changes as the comment is typed, renamed or removed, without saving first.

- Customer form (22 Dec 2026): a body measurement comment for an item goes into the item's Notes box (when empty); if the box has other words, a strip with "Put in Notes" offers it.

- Body measurements block (22 Dec 2026): each comment card has its own row of tag chips; the shared Tags row under the comments is gone.

- Item Notes box (22 Dec 2026): a body measurement comment reads "Body measurement comment: ..." with "Tags: ..." on the next line.

- Customer form (22 Dec 2026): an item's Notes box is labelled "Body measurement comment"; inside, the comment and a "Tags: ..." line.

- Customer form (22 Dec 2026): the "For the customer's order form" card is removed.

- Customer form (22 Dec 2026): the "Choose existing" design list opens over the blocks below the item instead of being cut off at the item card's edge.

- Customer page (22 Dec 2026): the Body measurements block and every item form start closed; tap one to open it. Front desk still opens Body measurements.

- Front desk (22 Dec 2026): a header card with "Open the sign-in form" and the tablet link in one bar; four number tiles (Signed in, Today, No customer yet, Customer started), three of which filter the list; "N of M shown" beside the search.

- Settings > Body measurements (22 Dec 2026): a Comments section (name plus its own tags, add / rename / remove) above "Tags for other comments". The customer form shows one card per comment set up there.

- Customer form and Front desk (22 Dec 2026): Body measurements and Comments are two blocks that fold separately; the Comments block shows one fixed card per comment set up on Settings, with no "Add a comment". Settings > Body measurements no longer has "Tags for other comments".

- Studio link (22 Dec 2026): Settings > Studio link shows the address, the secret key ("New key") and when something last arrived. A person's Front desk card and their customer page show a folded "From the studio" panel (each visit: consultant, choices, notes, photos). Front desk opened with `?name=&phone=...` finds or makes the person and opens their form. See docs/11-studio-link.md.

- First page and sign-in (23 Dec 2026): `/` is centred with the logo, the name and **Open orders**; the sign-in page is one card with the logo and name on top of the password box.

- Contact permission removed (24 Dec 2026, user request): the "I agree to be contacted ..." box is gone from the tablet form, the "May contact / Do not contact" tag from Front desk and from the customer form's "From the front desk" bar, the red "did not agree to be contacted" line from "Items arrived", and the permission line from what is sent to the POS. The database column `desk_customers.consent` stays (old answers, and the studio link still fills it) but nothing shows or uses it.

- Studio sign-in (24 Dec 2026): Settings > Studio link section 4 sets a limited password for the studio iPads. Signed in with it, the iPad sees only a plain bar (name and Sign out) and a read-only Front desk: a search box (name, phone or reference code) and the person's card with the "From the studio" box. The studio Order button's address (`?name=&phone=...`) finds or makes the person and shows that card. Every other office page, `/live` and the office API send it back to Front desk (pages) or answer 403. Front desk search for the office also finds a reference code.

## Workspaces (29 Dec 2026)
- Settings > Workspaces: the workspaces as cards ("You are here", or Open), a box to rename this one, and "New workspace" (name, its admin password twice; it starts empty and opens at once).
- With more than one workspace the menu shows the current one's name with "Change" under the app name, and the sign-in page has a Workspace dropdown above the password.
- Open on a workspace this browser is not signed in to goes to the sign-in page with that workspace chosen.

- 29 Dec 2026: Workspaces page: each workspace is a card with Rename, Change password and Delete (not on the first one) as fold-out buttons; the workspace's own password is asked.
- 29 Dec 2026: Open (and the workspace dropdown in the menu) moves to another workspace without asking its password.
- 29 Dec 2026: Workspaces page redesigned: a card per workspace with its customers, items and masters counts and an Open button; New workspace is a dashed card that unfolds.
- 29 Dec 2026: one password for every workspace: New workspace asks only a name, the cards have Rename (no password) and Delete (asks the one password), and Change password is only under Settings > Change password.
- 29 Dec 2026: office menu shortened so it does not scroll: Settings is one row at the bottom and its six pages are tabs on top of the Settings pages (and cards on a Settings page); item types are no longer listed under Items; only one section is open at a time.
- 29 Dec 2026: office menu: a dropdown under the app's name changes workspace (shown with more than one workspace); "New or manage workspaces" at its end opens the Workspaces page.
- 29 Dec 2026: with more than one workspace, a group's Edit group on the Items page has "Copy all items to <workspace>", and an item's page has a "Copy to another workspace" panel. A notice says how many were copied and how many were already there.
- 29 Dec 2026: with more than one workspace, each Front desk card has a Workspace dropdown next to the person's name (picking a workspace moves the person there at once; a dashed "Moved to" card with Undo then shows first in the list). A card whose customer has items or was sent says it stays.
