# 05 - Business Rules

These are the rules that come directly from the stakeholder (Anas) and are easy to get wrong. Each is a plain statement. Treat them as requirements.

## Orders and fields
1. Only these are built in on an order: order number (auto), customer name, **My due date**, and **Karigar due date**. Anas called the two due dates "the only thing hard-coded". Everything else comes from templates.
2. **My due date is visible to Admin only.** The master only sees the Karigar due date. The same holds for the optional **Event date** (the customer's event, added 21 Nov 2026, client request: "so I know how much time I have to deliver"): the office types it and sees the days left on the Customers list; it never reaches a master screen, API, printout/PDF or WhatsApp message, and changing it does not mark the order Updated.
3. Customer name is **not unique** (many customers share a name). Never use it as an identifier; use the order number.
4. The primary identifiers Anas cares about are **order number and due date**, not product.
5. The app is for **custom orders only**.
6. One order can contain many items; Admin ticks only the items needed. The same item type can appear twice.

## Templates and flexibility
7. Admin can create, edit and delete categories (two levels: main > sub), fields and stages without a developer.
8. Field types supported: text, number, date, picture, yes/no. This is "within reason".
9. Each field is **required or optional**, set by Admin.
10. Every item field marked **"Warn if empty"** that is left empty is listed in a warning the **first** time the office tries to send an order (for example "You haven't given sleeve length"); nothing is sent then. Pressing Save / Send again sends it anyway (changed 13 Nov 2026: warn once, then go through). A field without the flag never warns; pictures, headings and notes are excepted; an attached PDF skips the warning. A draft can be saved with fields empty (rule 70). (Changed from "warn, then submit anyway", then from "every field" to "marked fields only" on 12 Nov 2026.)
11. Templates are **pre-created** so Anas never re-enters the same fields; an order takes 30-40 minutes today and this must shrink.
12. Number of measurements can change over time (6 today, 9 later); templates must allow this.
13. Editing a template must not break existing orders. Finished, cancelled and archived customers keep their own snapshot. Customers **in progress** follow the item automatically when it (or its steps) is saved: what is filled in stays, finished steps stay, the master sees "Updated", and a new field appears empty (if it is marked "Warn if empty" it must be filled before that customer is sent). (Changed from "orders keep a snapshot, press Update from the item".) A renamed item type or group also reaches customers in progress: the item keeps its new name on the order unless the office typed a name of its own (11 Dec 2026). Since 21 Dec 2026 the office is asked first and can keep customers in progress as they are (rule 119).

## Priority
14. New orders are numbered in the sequence they are added (1, 2, 3...). The numbering starts again at 1 each New Year; a customer from an earlier year is written with its year, for example "#12 (2026)" (user request, 13 Dec 2026). This is the office's number; a master has his own (rule 106), which does not restart.
15. **Only Admin** can change the sequence. Masters cannot reorder.
16. Moving an order up makes it **urgent**. The master's dashboard is sorted by this sequence, **not** by delivery date.
17. Delivery date is important, but Anas sometimes sets an earlier internal date and then moves the order up himself.
18. The app exists to stop masters choosing work by profit. Masters must follow the list and tick items off in order. Whether the app should **block** work on lower-priority orders, or only show the sequence, is undecided (see open questions).

## Photo gate
19. Admin decides per stage whether a photo is **required**, optional, or not needed.
20. If a stage is photo-required, the master **cannot complete it** and the next stage stays locked until a photo is uploaded **and approved by Admin**.
21. Admin can **approve or reject** with a comment; the master must be notified of the result.
22. If a photo is optional, the master may skip it.
23. Photos are **compressed on the phone before upload**. Target about 200-400 KB (long side about 1600 px) for the photos a master takes. 5-10 MB originals are not acceptable on Pakistani connections. The pictures the office adds (reference pictures, pictures under a field or the notes, the Product library) are kept sharper, about 1 MB and 2400 px, so the karigar can make out the details (8 Dec 2026, client request); pictures added before that stay as they were.

## Visibility and security
24. A master sees **only** orders assigned to them. One master must never see another's orders or links.
25. Access is by **personal URL plus PIN**; no usernames and no password login for masters.
26. Masters can add and update (upload, tick); they cannot delete anything.
27. Security is intentionally light, but PINs are hashed, tokens are long and random, and attempts are rate-limited.

## Deleting and cancelling
28. **No hard delete** in early versions. Orders are **cancelled** (master sees "Cancelled") and then **archived**.
29. A cancelled order eventually "times out" from the master's view.
30. Archived orders are rarely opened; they only need to be kept out of the way.

## Reminders and colours
31. Overdue or stale orders are **colour-coded**. A reminder (for example one week before the due date, or when not updated) is wanted.
32. WhatsApp notifications are wanted **if achievable without much effort**.

## Shipping
33. The master builds a **checklist** of items being dropped off and confirms each is physically present (to avoid missing-item shipments that cost about $100 to resend).
34. The bill photo is **optional** (changed 16 Nov 2026, client request; it was required before). The master can send the shipment without it, once the items are ticked as present. The packed-items photo is optional too. Since 12 Dec 2026 the office can make the bill photo, the packed-items photo or both a must on the Settings page (Cart check); both start optional, and a must-have photo blocks sending until it is added. Before sending, the master ticks the items on a check screen, so nothing is sent unseen (11 Dec 2026). Only the ticked items are sent; an item he did not tick stays in his cart (12 Dec 2026). Moving to another customer too soon after the last tick asks him in a pop-up to confirm that item by name (ticks inside one customer are never asked about); the office sets the seconds (usual 2) on the Color and Pictures Setting page (12 Dec 2026).
35. One bill covers all the finished items of all of a master's customers: they wait in the master's **cart**, he takes one bill photo and sends them together. He can take an item out of the shipment that day.
36. Admin receives a copy of the bill.

## Printing
37. Masters must be able to **print / export** order details. This is critical: the printout is attached to the fabric and travels with it through every station.
38. **One page per item type per order** (Sherwani page, Kurta + pants page, Pagri page...).
39. Admin can configure which item types **share a page** (for example Pagri and Shoes), because printing costs about 10 rupees per page.
40. Attached pictures **auto-resize** to fit a single concise page, except the "Reference picture" field, whose pictures always print 90 mm high (52 mm from 14 Nov 2026; every printed picture was made about 1.75 times bigger on 8 Dec 2026, client request: the karigar could not make out the details, so an order with pictures may take an extra page).

## Usability constraints
41. The end user is **very basic**: click, click, click. English-only UI. Large buttons. Minimal options.
42. Used on phones with Chrome (mostly cheap Android, some iPhone) and WhatsApp.
43. It must be **lightweight**. Scale is 5-10 categories, not hundreds, and about 2-4 masters.
44. Anas will **not release a half product** to masters; he tests it first himself.

## Tracking and changes
45. Admin can see whether and when a master opened each order. Anas relies on the WhatsApp "read" tick for this today.
46. The master's dashboard marks orders as **New**, **Updated** (details or Karigar due date changed) or **Moved up**, so changes are not missed. The master is told to check the link daily.
47. The master's code may contain numbers and letters (e.g. `1234A`).

## Completion and shipping details
48. An order is **completed** when all its items are in submitted shipments, or when Admin marks it complete.
49. Partial shipments are allowed, but an item can be in only **one** submitted shipment.
50. The master can attach an optional photo of the packed items as proof.
51. Admin is alerted when a photo awaits review and when a shipment is submitted.
52. Cancelling an order notifies the master, since they may already be working on it.

## Printing and sharing details
53. Print output must also be available as a **downloadable / shareable PDF**, because masters print at an internet cafe or print shop. The Print button prints that same PDF, so the printout is the same on every device (16 Nov 2026).
54. The measurement view must be **screenshot-friendly** on a phone, so a master can send it to a karigar on WhatsApp.

## Remake (an item came back wrong)
55. If a delivered item is wrong, Admin sends it back for a **remake** instead of making a new order: one, several or all items of the order, with a required reason.
56. The chosen items start again from their first step; what is filled in stays. The other items stay as they were (sent or in progress).
57. The order keeps its **original due date**, so it shows as late (the late tag and "Overdue by N days"). A completed or archived order becomes active again and moves to the top of the list. A cancelled order cannot be remade.
58. The old shipment and its bill stay in the record, marked as sent back; the remade item is sent again in a new shipment with a new bill. Step photos from before the remake no longer count.
59. The reason is written in the history and shown to the master under the first step ("From the office"); the master sees a "Remake" tag.

## Display rules
60. A colour is shown by its **name** (for example "Maroon"), never as a code, on every screen and in print; the exact colour is still stored.
61. The WhatsApp reminders to a master say in plain words which order it is, the Karigar due date, how late it is, and which items are finished, sent or still to make. They never contain My due date.
62. The master sees, for each order, which items are sent, finished (waiting in the cart) and still to make.
63. A text, long text or number field can allow pictures right under it (for example Embroidery details): Admin switches it on per field in the item form; the office adds the pictures on the customer form and the master sees them as small pictures under that field. The text is still needed if marked "Warn if empty"; a picture does not replace it.
64. The printed order sheet and the PDF are the same: a header with the order, customer, design number and due date in words (never My due date), a divider under every row, measurements in a ruled grid, pictures added under a field printed right under that field, and the item's other pictures (reference pictures) at the end. The pictures of the "Reference picture" field print 90 mm high; a picture under a field 42 mm, inside a measurement box 28 mm, the others 32 to 70 mm (8 Dec 2026); these are the usual sizes, the office can change them (rule 102). The header is repeated at the top of every printed page, also when an item type runs on to a second page.

## Order PDF
65. The office can attach a PDF (for example the customer's own order form) to an order instead of typing every detail. With a PDF attached, the item fields may stay empty; without one, the "Warn if empty" fields are still needed (rule 10).
66. The master can only view the PDF, never add or remove it, and only on his own orders. It is not part of the printed sheet.

67. A master can be deleted only if he never had a customer, shipment or history; otherwise he is deactivated (his link stops, the record stays).

68. In a group of boxes (for example Measurements) each box is either a text box (words or numbers, such as "24 ready") or a number-only box, and can have pictures next to it.
69. Admin can copy the fields of another item into a form, copy a whole item, or copy a whole group with its items; a copy is separate from the original.

70. Saving a customer makes a **draft**: only the office sees it. The master sees it only after the office presses **Send to master**, and then it shows as New. A draft is left out of the master's lists, pending work, items, cart and reminders, and out of the Live board and Home counts. Older orders count as already sent.

71. The notes box of a customer can have pictures (always available, no switch). The master sees them once the order is sent; they are not printed.

72. A picture pasted into a text or number box of an item belongs to that box and is shown next to it for the office and the master and in print; it never moves to another field.

73. A step can have an expected number of days, counted from when the step starts (the step before it is finished). The office sees the finish date and a late flag, and late steps appear on the Reminders page. **The master sees only the number of days, never a date.**
74. (Removed 17 Nov 2026, client request.) A master used to be able to send the office a question about an order from the order page by WhatsApp. The button and the link on the customer name are gone; `messages.question` and the office WhatsApp number are still in the code, unused.
75. The customer name, order number, design number and delivery date (the Karigar due date, never My due date) can be put on an item form as automatic fields. They start with the order's value, follow the order until the office changes them, can be edited by the office, are never required, and the date is separate from the name so a forwarded screenshot can leave it out.
76. On the master's screen an empty field is hidden unless it is marked "Warn if empty" (then only its name and a blank box show, so it is clear nothing was given) or it has pictures. Fields the master is allowed to fill still show their box.

77. The printed order has a tailor slip for each item (all of them together on a "Tailor slips" page at the end, 14 Nov 2026; "Download tailor slips" gives only that page, for the office and the master) with the measurements again (short names) and their notes, to cut off and give to the karigar so nobody copies them by hand. The slip never carries a date or price.

78. The office keeps a library of design numbers, each with several pictures (Design Category page). Choosing a design number in the Design number box of a customer's item copies its pictures onto that item, so nothing has to be uploaded again; changing or removing a design later never changes customers that already have it. A design number is in the library once. The master only sees the pictures attached to his customer, never the library, under the heading "Design number pictures" (4 Dec 2026). (How a design is chosen changed on 3 Dec 2026: see rule 95.)

79. The tailor slip repeats the measurements exactly like the tailor's own sheet: the customer name and "<item> Measurements" on top, rows of boxes (the number in a row is set by the office, and a box can start a new row), the name above the value, and a small note under a box when one was typed (for example "Add 1 inch"). The note is for the karigar, never a date or price.

80. The office chooses per item what the printed order carries at the bottom: the tailor slip, the karigar paper (short names in rows laid out by the office, filled in with the answers), both, or none. A change reaches customers in progress without telling the master, because only the printout changed. The slips never carry a date or price.

81. The office chooses per field whether it is printed on the tailor slip (by default the fields under Measurements are). It can also add the design number, the item's colour and "1 of 2" (when an order has the same item twice) to the slip's header line. Pictures, notes and every date can never be put on the slip. These changes reach customers in progress without telling the master.

82. Every master screen has an **English / اردو / বাংলা / हिन्दी** button (16-17 Nov 2026). In Urdu, Bengali or Hindi the whole screen is in that language (Urdu right to left), including what the office typed (translated once per language and saved: by Google when there is a key, otherwise by a free translator that runs on the office computer when it is switched on; English if neither). Customer names, design numbers and numbers are never translated, and the printed sheet and the PDF stay English. The choice is kept on that phone. The office side is English only.

83. On the master's screens a step is shown with a picture AND its name, the name small (scissors for cutting, a spool of thread and needle for stitching, a sewing machine for embroidery...), so a master who cannot read well knows it by sight; the home page tiles have a picture with a small name too. The picture is chosen from words in the step name; a step with no known word has no picture. (The client asked for the text to stay; a version with pictures only was undone.)

84. A master can always look back at what he has sent: his History page lists every sent shipment (newest first) with its items and its bill and packed-items pictures, with no time limit, also after the orders are completed or archived. He sees only his own. (Client requirement, 17 Nov 2026: he sometimes needs to refer to his bills.)

85. The office can attach videos (MP4, MOV or WebM, 50 MB each) to a customer. The master can watch them on his own sent orders and can never add or remove one. A video is not an order PDF (it does not let empty "Warn if empty" fields pass) and is never printed. Adding one marks the order Updated for the master. (Client requirement, 23 Nov 2026.)

86. A step finished by mistake can be taken back: by the master (only the last step he finished himself, never one the office finished) or by the office (the last finished step). The step opens again and the next one locks again; images and notes stay; the history keeps both lines ("finished", then "reopened"). It is not allowed once the item has been sent in a shipment (the office remakes it instead), when a later step is already finished, or on a closed order. An item that is no longer ready leaves the master cart. (Client request, 23 Nov 2026.)

87. Each item shows its own design number (the item's Design number box), on screen and on its printed page and slip; only an item without one shows the order's number. So a second garment of the same customer can have a different design. (Client request, 30 Nov 2026.)

88. The office can fill an item by copying the values of another item of the same customer (measurements, notes and the pictures under those boxes), then change what differs. Since 21 Dec 2026 the other item can be a different kind (a Kurta from a Sherwani): the boxes with the same name are copied and every other box keeps what it has. The design number and the reference pictures are not copied. (Client request, 30 Nov 2026 and 21 Dec 2026.)

89. A master can finish a step straight from "My pending work", under the same rules as on the order (confirmed order, needed photo, needed fields), and can undo it there. (Client request, 30 Nov 2026.)

90. The customer details have no design number box: design numbers are typed on the items. Older orders keep the number they had. (Client request, 30 Nov 2026.)

91. The Customers list shows the design number of the order's top item (else the order's old number); "+N" shows the others next to it, and "Show all design numbers" does it for every customer; picking a number opens the customer at its item. (Client request, 30 Nov 2026.)

92. The office can change the admin password only by giving the current one; a change signs out every earlier sign-in. A forgotten password is reset on the server. (Client request, 1 Dec 2026.)

93. The office chooses per item whether its design number shows on the main screens: the Customers list and the master's home card, order page and pending work, which all show the same numbers (the first, "+N" for the others). A number shared by several items shows once. (Client request, 1 Dec 2026.)

94. The Live board shows every master's live orders, or only one master's when chosen; an order shared by masters shows for each of them. (Client request, 1 Dec 2026.)

95. The Design number box of an item has two ways (client request, 3 Dec 2026). **Typing** a number keeps only the number: typing never adds pictures, even when it matches a library design, and typing a number other than the chosen design's takes that design's pictures off when the form is saved (4 Dec 2026). **Choose existing** opens the library; the picked design's pictures show under the box at once, each with a cross: the office takes off the ones it does not want, and the rest are copied onto the item when the form is saved (4 Dec 2026: this replaced an "Add the pictures?" question). Saved design pictures have a cross too (taken off on Save). The office can still add its own pictures with the + either way.

96. The design library is called **Product** and has a **Mens** and a **Womens** section, and the office can add, rename and delete sections of its own (4 Dec 2026; deleting one keeps its designs and moves them to Mens; Mens and Womens cannot be changed); each design is in one (older designs start in Mens). Each design can have a **reference price** that only the office sees: never on a master screen, printout, PDF or WhatsApp message. On an item, Choose existing opens on the item's own section and can switch to the other or to all. (Client request, 4 Dec 2026.)

97. Cancel order and Mark complete ask first, and a completed or cancelled customer can be made active again by the office. A draft that was never sent to a master can be deleted by the office (asked first); a sent customer can never be deleted. (4 Dec 2026.)

98. The office can take an item back from a sent shipment without a remake: its steps stay finished and it returns to the master's cart; a completed customer becomes active again. (4 Dec 2026.)

99. The office can change a master's name and WhatsApp number, move the items of a customer up and down, and move an item type to another group. (4 Dec 2026.)

100. The Karigar due date box of a card turns light pink 7 days before the date and darker each day, and it flashes; on the due date and after it the whole card is red, without flashing. Only the Karigar due date decides it, so masters see the same and My due date is never involved. The office sets these days, and the days of the Urgent and Coming due tags, and how fast the box flashes, on the Due date colour page. (Client request, 5 Dec 2026.) The office can also switch the flashing off altogether, and pick the shades from six ready-made sets; every set stays light enough for the text on a card to be read. The office also chooses what is coloured: the date box first and the whole card from the due date (the default), only the date box, or the whole card from the first day. (7 Dec 2026.)

101. The office can change the kind of a box on an item form (for example a text box into a Design number box) without losing what customers already have in it or the pictures under it. Only kinds that keep any text are offered, and a form takes one Design number box. (6 Dec 2026.)

102. The office sets how big pictures print (Reference picture, other pictures, a picture under a box, a picture in a measurement box, in millimetres) on the Due date colour page, and sees a sample page change before saving. A bigger size never prints less sharp: the PDF gives a bigger picture more pixels, up to what was stored. The setting applies to every printout made after it is saved. (8 Dec 2026.)

103. The master has a Dashboard page of his own work, opened from a tile on his home page: how many orders he has, how many are late, due this week and ready to send, his steps done out of all, the orders that need attention (late, or no update for 7 days) and the items due within 7 days. It uses only the Karigar due date and never shows that a step is late or when a step should finish (rule 73). (9 Dec 2026.)

104. On "My pending work", Mark complete on a step where the office asked for a photo first asks in a pop-up: take the photo (it is sent and the step is finished; a photo the office must approve is sent and waits), or, only when the photo is optional, finish without a photo. Where the office made the photo a must, the step cannot be finished without it, as on the order page (rules 20 and 89 are unchanged). (User request, 9 Dec 2026.)

105. An ordered item's status comes only from its own steps and shipments: **Not started** (no step finished), **In production** (some finished), **Ready to ship** (all finished, not sent), **Shipped** (sent). Confirming the order ("I have seen this order") is not a step. An item type that has no steps has nothing to make, so it is Ready to ship at once and waits in the master's cart. (10 Dec 2026.)

106. Each master counts his own orders: 1, 2, 3... in the order they were sent to him, so his list has no missing numbers. The number is fixed (never changed, never used again) and is what he sees everywhere: his screens, his printout, PDF and tailor slips, and the WhatsApp messages to him. An order shared by masters has a different number for each of them. The office keeps its own order number (rule 14) and sees each master's number beside it. (User request, 13 Dec 2026.)

107. A walk-in customer signs in on the counter tablet (the Front desk page, its own secret address that shows nothing else): first name, last name, email and phone number (the tick for permission to be contacted was taken off the form on 24 Dec 2026, so nobody is asked). Both names and an email or phone number are needed. The office sees the sign-ins on its Front desk page and starts a customer from one, right there on that page (only the design number and pictures of each item at first, and no master yet: the office chooses the master later, and a customer with no master cannot be sent; saved as a draft and put on the review page for the customer to sign, 18 Dec 2026); the contact details stay with that customer. They are for the office only: never on a master screen, printout or message. A sign-in can be deleted only while no customer was started from it. (Client request, 14 Dec 2026.)

108. The office sets up one contract that the customer reads and signs: a title, its own words and terms, the sentence the customer agrees to, and which order details show (order number, email and phone, event date, delivery date, notes, pictures). Per field of an item form the office chooses whether it shows on the contract (shown unless switched off). The customer name always shows. **The Karigar due date never shows on the contract**; its "Delivery date" is My due date, the date promised to the customer. A change to these switches reaches customers in progress without telling the master. (Client request, 14 Dec 2026.)

109. The customer reads the contract on the review page (the counter tablet, its own secret address) and signs it with a finger. The page shows the customer the office chose, and otherwise the draft saved last; a contract that is already signed and unchanged is not shown again. What was signed is kept for good as a frozen copy with the signature and the time: later edits never change it. If something the customer could see is changed afterwards (or the contract template is), the office sees "Changed since the customer signed" and can have it signed again; the earlier signed copy stays. A signature counts only for the page the customer was reading: if the details changed while they were signing, they are asked to read again. (Client request, 14 Dec 2026.)

110. The office has a record of every contract (the Contracts page): which customers signed and when, which were changed since, and which drafts still wait for a signature; every signed copy can be opened and printed, also the earlier ones of a customer that signed again. From the same page the office controls the review page: which customer it shows, or back to the latest draft. The Customers list marks a customer that signed as "Customer confirmed". (Client request, 15 Dec 2026.)

111. The contract the customer signs is laid out like the shop's paper Order Form: delivery date range and deposit on top, the customer's name, tel no, email, mailing address, city, state, event date and event type, "Custom Order Items" as tick boxes of every item type (ticked when ordered), the price, each ordered item's details, notes, terms and the customer's signature with the date. The office types the delivery date range, deposit, mailing address, city, state, event type and price for each customer; a master never sees any of them. The office chooses which parts show. (Client request, 15 Dec 2026.)

112. A walk-in customer who signs in on the tablet is also saved in the shop's POS as a customer: found there by phone number (one phone number is one POS customer), then created or updated with the name, phone, email and the mailing address the office typed. Nothing is written to the POS notes (before 24 Dec 2026 one "permission to contact" line was), and what is there is never changed. **Only the customer goes to the POS**: never an order, a price or the contract, and nothing is ever deleted there. The tablet therefore needs a 10-digit US phone number; the email is optional. The office sees on the Front desk page whether a customer is in the POS, their store credit, or why it failed, and can send again. The POS being down never stops the tablet or the office. (Client request, 15 Dec 2026; the POS is off until its key is set on the server.)

113. The office can print the Order Form or download it as a PDF, from a customer's page or a signed contract's page. A customer's page gives the signed copy with the signature while nothing changed since; before signing, or after a change, it gives today's details with empty lines for the signature and the date. A signed contract's page always gives exactly what was signed. Masters never have it. (User request, 15 Dec 2026.)

114. When sent items reach the shop, the office ticks the ones it received and checked on the customer's page and tells the customer by WhatsApp that they have arrived and to schedule the fittings. Only the ticked items are named. The message opens ready to send in WhatsApp; it never has a due date or a price. The app remembers which items arrived and when the customer was told, and the Shipments page shows customers still to tell. A remake or taking the item back clears this. (User request, 15 Dec 2026.)

115. The office can type the customer's phone on the customer form; it starts with the number from the front desk, and the typed one is used for WhatsApp and the Order Form. A master never sees it, and it is not sent to the POS. (User request, 15 Dec 2026.)

116. The shop has a receiving employee with his own link and code (not a master). He sees the customers that have items in a sent shipment, ticks each item that really arrived (never the whole order at once), and sees an item that is not sent yet as "In production" or "Finished, not sent yet". He cannot tick an item that was not sent. His tick is the same as the office's "Items arrived" tick. He can take a tick back until the office has told the customer. If the master sent an item but it was not in the box, he presses **Not in the box** (with words if he likes): the office sees it as a problem until it deals with it, the item stays expected, and it goes away when he receives it after all, takes the report back, or the office takes the item back from the shipment or remakes it. (Client request, 17 Dec 2026.)

117. The office chooses per box of an item form whether it is checked when the item arrives ("Check when it arrives"). The employee opens an item and sees only those boxes that have an answer, each as "name = what was ordered" (for example "lower chest = 32"). If it is right he presses the **tick** on it (good to go); if not he presses the **cross**, the box opens and he writes what is wrong in his own words (19 Dec 2026: a tick and a cross replaced the Raise issue button, and a box starts as "To check"; 17 Dec 2026: there is no box to type a count any more). He can receive an item with boxes still not ticked. A raised issue is shown to the office, with his words: a badge on Issues Raised, the Issues Raised page and a red box on the customer's page, until the office marks it dealt with; new words from the employee open it again. The employee never sees prices, phone numbers, addresses, contracts or due dates; a master never sees any of this. (Client request, 17 Dec 2026.)

118. The office can add its own files to a sent shipment (pictures and PDFs, for example the bill or a courier slip), rename them and delete them. Only the office sees them: never a master. The master's own bill and packed-items photos stay as he sent them. (User request, 19 Dec 2026.)

119. When the office changes an item form, its name or a set of steps, it is asked whether the customers in progress should get the change. Yes changes them as before (rule 13). No keeps them exactly as they are: such a customer keeps its form until the office presses "Update from the item" on that customer, also when a later change is answered Yes. New customers always get the new form; finished, cancelled and archived customers are never changed. On Settings the office can instead choose "always change them" or "never change them". (Client request, 21 Dec 2026.)

120. When an item is added, the usual boutique products of the group's gender are offered (Sherwani, Kurta, Waistcoat, Trouser, Churidar...; a ladies' group gets Kameez, Lehenga, Sharara...), with a tick on the ones the group already has. Each item type has a kind, guessed from its name and changeable by the office, that says which product it is and whether it is a main product (it carries the full measurements) or goes with one. Existing forms are not changed by this. The office can switch the suggestions off. (Client request, 21 Dec 2026.)

121. Before a customer is sent, or a sent customer is saved, the length of a sub product is compared with its main product on the same customer: a Kurta must be shorter than its Sherwani. When it is the same or longer the office is warned once, with both numbers, and nothing is saved; pressing the button again saves anyway. A length changed to another wrong number warns again. The office can switch the check off and can set by how much it must be shorter. Other pairs are checked the same way (Waistcoat under a Sherwani, Kurta longer than a Prince coat, Churidar longer than the Trouser); these are not confirmed by the client. A master never sees any of this. (Client request, 21 Dec 2026: four orders had to be altered.)

122. Before a customer is saved (a draft too), the office is warned once when two items of different types have exactly the same length (for example a Kurta filled from a Sherwani and not changed); it can change it or press the button again to save anyway. Two items of the same type may have the same length. An item type set to "never compared" is left out. (Client request, 21 Dec 2026.)

123. The office decides the measurement rules itself (Settings > Measurement rules). A rule says: a box of one item (the length, or a named box such as Chest) must be shorter / smaller than, longer / bigger than, not the same as, or the same as the same box of another item of the same customer, by a chosen amount. A rule can be about one item type or about every item of a kind (any Kurta). Each rule can be switched off, changed or deleted, new ones added, and the usual rules put back. The rules of 121 are the usual rules it starts with, and the same-length warning of 122 is a switch on the same page. A broken rule still only warns once; saving again saves anyway. A master never sees any of this. (User request, 21 Dec 2026.)

124. A customer started on the Front desk is saved with only the name from the sign-in and the chosen items: no due dates, no master and no order form details. The office fills those later on the customer's page. Such a customer can be saved as a draft without due dates, but it cannot be sent to a master until both My due date and the Karigar due date are set. (Client requirement, 22 Dec 2026.)

125. The office can correct a front desk sign-in (first name, last name, email, phone), with the same checks as on the tablet. The permission to contact is the customer's own answer and can never be changed by the office. Customers already started from the sign-in keep the name they were saved with. (User request, 22 Dec 2026.)

126. A customer can carry body measurements: one ready list of measurements (no garment names), each with a box for a number or words and a note picked from a list (for example "Add 1 inch"), one measurement per line. All of them are optional; on the Front desk form they open with "Add body measurements". The office changes the list and the notes itself on Settings > Body measurements (rename, add, remove, reorder); a change never loses what a customer already has. They are for the office only for now: not on a master screen, printout, PDF or tailor slip. (Client request, 22 Dec 2026.)

127. A customer started on the Front desk is saved without items: the form there asks only for the body measurements and notes. The office adds the items later on the customer's page. (User request, 22 Dec 2026; this changes the items part of rules 107 and 124.)

128. On an item of a customer the office can take any of the customer's body measurements into any measurement box with the + beside it: the number goes in the box and the note in its small note. It is a copy: changing the body measurement later does not change the item. (User request, 22 Dec 2026.)

129. On the Front desk form a person's body measurements start with the ones saved last for that sign-in, so they are not typed again; saving makes a new customer with what is in the boxes, and earlier customers keep theirs. (User report, 22 Dec 2026.)

130. The body measurements of a customer can carry a comment in the office's own words and tags ticked from a list (for example "Slim fit", "Broad shoulders"). The office changes the list of tags on Settings > Body measurements; a tag a customer already has stays on that customer. Office only, like the measurements. (Client request, 22 Dec 2026.)

131. A body measurement comment has a name the office gives it. A comment named after an item (for example Sherwani) shows by itself on every item of that name or kind of the customer, also on one added later; a comment with no name is General and shows on no item. Office only. The Front desk form has no Extra notes box; the comments are used there instead. (Client request, 22 Dec 2026; this replaces the single comment of rule 130.)

132. Saving the Front desk form for a person who already has a customer that was never sent to a master changes that customer; it never makes the same customer again. A new customer is made only when the person has none, or the last one was already sent, finished or cancelled. (User report, 22 Dec 2026; this replaces the last part of rule 129.)

133. A body measurement comment shows on its item as soon as either is there: when the item is added, and while the comment is being typed, before anything is saved. (Client request, 22 Dec 2026; adds to rule 131.)

134. A body measurement comment named after an item is written into that item's Notes box when the box is empty. Words the office wrote there are never replaced: the comment is then offered beside it with a "Put in Notes" button. Once the customer is saved the words are the item's note, and the master sees them. (Client request, 22 Dec 2026; changes how rule 131 shows the comment.)

135. Tags are ticked on each body measurement comment separately; there is no shared set of tags for all comments. A comment's tags go with its words onto the item. Tags saved before this for all comments together count as the tags of the General comment. (Client request, 22 Dec 2026; changes rule 130.)

136. In an item's Notes box a body measurement comment is written as "Body measurement comment: <words>" with "Tags: <tags>" on the line under it. (Client request, 22 Dec 2026; changes the wording of rule 135.)

137. On the office's customer form an item's Notes box is labelled "Body measurement comment". The comment is written in it as its words, with "Tags: <tags>" on the line under. The master still sees the box under its own name. (Client choice, 22 Dec 2026; replaces rule 136.)

138. The customer form no longer asks for the order form details (delivery date range, deposit, mailing address, city, state, event type, price). Details saved before stay on the customer's order form; new customers have none. (Client request, 22 Dec 2026.)

139. The office sets up the body measurement comments itself on Settings > Body measurements: each has a name (for example Sherwani, Pant) and its own tags. Every one of them shows on the customer form with only its own tags to tick; a comment the office adds by hand with another name gets the general tags. Changing the list never changes what a customer already has. (Client request, 22 Dec 2026; adds to rules 131 and 135.)

140. On the customer form the body measurements and the comments are two separate blocks, each opened and closed on its own. Comments are made only on Settings > Body measurements (name and its own tags); on the form the office can only write under each one and tick its tags, never add, rename or remove a comment. A comment a customer already has under a name that is no longer set up stays on that customer. There is no general list of tags any more. (Client request, 22 Dec 2026; changes rule 139.)

141. The shop's studio app can send a customer's consultation to the office: name, phone, event date, permission to contact, department, visit number, reference code, consultant, event role, silhouette, colour palette, craftsmanship, visit notes, order deadline and reference photos. The person is found by phone number, so a returning customer is never made twice, and the same consultation sent again changes the one that is there. It can also open Front desk with the customer in the address; that way carries only name, phone, event date, department, visit and reference. Only a request with the office's secret key is accepted. Everything the studio sends is for the office only: never on a master screen, printout or message. A customer started from such a person gets the studio's event date. (Client requirement, 22 Dec 2026.)

142. The studio iPads sign in with their own, limited password (the office sets, changes or switches it off on Settings > Studio link; it can never be the office password). It opens Front desk only, read-only: search a client by name, phone number or reference code, and the card with what the studio sent (choices, notes, photos). It shows no email, order, contract, master or setting, and nothing can be changed, started or deleted with it. Switching it off or changing it signs the studio iPads out. The office sign-in still opens everything. (Client request, 24 Dec 2026.)

143. The office can find a person on Front desk by the studio's reference code (for example M-1042) as well as name, email, phone and order number. (Client request, 24 Dec 2026.)

144. The office can make workspaces: separate offices in the same app. A workspace has everything the app has (customers, items, steps, masters and their links, receiving staff, tablet links, Product, Settings) and its own admin password, and shares nothing with another workspace: its data, files and links are kept in a database and folder of its own. A new workspace starts empty. Any workspace's admin can make one, open another (no password is asked since later on 29 Dec 2026: an office sign-in in one workspace opens every workspace; a browser that is not signed in anywhere still needs a workspace's own password) and rename the one they are in. A master's or employee's link always opens its own workspace. The first workspace keeps everything it had, and links already sent keep working. The POS belongs to the first workspace only. (User request, 29 Dec 2026.)

