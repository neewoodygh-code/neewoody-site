# Projects tab and My business tab: advice on record (2026-12-23; step 1 built 2026-12-24; Measure a room, project file tools, intake by measuring and organising the list built 2026-12-28) **Wall photos built 2026-12-28.**

Owner's request: turn Clients into a project management tab where each client opens into everything made for them (pricing, cut lists, 3D files, 2D sketches, invoices), with a client file to download for early talks; and a business management tab (materials and prices, vendors, policies, profile, catalogues, portfolio photos, vendor products, overheads and expenses) where jobs' actual costs come back to show profit over time.

## What exists already
- Home > My files: folders per client, tiles per job, every tool's saves (`clients`, `member_files`, `file_places`). A job is only a typed name.
- Settings panel: pricing (tiers, day rates, overhead) and the business letterhead (`/api/pricing/config`, `member_settings`).
- Job Pricing: quote status and an Actual Costs tab (quoted against actual, one job at a time). An entry is date, category, description, amount: no item, quantity or supplier.
- Invoices: one "amount paid" figure each. Storefront: vendors' products with photo and price.
- `docs/tools/materials-list.md`: the first draft of the materials list, waiting for the owner's answers.
- Missing: 2D drawings with sizes, a client pack, a real project record, reports across jobs, supplier list, work photos.

## Projects
Client > project > one page: stage (Enquiry, Quoted, Approved, In the workshop, Installed, Paid), site address, dates, then Design, Client pack, Cut lists, Price, Invoices and payments, Costs, Photos, Notes. "New ..." buttons open the tool with client and project filled in. Needs a `projects` table; existing job names are matched into it and the tools' own data is not rewritten.

**Client pack (PDF):** member's letterhead, 3D picture, plan and front view with overall sizes only, finishes, price if wanted, terms; marked "Preliminary: sizes to be confirmed on site". Never part sizes, cut list, hardware or cost. The offline 3D file goes with it.

## My business
Profile and letterhead, Money (overheads, day rates, tiers), Price list, Suppliers, Policies, My work (photos, portfolio, catalogue PDF), Results.
- Every price carries a date and a supplier. An actual cost or a vendor's price SUGGESTS an update; it never changes the list by itself, and never changes a saved quote.
- Results: quoted against actual margin by month and by kind of job, quotes won, money owed, overhead covered.
- A job counts in Results only once it is marked finished, so half-entered costs do not look like profit.

## Order
1. Projects tab over what is already saved (**built 2026-12-24**, owner: "Yes, go ahead and build the Projects tab"; details in `docs/concierge-build-log.md`). 2. 2D drawings and the client pack. 3. My business: gather what exists, add policies and suppliers. 4. Price list (after the owner's answers to materials-list.md). 5. Costs by item (materials: built 2026-12-31, see the last section), and Results. 6. Work photos, portfolio, catalogue. 7. Vendor products into the price list.

## Stage gate
Client logins, client approval and client payments stay parked (`docs/project-management-plan.md`, Gate 2). This plan is for members only: no client logs in and no client money passes through. It is still new feature work before Gate 1 has passed, so it needs the owner's decision (given for step 1 on 2026-12-24).

## Materials on a project, handing over to the money (owner's idea 2026-12-31; step 1 built the same day, owner: "Build step 1, the materials list")
Owner: tick off what has been bought and at how much, a materials list goes out when a project is launched, triggered by the cut list, and the project's spending ends up in the business's financials.

Rules (owner agreed 2026-12-31):
- **Trigger:** saving a cut list in a project makes or updates the list (draft). Moving the project to Approved makes it the list to buy from. Enquiries get cut lists too, so a cut list alone must not mean "go and buy".
- **No double counting:** boards, back sheets and edge band come from the Cut Sheet lists; hardware from the Smart Generator design; anything else is typed in. A design's own boards count only when the project has no cut list. The member can leave a cut list out (old version, option not chosen).
- **Needed and bought are separate.** Needed follows the cut list; a purchase never changes by itself. Cut list grows from 10 to 12 boards with 10 bought: "2 more to buy". It shrinks: "2 extra".
- **A purchase** = item, quantity, amount paid, date, supplier (optional). Part purchases allowed. Things bought off the list can be added.
- **One place for material spending.** Quotes keep their Actual Costs entries (labour, transport, other, and old material entries); new material purchases go on the project. Totals add the two, and the page warns when a quote already has material entries.
- **Purchases suggest, never set, a new price** in the price list.
- **Profit needs more than materials:** closing a project asks for labour days, transport and other costs, compares with the quote, and only closed projects count in the business results.

Order: 1. (**built**, details in `docs/concierge-build-log.md`) Materials section on the project page, list to print or send on WhatsApp (no prices unless wanted), needs one new table. 2. (**built 2027-01-02**, owner: "Build step 2, close a project and profit"; details in `docs/concierge-build-log.md`) Close a project: all costs against the quote, profit. 3. My business > Results across projects (add up `CloseProject.figures()` of projects with `closed_on`; totals are not stored): spending by month, profit by project and kind of job, money still owed.