145. A workspace can be renamed, have its password changed, and be deleted from the Workspaces page. The workspace's own current password is asked for each, except renaming the workspace you are in. Changing the password signs out its other devices. A deleted workspace's links and sign-ins stop working at once; its data is put away on the server, not erased, and only a developer can bring it back. The first workspace cannot be deleted. (User request, 29 Dec 2026.)

146. The office can move a Front desk person to another workspace with the Workspace dropdown on their card, and undo it. What the studio sent (with photos) goes along, and so does a customer of theirs that was never sent to a master and has no items, with its body measurements; that customer gets a new number there and no master. A person whose customer has items or was sent stays where they are. When that workspace already has the phone number (a returning person), the new visit and customer are added to the card that is there, and that cannot be undone. No password of the other workspace is asked. (User request, 29 Dec 2026.)

147. The office can choose the size of its own screens (six steps from Very small to Very large) on Settings > Size. It is kept on that computer only and never changes a master screen, the tablet pages or a printout. (User request, 29 Dec 2026.)

148. The office can copy items to another workspace: one item, or all items of a group. The form and steps are copied; the items here stay, and the copies never follow them afterwards. There the item goes into the group of the same name; an item of the same name that is already there is left as it is. Saved steps become the item's own steps. No password of the other workspace is asked. (User request, 29 Dec 2026.)

149. The whole app has one admin password, the first workspace's. Every workspace signs in with it and a new workspace needs no password of its own. Changing it (Settings > Change password, from any workspace) signs out every workspace. Renaming a workspace asks nothing; deleting one asks the password. This replaces the separate workspace passwords of rules 144 and 145. (User request, 29 Dec 2026.)
