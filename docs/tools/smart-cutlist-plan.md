# Smart generator: plan and construction standard (draft)

> Drafted 2026-11-17 from a conversation with the owner. **Nothing is built.**
>
> **Owner decisions 2026-11-17:** (1) the Smart Generator is its **own build**, listed under Tools as **Experimental**; it does NOT refactor `cutlist.html`. If it proves itself, it replaces the existing tools later. (2) **Groove depth is the member's own setting**, not a standard (router or saw, depth varies): it belongs in the Construction tab of shop settings. (3) F1–F3 below are fixed in `cutlist.html` (see `docs/tools/cutlist.md`). Status: waiting for the owner to correct the rule book (section 4) from his own practice. Everything marked **[OWNER]** is a question only he can answer.

## 1. What it is

One generator for every sheet-goods job (wardrobes, kitchens, TV units, vanities, shelving, office units), instead of a separate page per item. Almost everything is **carcasses joined together**, so the tool works with a small set of parts and one construction standard.

The pitch to members: **describe it or snap the sketch, check the drawing, print the cutting-shop sheet.**

Who it is for: professionals. Nobody starts from a blank page or hands the job to the AI. The AI guides and suggests; the carpenter decides.

## 2. How it fits together

```
 words / sketch photo ──► AI (suggests a spec) ─┐
                                                ▼
                    member's own choices ──► SPEC (JSON) ◄── spec editor + front-view drawing
                    (shop settings)             │
                                                ▼
                               ENGINE (plain code, tested)
                               applies the joint rules, sizes every part
                                                │
                     CHECKS (plain code) ──► warnings shown beside the drawing
                                                │
                                                ▼
                          PARTS LIST ──► existing Cut Sheet
                                         (board packing, edge band ticks, print)
```

Three firm rules:

1. **Every number on the printed sheet comes from the engine, never from the AI.** The AI only fills in or changes the spec. The member sees the drawing and confirms before any parts are made.
2. **Joint rules change dimensions; checks do not.** They are kept apart in code and on screen.
3. **Every default shows its reason and can be changed in the member's own settings** (the shared Settings panel built 2026-11-17 gets a "Construction" tab). An overridden rule is marked on the drawing and the print, so the workshop knows the job differs from the standard.

The back half already exists: `cut-sheet.html` takes parts and gives board count, guillotine packing, edge-band ticks and the printed machine-shop sheet. The work is the spec, the engine, the editor and the checks. The AI comes last.

## 3. The spec (first sketch, to be refined in build step 2)

```json
{
  "job": "Kitchen, East Legon",
  "material": { "carcass": "18mm white melamine", "fronts": "18mm oak melamine", "back": "3mm hardboard" },
  "units": [
    { "type": "base",  "w": 600, "h": 720, "d": 560, "interior": [ { "kind": "drawers", "count": 3 } ], "front": "drawer-fronts" },
    { "type": "base",  "w": 800, "h": 720, "d": 560, "interior": [ { "kind": "shelf", "fixed": false, "count": 1 } ], "front": { "doors": 2 } },
    { "type": "wall",  "w": 800, "h": 700, "d": 320, "interior": [ { "kind": "shelf", "fixed": true, "count": 2 } ], "front": { "doors": 2 } },
    { "type": "tall",  "w": 600, "h": 2100, "d": 560, "interior": [ { "kind": "zones", "zones": [] } ], "front": { "doors": 2 } }
  ],
  "run": { "plinth": 100, "worktop": "separate", "fillers": [] },
  "overrides": { }
}
```

Unit types to start with: **base, wall, tall, wardrobe section, open shelf unit**. Interior parts: fixed shelf, adjustable shelf, divider, drawer stack, hanging rail, open. Fronts: hinged doors (1 or 2), drawer fronts, lift-up flap (later), sliding (wardrobe only, later).

`overrides` holds any joint rule the member changed for this job only (their shop default lives in settings).

## 4. Construction standard: first draft for the owner to correct

The guiding principle, from the owner: **load should put screws in shear (pushed sideways), never in withdrawal (pulled out of the hole).** Many rules below follow from it. The second principle: **never rely on a screw into chipboard end grain to carry load; use a confirmat or a dowel there.**

### 4a. Joint rules (these change cut sizes)

| # | Rule | Draft default | Why | What it changes | [OWNER] |
|---|---|---|---|---|---|
| J1 | Top and bottom vs sides (base, tall, wardrobe) | Top and bottom sit **between** the sides | Sides run to the floor/plinth and carry the load; fixings through the sides are in shear | Top/bottom width = W − 2T; side height = H | Confirm. Matches the current wardrobe tool. |
| J2 | Wall unit bottom | **Between** the sides, fixed through the sides | Weight of the contents pushes the bottom down; through-side screws are in shear. A bottom hung under the sides pulls the screws out | Bottom width = W − 2T | Confirm. |
| J3 | Wall unit top | Between the sides | Same as J2; also lets the hanging rail sit under the top | Top width = W − 2T | Some shops put the top over the sides for a clean top line. Which do you use? |
| J4 | Fixed shelves | Fixed **through the sides** into the shelf ends with confirmats (or dowels + glue) | Shelf load in shear on the fixing; the owner's example | Shelf width = opening width exactly | Confirmat or dowel as default? Screw size? |
| J5 | Adjustable shelves | Sit on pins, **2 mm clearance each side**, set back from the front | Easy to lift in and out | Shelf width = opening − 4; depth = carcass depth − set-back | Set-back now 50 mm from the front in the wardrobe tool. Right for kitchens too? |
| J6 | Back panel | 3 mm hardboard **in a groove** in sides, top and bottom | Squares the carcass and hides the edge | Back size = opening + 2 × (groove depth − 1 mm play); top/bottom depth = D − (groove set-in + back) | **Decided:** groove depth is the member's own setting (default 8). Still open: how far in from the back edge is the groove? |
| J7 | Hanging (wall units) | Hanging rail (18 mm, about 80 mm tall) across the back under the top, screwed to the wall; back panel stops at or is notched for the rail | The rail carries the unit, not screws through a 3 mm back | Adds a rail part; back height shortened | Rail, French cleat or hanging brackets as your default? |
| J8a | Wardrobe subframe | **Owner 2026-11-19:** a gridwork between the sides; the sides run to the floor and are screwed to it from inside before the bottom goes on. A separate plinth with box carcasses on top only for several units fitted in (toggle) | | Side height, rail lengths | Decided; setback toe-kick details still open |
| J8 | Base units: plinth | Separate subframe/plinth (as the wardrobe tool: front, back and mid rails, face panel with 3 mm gap, optional set-back) | Levels on uneven floors, protects the carcass from mopping water | Side height = H − plinth (kitchen) | Kitchens: subframe like wardrobes, or adjustable legs? Same set-back? |
| J9 | Doors | **Full overlay**: outer edge 2 mm in from the side's outer face; over a shared divider each door covers **half the divider less half the door gap** | Clean, even reveals; doors on a shared divider must not overlap each other | Door width (see F2) | Confirm 2 mm. Inset doors needed as an option? |
| J10 | Drawer boxes | **Owner 2026-11-19:** box width = opening − **27 mm** (play so the runners never bind when a cut runs over; member-editable); front and back full width, sides between them, base underneath. Was: box width = opening − 26 mm (13 mm each side for ball-bearing runners); box height = front height − 24 mm; box depth = nearest runner length below carcass depth | Runner makers fix the side clearance; the box length must match a runner you can buy | Drawer box sides, front/back, base | Which runners do you stock (lengths)? Soft-close undermount ever? Box sides 16 or 18 mm? |
| J11 | Worktop | Not cut in the generator; base units get front and back top rails (100 mm strips) instead of a full top | Saves board; worktop is stone/solid wood, priced separately | Base top = 2 rails, not a panel | Do you use rails or a full top under stone? |
| J13 | Drawers behind a door | **Separate drawer chest** set back 80 mm; 60 mm filler strips on the outside front of the chest sides fill the gap to the carcass; 69 mm face strips (gap + 9 mm overlap; ≥ 60 mm for the edge bander, overlap < board so drawer boxes clear) glued to the fillers cover the joint; drawer fronts sit between the face strips with 3 mm gaps (owner's method, Bortianor wardrobe) | The set back clears hinges and the open door; the chest is built square on the bench; the strips hide the gap | Chest parts, fillers, face strips, inside fronts, drawer boxes sized to the chest | **Decided 2026-11-17** (already built in `cutlist.html`); defaults owner-corrected 2026-11-18 |
| J12 | Applied end panels | Separate finished panel on exposed ends, proud of the door face by door thickness + clearance | Matches the wardrobe tool | Adds end panel parts | Confirm for kitchens. |

### 4a-k. Kitchen rules: owner's answers 2026-11-21 (first test job: the Prampram kitchen)

These settle the kitchen [OWNER] questions above where they differ from the draft.

- **Base units stand on legs, not a plinth frame.** Adjustable cabinet legs, sold in sets of 4, 10 cm or 15 cm high; the owner usually uses **10 cm**. Sides do not run to the floor.
- **Rails (80 mm), not a full top.** Base units get **4 rails**: two flat at the top (front and back), and two upright at the back (top and bottom). The upright rails keep the carcass square and are what the carcass is screwed through to the wall. Wall units get **2 rails at the back, top and bottom** (the wall fixing). Rail length = unit width − 2 × board.
- **Depths:** standard is 580 base / 280 wall carcass, but the client's own depths win when given (Prampram: 60/40/30/28 cm including the door).
- **Toe kick set back 80 mm.**
- **Back panels are screwed on from the back, not grooved.** That adds 4 mm at the back, which is why applied side/end panels get **+5 mm on their width (depth)**. **Exception: the sink unit has no back** (left open for the pipes).
- **Doors with a J-profile are shortened by the profile's height.**
- **Drawers follow the wardrobe drawer rules (side-mount runners).** An undermount toggle comes later.
- **Adjustable shelves in wall units are set back 20 mm** (the 50 mm wardrobe set-back is too much in a 280 carcass).
- **L-shaped corner units:** the L top and bottom are **one piece, routed out of a square cut at the larger of the two leg sizes**. The cut list gives the square; the routing is a note.
- **Worktop riser:** a 2 cm riser (offcuts of the quartz or laminate strips) sits between the carcass and the 2 cm slab, so the doubled 4 cm front edge finishes flush with the top of the carcass instead of dropping over the doors. So the **carcass top = worktop height − 4 cm**, and on 10 cm legs the **base side height = worktop height − 4 − 10** (a 90 worktop gives 760 mm sides).
- **Legs per unit:** 4 up to 80 cm wide, 6 over 80 cm, and an L corner unit may take 8.
- **Toe kick:** the leg height (10 cm), set back 80 mm, **one long board per run**. Bought in 3 m lengths, silver or black, GH₵150 each (for the price list).
- **J-profile height:** a member setting, default **35 mm** (the common size for 18 mm doors, for example a 35 × 19 mm J-profile listed for 18 mm board). The member measures their own stock; the door is shortened by this height.
- **Later, each probably with its own logic:** the tall appliance unit (oven/microwave openings, lift-up flap), the folding-door pantry, the island (back-to-back units, sliding doors, the 10 cm band) and the laundry (unit under a floating steel frame).

### 4b. Checks (warnings only; nothing is resized)

| # | Check | Draft limit | Suggested fix shown |
|---|---|---|---|
| C1 | Shelf span | 18 mm chipboard/melamine shelf longer than **800 mm** (loaded) | Add a divider, use thicker board, or add a front lipping |
| C2 | Hinges per door | Up to 900 mm tall: 2 · 900–1600: 3 · 1600–2000: 4 · over 2000: 5 | Hinge count printed on the sheet |
| C3 | Door width | Hinged door wider than **600 mm** | Split into two doors |
| C4 | Wall unit fixing | Wall unit with no hanging rail or cleat | Add J7 |
| C5 | Drawer runner fit | Carcass depth shorter than the shortest runner + 10 mm | Pick a shorter runner or deepen the unit |
| C6 | Doors meet | Door total width does not equal unit width minus reveals (catches mistakes like F2) | Shows the difference in mm |
| C7 | Tall unit tipping | Tall unit or wardrobe over 1800 mm with no wall fixing noted | Add anti-tip fixing to the notes |
| C8 | Board fit | Any part longer than the sheet (2440 × 1220) | Split the part or join |

**[OWNER]:** correct the limits from experience, and add the checks you find yourself telling apprentices again and again. Those are the ones members will value most.

### 4c. Shop settings (member-level, not rules)

Board thickness (18/16), back thickness (3/6), sheet size (2440 × 1220), kerf, edge band thickness, plinth height, runner lengths stocked, hinge type, standard heights (base 720, wall 700, worktop 900 from the floor, wall unit bottom 1450 from the floor). These go in the shared Settings panel, Construction tab.

## 5. Findings in the current wardrobe cutlist (`cutlist.html`)

Found while drafting this plan, 2026-11-17. **F1–F3 FIXED 2026-11-17** (details in `docs/tools/cutlist.md`). Two more found while fixing, left for the owner: the shared-divider unit join sizes each unit as if it had two sides (tops ~9 mm short), and drawers behind a full-height door get external-size fronts.

- **F1. Groove depth equals back thickness.** The inset back is cut at opening + 2 × back thickness, so a 3 mm back assumes a 3 mm-deep groove. Grooves are usually about 8–10 mm deep in 18 mm board. If the workshop cuts deeper grooves, the back panel comes out up to about 12 mm short each way and rattles. Needs a separate "groove depth" setting. **[OWNER]: how deep do you groove?**
- **F2. Doors overlap on dividers (real bug).** Every hinged door gets the full outer overlay (board − clearance, 16 mm) on **both** sides, even where it meets a shared divider. On the default wardrobe (one carcass, 3 sections, 18 mm board) the three doors add up to **24 mm wider than the carcass**, and neighbouring doors overlap by about 14 mm on each divider. A member cutting the default would have to trim the doors. Fix: over a divider each door covers (divider − door gap) / 2. Small change in `calculate()`, needs a before/after check on a printed sheet.
- F3 (minor). The drawer-front formula uses the "Edge clearance" input as overlay (default 11 in the code, 2 in the field), while doors use board − clearance. Drawer fronts and doors in the same section can come out different widths. Fold into the J9 rule.

The engine is a separate build (owner decision), so there is no part-for-part parity requirement; the fixed `cutlist.html` is still a useful cross-check for plain wardrobes.

## 6. Where the AI helps (and where it does not)

Helps:
- **Words → spec:** "kitchen L-shape, 3.2 m by 2.1 m, sink under the window, tall unit for the oven" → a spec filled into the editor, with its guesses marked.
- **Sketch photo → spec:** the hand drawing or WhatsApp photo jobs actually arrive as. Measurements it can't read are left blank and flagged, never guessed.
- **Explain a rule or a check** in plain words, using the "why" column above.
- **Suggest** ("this 1000 mm wall unit will sag at the shelf; split it into 2 × 500?"). The member presses accept.

Does not:
- size any part, count boards, or touch the printed sheet;
- change a member's shop settings or overrides by itself.

How: Claude API via `concierge-api` (key stored as a Worker secret, never in the browser), with the spec format as a strict output schema and a few worked examples. No training. Members only, with a daily cap per member. Cost per call is small; check the actual figure at build time.

Later: keep each member's edits to AI-suggested specs (with their consent) and use their own past jobs as examples, so the suggestions follow how their workshop builds.

## 7. Build order (one step per session)

0. **Owner:** correct section 4 (and answer F1). Check the cutlist/cut-sheet usage numbers in Concierge admin Insights to confirm the demand is there.
1. ~~Fix F1–F3 in the current wardrobe tool.~~ ✅ DONE 2026-11-17.
2. **Spec format + engine** (`js/smart/engine.js`, no UI): wardrobe units first, written fresh against the construction standard. Cross-check plain wardrobes against the fixed `cutlist.html`. New page `smart-generator.html` listed under Tools as **Experimental** (member-first). **Engine DONE 2026-11-19 (owner: "yes" to starting the wardrobe engine):**
   - `js/smart/engine.js` (`window.SmartEngine`): **positions first**: every part is placed as a box (mm; x right, y up, z front to back) and the cut list is read off the boxes (`cutList`), so the list and the 3D model cannot disagree. `build(spec)` returns `{boxes, parts, clashes, warnings}`; `forViewer(boxes)` gives the shape `js/cutlist-3d.js` draws (`Cutlist3D.mount(host, boxes)`).
   - **Spec (wardrobe):** `{ w, h, d, units, sections:[{zones:[{type:'shelves'|'hanging'|'drawers', h, shelves, drawers}], door:{on, count, type:'hinged'|'sliding', bottom:'full'|'panel'}}], shop:{...} }`. `SHOP` holds the standard (board 18, inset back 3 in an 8 mm groove with 1 mm play, shelf clearance 2 and set back 50, edge clearance 2, door gap 2, top/bottom gap 2, runner gap 27, box set back 100, drawer chest 80/60/9/3, subframe built-in 100 high set back 60 with 18 mm rails and 3 mm face gap, flush end panels, no pelmet); `shop` overrides any of it (deep merge), which is where a member's own clearances and the future Construction tab plug in.
   - **Zones are stacked from the bottom at their real heights** and the top zone takes what is left (the cutlist stretches zones to fit, so its 3D positions are approximate); a warning is raised if zones add up to more than the inside height.
   - **Parity test** `node scripts/test-smart-engine.mjs` (Playwright + a local server): 9 wardrobes (default; 2 units × 4 sections; outside drawers; nail-on back + flush toe kick; separate plinth; sliding doors; extended end panels + pelmet; 5 sections with a member's own clearances; 3 units × 6 sections with manual mid-rails): **every part name, size and count matches `cutlist.html`, and no parts clash.** Proven to catch errors: a planted drawer-box set-back change and a planted long mid-rail were both reported (the mid-rail as a size difference AND a clash with the back rail).
   - Kept for parity, worth the owner's eye later: shelf depth = depth − 50 ignores the back panel; end panel depth adds the *shelf* clearance; sliding leaves are 55% of the opening. Next: the experimental page (spec editor + 3D + cut list) or kitchen units once the owner answers the kitchen questions.
   - **Experimental page DONE 2026-11-20 (owner: "go with A … put an under construction label so people can try it out but we don't bear liability"):** `smart-generator.html` (plain HTML on `css/app.css`, noindex, not in the sitemap). Open to everyone so people can try it; client 3D file and SketchUp file are members only (same as the cutlist). Spec editor: size, carcasses (1–4), sections (1–8), per section a front (no door / 1 or 2 hinged / sliding) and up to 4 spaces listed top to bottom (shelves, hanging, drawers; the top space takes the rest). Construction settings (board, back type/thickness, groove, edge gap, door gap, runner gap, toe kick height/set back, subframe mode) remembered per device in `nwd-smart-prefs`, Reset to standard. Output: warnings + clashes (or a green "no clashes"), the shared 3D viewer, the cut list grouped by carcass/subframe/doors/shelves/drawers/end panels with piece count and board m² (backs excluded); on phones notes move under the part name. **Liability:** a yellow "Under construction" banner (experiment, not fully checked, may change or be removed, check every size before cutting, Neewoody and Carpentry Concierge accept no responsibility for material cut, work done or money spent; WhatsApp link to report problems); a tick box "I will check every size myself before cutting" is required before Send to the Cut Sheet, Print or the exports (remembered per device, `nwd-smart-ack`); the printout carries the same notice in a box. A disclaimer limits exposure but is not legal advice. **Send to the Cut Sheet:** writes `nwd-smart-handoff` `{from, at, name, parts:[{name,L,W,qty}], thick}`; `cut-sheet.html` `takeSmartHandoff()` reads it once on load (ignored after 30 min), asks before replacing a list that has parts (the current list stays in its project; `newList()` offers to save an unsaved one), names the list "Wardrobe WxHxD (Smart Generator, check sizes)". Edge banding comes on as standard (2026-11-20): `SmartEngine.edges(part)` (same rules as the cutlist's `ebDefault`, enforced by the parity test) shows per part on the page ("all round", "1 long, 2 short"…) with the total metres, and travels in the handoff as `eb {t,r,b,l}` so the Cut Sheet opens with the edges marked; length = the longer size (grain), so the long edges are l/r. Members tap off what a job does not need. Listed on `/tools` and in the member Tools tab as Experimental; What's new #44. Tested in Playwright: default and changed specs build with no clashes, bad sizes show "Fix these first", the tick box blocks sending, handoff lands 29 parts with thickness 18 and is removed after use, no horizontal scroll at 375 px.
3. **Kitchen units:** base, wall, tall, drawers, plinth, hanging rail. Test against a real past Neewoody kitchen's cut list.
   **Started 2026-11-21 (owner: "yes, start building"), first test job the Prampram kitchen:**
   - `kitchen(spec)` in `js/smart/engine.js`, reached through `build()` when `spec.type === 'kitchen'`. Wardrobe output is unchanged (old and new engine compared: identical).
   - **Spec:** worktop height, room width, and runs. A run is a wall (back, left or right), a start position, a stand-off from the wall, a carcass depth, base or wall, and for wall runs a bottom height, a height and a ceiling filler.
   - **Units:**
     - `base` (drawers listed top to bottom, or doors)
     - `sink` (no back; warns about the sink cut-out against the rail gap)
     - `wall` (shelves; `fixed` = how many of the lowest shelves are fixed)
     - `panel` (18 mm side panel between units, floor to carcass top, +5 mm deep)
     - `filler`
     - `cornerL` (back leg, return, return depth, side; the L bottom/top/shelves are one routed blank each; bi-fold pair; carousel optional)
   - **Base units:** legs, 4 rails, J-profile-shortened fronts. A `hob` warning fires when the cut-out is deeper than the gap between the top rails.
   - **Hardware tallies:** legs, J-profiles, hinges by door height, bi-fold sets, runners by length, toe-kick 3 m boards per run, carousel.
   - **Ceiling filler strips** are listed as parts (≤ 2400 pieces).
   - **Test:** `node scripts/test-kitchen-prampram.mjs` (plain Node, no browser): main U run, right run and both wall-cabinet runs. 304 pieces, **no clashes**, 24 boards by the Cut Sheet's packing (backs excluded).
   - **It found two real problems in the job:** the hob cut-out (490) was deeper than the 420 between D's top rails, and the sink cut-out (420) had 0 mm to spare between E's rails. **Owner's fixes (2026-11-21), now built:**
     - **Under a hob,** the front rail is stood upright, the flat back rail is left out, and the upright back rail comes up to the top. That gives 544 mm for the hob, and the top drawer box stays under the front rail.
     - **Under a sink,** the flat rails are 60 wide (`sinkRail`), giving 460 mm, so 40 mm spare.
   - ~~Not yet:~~ **Built 2026-11-23:** tall unit A, pantry K, the island, the laundry (owner: their own logic).
   - **Owner's answers 2026-11-23:** (1) tall units stay within the board: 240 overall max, 230 box on 10 cm legs for a 4×8 (engine: box ≤ board length − 140, so 2300); a board-size setting (4×8, 4×9, 6×9; the owner avoids 4×9 and 6×9 because they almost never come in laminate, always chipboard). Amina's 270 units are two stacked boxes, one holding both appliances and one above. (2) K's door: one fold, full height. (3) Island: legs and a toe kick (no plinth frame). (4) Island sliding doors: bottom-rolling track.
   - **Built:** `tall` unit with zones bottom to top (`drawer h [xN]`, `oven`, `micro` (shelf + lift-up flap, J at the bottom edge), `cubby h RxC`, `shelves N`, `|` = upper box), fixed shelves between zones, internal dividers stop at the back rails, oven niche checks (560 wide, 600 high inside) and a vent note; doors over shelves/cubbies (hinged per box, or one fold over all); a warning when a top-edge J-profile ends above 1800. Tall end panels (`panel` with `h`, `extraD`) split at the box joint when longer than the board. Island run (x, z, axis, depth, top = quartz underside): units on legs, carcass = top − 100 band − legs; `slide` units are back-to-back pairs with two overlapping leaves on a bottom track; one-sided units get a back cover; end panels and the 100 gloss band all round; toe kick all round. Laundry: run `carcTop`, unit `frontTop`, run `items` (bought items). `price.js` packs on the chosen board.
   - **Owner's follow-up 2026-11-23:** tall units usually have cup-hinge or lift-up doors; K's fold is a customer request. Lift-ups come in two kinds: on hinges with a gas or mechanical spring stay, and hingeless fittings. Accra sliding attachments (flat track below, bigger track above) don't suit a full-depth carcass and side panel: the carcass is set back by the top track's depth. What matters inside most units is how many shelves (the cut list); the installer places them on site; exact positions are an option for the 3D and drawings. Drawer boxes are lower than their faces (a settings section). Decide A's heights from the oven and microwave. Pulls at hand height. Laundry wall cabinets copy C's height. Islands with an overhang: one large panel the size of the top less the doubled edge (usually 8 cm all round), not strips. B gets a vertical divider. Island where Amina drew it.
   - **Built the same day:** door type per tall box (`boxDoors`: hinged, liftHinge, liftFree, slide, fold), microwave flap `lift`, `slidePair()` with the carcass set back `slideD` (50; tracks `slideBot` 10, `slideTop` 30, all settings), `drawerBox()` (front − `drawerDrop` 50, min 80), J edge by `reach` 1800, shelf `at` / `shelfAt`, centre divider over 800, island `topW`/`ohStart`/`ohEnd` + Island Top Panel (no banding). Track depths and the drawer drop are first values for the owner to correct.
   - **Door types everywhere (owner 2026-11-23):** "base units and primary wall units are pretty much hinged doors but wall units can sometimes have multiple horizontal doors that lift up"; base units with doors get a type (useful for TV units, which usually drop down, supported or unsupported by a strut); wall units hinged or lift-up, and lift-ups follow the shelves behind them. Research (Blum AVENTOS, Grass Kinvaro, Sugatsune): lift-ups come as a flap on hinges with a stay (HK-type, single flaps about 350-600), parallel lift (HL, 350-600), up-and-over (HS, up to about 800), bi-fold lift (HF / F-20, cabinets about 480-1040); drop-downs use bottom hinges with a soft-down stay sized by door height x weight, the short stays suiting low TV-unit flaps. Built: `doorSet()` shared by base, wall and tall units; lift-ups split one per shelf space; bi-fold lift = upper panel (no handle) + lower panel; drop-downs pull on the top edge.
   - **Standard for everyone (owner 2026-11-23):** "I am not building this just for myself." L corners are non-standard (an option only); blind corners are standard and Euro modular rules apply; Amina's laundry and U are non-standard and come off the page. Owner's blind-corner rules: base 1000 or 1200; corner gap = an 8 cm filler; the blind part closed by a panel on the front; wall corners are blind corners too. Built: unit `blind` (side, otherD, doors/door type, shelves, optional magic corner / LeMans pull-out); starters straight (3000), L (3000 + left run), U (3600 + both side runs), laundry (sink unit, washer and dryer spaces, cupboard, wall units); side runs start at the blind run's carcass + back + door (581 base, 321 wall) and begin with the 80 filler. Prampram kitchen/laundry at `#prampram` / `#prampram-laundry` (not linked).
   - **Undermount vs side mount (owner 2026-11-23, "research undermount installation procedures and tolerances, Temax and Blum"):** Blum TANDEM/MOVENTO: inside drawer width = opening − 42 mm (tolerance +0/−1.5), drawer sides 16 mm max, bottom recess 13 mm, drawer length = nominal length − 10, minimum clearances about 7 mm above and 14 mm below the box, rear notches and a hole for the tilt/hook device per the runner sheet, locking devices on the front. Knape & Vogt MuV: the same 42 mm deduction, 12.7 recess, 16 mm sides. Temax: no installation sheet found; a supplier lists Temax runners 250–550 mm in 16 and 18 mm side versions. Built as the kitchen setting `runner` with every value editable. **Temax sheet for 18 mm boards (owner, 2026-11-24):** outer box = opening − 10, inner = opening − 46, bottom recess 12-13, back notched 30 × 12-13 at both bottom corners, hook holes Ø5-6 at 11 up / 7 in from each side's inner face, rail set back 5 (overlay), 37 + front thickness (push-to-open), +front thickness (inset); 3 screws a rail. The sheet gives no runner lengths or drawer-length rule, so the box stays nominal − 10. Default deduction changed 42 → 46.
   - **To confirm with the owner:** (older list) the heights inside A (drawer 300, oven niche 600, microwave 450) and K (drawers 300/2×300/3×200, cubbies 300); which side Island A faces; how the quartz is carried over the band; the laundry wall-cabinet height; whether tall doors pull from the top edge (Amina's rule) when the edge is at 2.7 m.
   - **Kitchen editor on the page DONE 2026-11-21 (owner: "build the kitchen editor on the Smart Generator page"):** `smart-generator.html` has a Wardrobe / Kitchen switch (remembered per device in `nwd-smart-mode`; `#kitchen` in the URL opens it). Kitchen side:
     - worktop height and back wall length; "Start a straight kitchen" and "Load a U-shaped example" (the Prampram job without names: gives exactly the test's 218 rows / 304 pieces, no clashes).
     - **Runs** (name, base or wall, which wall, depth, starts at, off the wall; wall runs add bottom height, height, ceiling filler) and **units** in each run (type, name, width, move left/right, remove). Per type: base = drawers (heights top down, shared out to fit) or doors + shelves, and a hob cut-out depth; sink = doors + cut-out size; wall = doors, shelves, fixed; L corner = side, return, return depth, carousel or shelves; note shown in the checks.
     - Kitchen construction settings (board, back, legs, J-profile, rails, sink rails, door edge gap, gap between fronts, runner gap), remembered in `nwd-smart-kprefs`; the kitchen itself is kept in `nwd-smart-kitchen`.
     - Checks before building (sizes in range, sink/hob cut-outs fit, L corner legs longer than the depths) and, after, how each run adds up against the back wall.
     - Output shares the wardrobe's: 3D (kitchen z flipped for the viewer), cut list grouped Carcass / Rails / Shelves / Doors / Drawers / Side panels and fillers, a **Hardware and bought items** list, print, Send to the Cut Sheet (name "Kitchen, worktop 900 (Smart Generator, check sizes)"; the Cut Sheet counts the 3 mm backs too, so the U example shows 29 boards there against the test's 24 without backs), client 3D and SketchUp files for members.
   - **Handle type (owner 2026-11-21: "normally we would have to choose handle type to shorten drawer faces like that"):** the starter kitchen showed gaps above every front because the J-profile shortening was always on. Now `kshop.handle` = `'bar'` (bar handles or knobs: full-height fronts; hardware list says "Handles or knobs (one per front)") or `'jprofile'` (fronts shortened by `jH`; the engine default, so `test-kitchen-prampram.mjs` is unchanged). The editor has a Handles select in the Kitchen card; a new or straight kitchen starts on bar handles, the U-shaped example on J-profile. Example (straight kitchen, unit A top drawer): bar 596 × 134, J-profile 596 × 99. `engine.js?v=20261121c`.
   - **Playwright installed 2026-11-21** (owner's go-ahead) in the main checkout's `node_modules` (`--no-save`) + its Chromium; the wardrobe parity test passes 9/9 on Windows (it now starts `python` on Windows, `python3` elsewhere).
   - **Confirmed by the owner (2026-11-21):**
     - **L blanks** are a square at the larger leg size (B: 979 × 979). The machine shop cuts the square and the workshop cuts the L out, since shops don't cut complicated shapes.
     - **Base carcass depth** = client's depth − 20.
     - Amina's wall depths (30 / 28) are her carcass depths without doors.
4. **Checks** (section 4b) + **Construction tab** in the shared Settings panel.
5. **Spec editor + front-view drawing** (new member tool page), sending parts straight into the Cut Sheet (one cut list per material).
6. **AI: words → spec.** Then **sketch photo → spec.**
7. TV units, vanities, office desks as presets of the same units. Beds (mostly solid timber) only after this, as their own thing. **Superseded 2026-12-21:** these all become starters in the Cabinets and Furniture section (section 9), built from general blocks; the first test job is a laminate bed with drawers.

Each step ships on its own and is useful without the next one.

## 8. Open questions for the owner

- The answers marked [OWNER] in sections 4 and 5.
- Name on the member tools page: "Smart generator" (owner liked it) or "Smart cut list"?
- Should the Construction standard also become an Academy series? It's the knowledge members can't get anywhere else.
- Member-first per the tools rule (the wardrobe cutlist stays free). Does the AI part need a usage cap beyond membership?

## Trained on the owner's own cut sheets (2026-11-24)

The owner cut Amina's kitchen by hand on the Cut Sheet; the differences from the generator were listed and he asked for the engine to be trained on them, leaving faces shortened by the J-profile setting. Now standard in `KSHOP` (all editable): `sinkRail` 80 (trimmed on site), `panelExtra` 7, `kEdge` 2.5 / `kGap` 5 (changed to 2 / 3 on 2026-11-30, owner), `adjFull`, `tallBase: 'plinth'`, `panelJoint: 'board'`, `shelfWhole`, `cubbyRebate`, `fillScribe` 20 / `fillSupport` 80, base L corners with a full L top, kitchen banding by `p.kit`. Island `run.frame`: `islandDrawerD` 580, `frameGap` 350, `slideInD` 91, `slideInTrack` 20, `slideInOverlap` 96. Amina's spec in `scripts/test-kitchen-prampram.mjs` (FULL) and `smart-generator.html#prampram` match his build (tall panels both sides, scribe allowance A 45 and K 75, A's lower box 1500, right-wall cabinets 1360 with an end panel, F upper end panel). Left as they were: D's hob rails (his own rule), cubby divider depth (stops at the back rail), island frame length 1660 vs his 1664.

## Tabs and the kitchen Setup (2026-12-16)

Owner: "move to a tab system instead of a long scroll. First tab Setup, which generates the Runs, which can be changed and follow the walls; pipes for sinks, washing machines and dishwashers, ticking one means entering its position before going on; a one-dimensional sketch of the runs, and sketch buttons to choose the layout; a big 3D tab and a small one on another tab."

- **Tabs** (`#tabs`, ARIA tablist, arrow keys, remembered per mode in `nwd-smart-tab`): kitchen = Setup, Runs, 3D view, Cut list, Settings; wardrobe = Design, 3D view, Cut list, Settings. Panes `#p-setup`, `#p-runs`, `#p-design`, `#p-3d`, `#p-list`, `#p-settings`; the console stays on the right. One 3D view (`#v3d`) is moved by `place3D()` into the `.slot3d` of the tab on screen (big on 3D view, small beside the runs or the wardrobe design); it is framed again whenever the model's size changes (it was first framed while hidden). Warnings go to every `.warnbox`. Print shows only the Cut list pane.
- **Setup** (`KS.setup`, saved with the kitchen): layout buttons (straight, L corner left, L corner right, U, galley = runs on the left and right walls; back = the width between them), island tick, wall lengths (side walls measured from the back corner), sink / dishwasher / washing machine with wall + pipe position (required, 100 mm in from each end; Next is disabled and the boxes go red until filled), hob tick, base depth, wall cabinets yes/no with bottom and height, then the old worktop/handle/board/tall settings. Plan from above (`planSvg`) drawn from the engine's own parts, walls with lengths, appliance spaces and pipe markers; tap a unit to open it on the Runs tab.
- **Run generator** (`genRuns`): standard blind corners (1000) on the back run where a side wall is used; side runs start at depth + back + door with the 80 mm corner filler; sink unit (800, or 600 on a short stretch) centred on its pipes, dishwasher / washing machine as 600 spaces at theirs (moved along if they collide, with a note if they had to move); the rest filled with units about 600 wide in whole 50s (under 250 = filler), drawers and doors alternating; the hob on a drawer unit ≥ 600 near the middle, not beside the sink; wall cabinets over every base run, lined up with the back-wall base units and named "<unit> upper"; island 600 deep, up to 2400 long, 1000 mm walkway from the back run. Sink cut-out depth keeps clear of the two flat sink rails.
- **Follows the walls**: until a run is changed by hand (`KS.edited`), any Setup change makes the runs again. After a hand edit, a new wall length re-fits each run that filled its wall; "Rebuild the runs from this setup" starts again. **Fit to the wall** (`fitRun`): a corner unit at the end stays in the corner; loose fillers (and units a fit added) just before it are joined with the difference into one filler (< 250) or one unit (250 to 1000); otherwise the last ordinary unit takes it.
- Older kitchens and the owner's `#prampram` job get a setup read off their runs (`ensureSetup`, marked as hand-edited so nothing is rebuilt). Amina's kitchen unchanged: 479 pieces, no clashes.
- Pipe checks: a note when a pipe is not behind the sink unit (sink) or an appliance space / the sink unit (dishwasher, washing machine).
- **Hob position (owner 2026-12-16: "clicking hob doesn't ask where the gas line or hob switch is"):** the hob is a fourth Setup item (`SVCS` key `hob`): tick it and give the wall and the gas line or cooker switch position (required). The hob unit (600, drawers 380/380, hob cut-out) is centred on that point like the sink on its pipes; it replaced the automatic "drawer unit near the middle" choice. Older saved setups with the plain hob tick get an empty position and ask for it; kitchens read off their runs (incl. `#prampram`) take the hob unit's centre. A note shows if the mark is not behind the hob unit. What's new #89.
- **Starts blank (owner 2026-12-16: "a new user should be starting from scratch"; he kept seeing Amina's laundry, "washer and frame"):** a new kitchen (`blankKitchen`) has no wall lengths and nothing ticked; Runs, 3D and Cut list say "Nothing to build yet" as a plain note, not an error. Setup has **Start a new kitchen** (keeps the construction settings). The owner's `#prampram` / `#prampram-laundry` links no longer replace the kitchen the device remembers (`jobOnly`: saved under `nwd-smart-kitchen-job`; opening a file ends it). A device that already had one of those jobs saved as its kitchen (from before the fix) has it moved to the job slot on load (`isOwnerJob`: a "washer and frame" unit, or the "Left wall, tall" run with "Island A") and starts blank. What's new #90.
- **Wardrobe adjustable shelves are cut full width (owner 2026-12-16)**, trimmed when fitted, as in kitchens; the 3D box keeps the clearance. Same in `cutlist.html` (parity test 9/9).

**Kitchen and Laundry separate (owner 2026-12-16: "separate kitchen and laundry at the top"):** the switch is Wardrobe | Kitchen | Laundry (`#kitchen`, `#laundry`). Both use the kitchen engine and tabs (`mode` stays 'kitchen' internally; `room` = kitchen | laundry). Each room keeps its own design (`nwd-smart-kitchen` / `nwd-smart-laundry`; switching saves one and loads the other, `kLoad`). Laundry Setup: sink, washing machine and a new **dryer** (600 space at its socket or vent, `SVCS` key `dr`), no hob, dishwasher or island (`ROOMSVC`, `svcList()`); labels say laundry. Saved and downloaded files carry `mode: 'laundry'`; `#prampram-laundry` opens in Laundry. What's new #91.

**Sink and hob sizes, no stray fillers (owner 2026-12-17):** Setup has a Size select for the sink (`SVCSIZE`: 600 single bowl, 800 large or 1½ bowl (default), 900 double, 1000 large double) and the hob (600 = 60 cm, 800 = 70–75 cm, 900 = 90 cm); the value is the cabinet width (`svc.<key>.size`). In `genRuns`, a sink or hob is centred on its pipes, but a gap under 300 mm beside it (it became a filler: back 3000 L kitchen with the sink pipes at 1500 gave blind 1000 + 100 filler + sink) is closed by sliding the cabinet up to its neighbour while the pipes stay at least 100 mm inside. What's new #94.

**Runs plan widths and the drawer picker (2026-12-17).** Owner: "measurements of the cabinets displayed under each unit" and "a user has to calculate and input with commas… an option to select number of drawers, equal or dynamic sizing". The Runs plan labels each unit's width along the front of its run. Drawers: count + Sizes (all the same / shallow on top, deeper below / set each one). Set each one takes the REAL front heights of the upper drawers; the bottom drawer takes the rest. The engine still reads shares (`u.drawers`), so the page turns the typed fronts into shares using the space read off the last build (fronts + J-profiles, adjusted by the door gap for a different count): each typed front comes out exactly. Tested on Amina's unit C: 150 typed = 150 cut; 3 to 4 to 2 to 5 drawers; too-tall upper drawers give a message instead of a negative bottom drawer.

**Plan warnings (2026-12-17).** Owner: a run past its wall, and changes that move or shrink the sink, hob or appliance spaces, should warn in red. `planIssues()` in smart-generator.html. Advice given on run clashes: warn, never auto-move; at a corner the run that does not hold the corner stops short (blind corner + 80 filler is the standard), a tall unit and wall cabinets on one wall must not share an x range, and the island keeps a walkway (not checked yet). Tested on Amina's kitchen (no false warnings; C widened = overrun; E at 500 = pipes off + too small; right run started at 300 = F/G/H clash, K/J upper same-wall clash) and her laundry (washing machine space 550 = too narrow).

**Island walkway (2026-12-17).** Owner set the minimum at 900 mm. Measured from the island top (topW across, centred on the cabinets; ohStart/ohEnd along) to the nearest base-level unit of another run on each side, or the wall where none. Amina's kitchen: 897 mm to H, 887 mm to A, so it warns there.

**Review fixes (2026-12-19).** The island walkway check measured to a back, left and right wall in every layout; it now uses only the walls the layout has (`usedWalls`: straight = back only, L = back + one side, galley = the two side walls), so a straight kitchen's island is no longer warned about side walls that are not there. In `genRuns` the island block declared its own `room` variable, which JavaScript hoists, so the "not in a laundry" test always passed; renamed to `roomD`. The drawer picker's local `mode` renamed to `dm` (it hid the page's mode). Checked: wardrobe parity 9/9, Amina kitchen 479 pieces and laundry 38, no clashes; custom drawer fronts come out as typed.

## 9. Cabinets and Furniture (planned 2026-12-21, nothing built)

Owner: "a Cabinets and Furniture section of the Smart Generator so people can generally build from scratch in there", with his curved-corner bed as the test case. Decided with the owner: **build it from general blocks put together, not a list of furniture types**; boxes, grids, decks and panels first, curves last.

### 9a. Blocks

| Block | What it is | Engine today |
|---|---|---|
| **Box** | Carcass: w / h / d, base (built-in grid with sides to the floor, separate plinth, legs, none), back (none, inset, nail-on, applied backer), interior zones (dividers, shelves, drawers) | Yes (wardrobe sections, kitchen units) |
| **Grid** | Frame: long rails + cross rails at a spacing, given rail height; under a box, as a filler, or as a core | Partly (wardrobe subframe, island frame) |
| **Deck** | One board over a grid or box (tops, the middle of a bed) | Yes, as tops |
| **Panel** | Board fixed to a face: optional doubling strip (e.g. top 10 cm doubled), optional rounded corners (router template), optional cut-outs | Partly (end panels, kitchen side panels) |
| **Cut-outs** | Openings routed in a panel after fixing, taken from the bays of the box behind it (flush-trim bit) | No |
| **Inset fronts** | Drawer fronts / doors set into a cut-out, flush with the panel; the box behind keeps its full depth | Drawers yes, inset no |
| **Curved shell** | One or two kerfed layers wrapping a grid with plan radii | No |
| **Contents rule** | What must fit inside: size, clearance, corner radius (mattress, TV, appliance, files) | Same idea as the kitchen appliance spaces |

### 9b. Rules for the engine

1. **A short list of joins**, each a rule that sets sizes: *sits on*, *between* (e.g. bottom between the sides), *fixed to the face of*, *butts against*. No free placement without a join rule.
2. **Positions first**, as for wardrobes and kitchens: every block placed in 3D, the cut list read off the parts, the clash check run. The clash check is what catches bad corners (radius vs the box beside it, inside curve vs the contents).
3. **Own file** `js/smart/furniture.js`, using the engine's box builder without changing it. Wardrobe parity (9/9), Amina's kitchen (479 pieces) and laundry must stay identical.
4. **Hidden parts get no banding** (grids, backers, supports, the middle deck), by a flag like the kitchen's `p.kit`.
5. **Curved parts go to the machine shop as rectangles** (like the L-corner blanks). The Cut Sheet carries a note; the workshop detail (radius, kerf zones and spacing, trim lines) goes in the assembly pack.
6. Same notice and "I will check every size" tick as the rest of the Smart Generator.

### 9c. Build order (one step per session), with the bed as the test at each step

1. **Boxes, grids, decks, panels** placed by numbers. Test `scripts/test-bed.mjs`: the bed without curves matches the owner's own cut list part for part (9d).
2. **Cut-outs and inset drawers.** Test: openings 214 × 908, inset 18 mm fronts flush with the 18 mm side, 22" (550) runners fit in the 600 box.
3. **Contents rule.** Enter the mattress (72 × 75 in) and clearance; the inside size comes out (1855 × 1930); warn when under.
4. **Rounded corners and curved shells:** plan radius, layers, arc lengths, kerf spacing, and two checks: (a) the outside radius is no more than the depth of the part the curve sits in (else the box corner behind clashes), (b) the inside curve clears the contents' corner (largest outside radius ≈ 80 mm + the mattress corner radius at this bed's clearances). Test: the footboard in 9d.
5. **Starters and the assembly pack:** bed with drawers, TV unit, dresser, open shelving as starters to edit (nobody starts from an empty screen); plan and front views with sizes, click a block to edit (the Runs-tab pattern); assembly steps follow the order the blocks go together.

**Decided 2026-12-21 (owner): curves stay a workshop problem.** The generator gives the rectangle each curved part is cut from; rounding, kerfing and routed openings are written in the block's note.

**Step 1 BUILT 2026-12-21 (boxes, grids, decks, panels).** `js/smart/furniture.js` (`window.SmartFurniture`: `build(spec)` returns `{boxes, parts, clashes, warnings}`, `cutList`, `footprint`, `STARTERS.bed` / `box`, `blank(kind)`); engine.js untouched. A block is `{kind, name, facing front|back|left|right, x, y, z, w, h, d, ...}`; position = footprint corner nearest left, floor and front; parts are built facing front and turned. Box: sides to the floor, top over, bottom between on the base grid (`base:'grid'`, `baseH`, `cross`), `bays` (dividers between bottom and top), fixed `shelves` a bay, `back` none | thin (nailed on behind) | board. Grid: long rails full length, `cross` rails between, `ends` true/false. Deck: one board, `band` none | front | all. Panel: `layers` 1-3, `dbl` doubling strip height behind the top, `band` all | top | none. Parts carry their own banding (`p.band`, hidden parts none); the page uses `EB(p) = p.band || SmartEngine.edges(p)` so wardrobe/kitchen banding is unchanged. Page: Furniture switch (`#furniture`), Design tab = starter + block cards (copy, copy mirrored left to right, move, remove; the list is redrawn only on add/remove/move/kind change, never while typing), Settings = board and back thickness saved in the design's `cons`; state in `nwd-smart-furniture`; My files / download carry `{mode:'furniture', design}`. Cut list, 3D, clash check, Send to the Cut Sheet, Price this job (boards, backs and edge band only), print and 3D exports work; the assembly pack is hidden (step 5). Test: `node scripts/test-bed.mjs` (the bed's platforms and middle against the owner's cut list, 44 pieces, no clashes, 1927 wide, 1855 inside the rims). Next: step 2 (cut-outs, inset fronts, drawers in a box).

**Step 2 BUILT 2026-12-21 (drawers, inset fronts, cut-outs).** Box: `drawers` = drawers stacked in every bay (0 = open; a bay with drawers gets no shelves), `fronts` inset (inside the opening, flush with the box's front edges, `gap` clear all round) | overlay (over the box face, `gap` at the edges and between). Drawer boxes follow the wardrobe engine: width = opening − `runGap` (27), sides = slot − 24 high on an 18 base, base under, front/back full width, sides between, runner = longest of 600…250 that fits the depth less 10 (behind an inset front, the depth less the front). Panel: `cutFrom` = a box's name; only a panel touching that box's face (within 1 mm) gets its bay openings; the cut list keeps one whole rectangle with the note "N openings W × H routed after fixing (flush-trim bit following …)", while the 3D draws the panel in pieces round the openings. The covered box's fronts move into the panel, flush with its face, and its drawer boxes start at the box face; a panel thicker than one board warns that the box sits back from the fronts. Warnings: cut-outs from a non-box, the panel facing another way, the panel not against the box. Settings: `gap` (2) and `runGap` (27) in the design's `cons`. The page's Drawers a bay / Drawer fronts / Cut-outs from the box behind fields (renaming a box keeps panels pointing at it); Price this job now sends screws and runners (no handles). **The 2 mm front gap and the 2 mm inset clearance are assumptions: owner to confirm.** Bed test: 4 fronts 904 × 210, bases 881 × 550, box sides 514 × 190, openings 908 × 214, fronts flush, 550 runners, 68 pieces, no clashes. Next: step 3 (contents rule).

**Step 3 BUILT 2026-12-21 (the contents rule).** New block kind `contents` (what must fit: a mattress, a TV, an appliance): sizes in inches (default) or mm, its own corner radius, play wanted (`clear`, mm, both sides together, default 25 since 2026-12-29, was 20), a side left open (`open`: none / front / back / left / right, e.g. a niche), rounded inside corners round it (`cornerR`, `corners` front | all). Never cut; drawn see-through in 3D (`kind: 'contents'`, `js/cutlist-3d.js` opacity .25, not tappable) and skipped by the clash check. `contentsRule()` in `furniture.js`: from the middle of the contents it looks left, right, front and back for the nearest part at the contents' height, and up for the nearest part over it; returns inside size, play and `rmax` (result `r.contents`). Warns when a part runs into it (one line per block), play is under `clear`, a side has nothing holding it (unless it is the open side), the height over it is short, or rounded inside corners are too round: with the contents centred the frame's curve clears its corner when `Ri <= r + g × √2 / (√2 − 1)` (g = the smaller half-play). Any block can be **left out of the cut list** (`skip`, page: Cut list = Leave out: made in the workshop or bought): drawn and checked, never cut. Bed starter: the curved footboard's two skins as a skipped 2-layer panel at the front, and the Ghana queen (72 × 75 × 8 in, R30) on the deck at x 49, z 48: inside 1855 × 1930, play 26 / 25, the footboard's R60 inside corners clear (R72 the most). A 72 × 78 mattress is flagged (runs into the headboard, −51 mm). Page: Add contents button, contents fields (sizes convert when the unit changes), a "What must fit" card above the 3D view, and contents that do not fit count as a problem (red "Check these"). Cut list unchanged (68 pieces). **Owner confirmed 2026-12-22: the mattress is 8 or 10 in thick, the footboard is 450 high.** The starter uses 8; the bed test checks both (same play; the top sits 553 or 604 off the floor). Next: step 4 (curved shell).

**Drawer system = ADD undermount, 18 mm sides (2026-12-21, owner: "the runners for Amina's kitchen turned out to be for 16 mm ply; found a supplier that can send runners for 18 mm ply, build our drawer system around this").** ADD Hardware full-extension concealed slide, 18 mm side version (sheet sent by the owner, one page, drawings only): inside width = cabinet inside width − 49 (+0/−1) (box outside = opening − 13, 6.5 a side), sides max 19, bottom raised max 11 in the sides, min 27.5 from the cabinet floor to the underside of the drawer bottom, inside length L = NL − 10, cabinet depth DL ≥ NL + 10 (+ X for an inset front), lengths 250 to 550, first fixing 37 from the cabinet front (+ X inset), countersunk or Euro screws (no pan-head), back hook holes Ø6 × 10 deep 7 in from the sides (the sheet measures 11 up on a notched back; with the owner's raised back, set the height off the runner on the first drawer), 34 kg, height adjust 0-3 mm. **Same day, owner: "don't make undermount a standard; in Ghana undermounts are a premium option, side mounts are the standard":** `runner` stays `'side'` by default in kitchens (`KSHOP`) and furniture (`FSHOP`); undermount is the premium choice in Settings, labelled so. Engine `KSHOP`: `umDeduct` 49, `umRecess` 11, `umBelow` 17, `UNDER` = 550…250 (no 600/270), depth check NL + 10 ≤ inner. Saved designs with 42/46 and 12/13 open on 49 and 11 (`kApplyCons`). Furniture: same rules in `furniture.js` (`FSHOP.runner` 'side' by default, 'under' = ADD; the bed test checks side mount and the undermount option); Price this job sends undermount runners unpriced. Amina: every box 3 mm narrower and 3 mm lower (e.g. C 554 → 551), back cut 11 lower; runners still 500 / 300; 479 pieces.

### 9d. Test job: laminate bed with drawers and curved corners (owner, 2026-12-21)

Client's reference picture was an AI render (a big outside radius in a thin wall, so its inside corner could never hold a real mattress). Built to a Ghana queen mattress, **72 × 75 in (1829 × 1905)**, corner radius about 30. Bed outside 1927 wide × about 2002 long; 26 play across, 25 along. Headboard not extended past the sides. Two drawers on each side. All 18 mm board, sizes in mm.

**Platforms (×2), 1870 long × 600 deep × 350 high** (owner's own list):

| Part | Size | Qty |
|---|---|---|
| Top | 600 × 1870 | 2 |
| Bottom (between the sides, 100 up) | 600 × 1834 | 2 |
| Vertical divider | 214 × 600 | 2 |
| Sides (to the floor) | 332 × 600 | 4 |
| Base long rail | 100 × 1834 | 4 |
| Base cross rail | 100 × 564 | 10 (5 each, one under the divider) |
| Bed side | 450 × 1870 | 2 |
| Bed side doubling (top 100) | 100 × 1870 | 2 |
| Headboard (two layers, banded all round) | 1927 × 1200 | 2 |

Bed side: single below 350, doubled above; the doubling's bottom edge sits on the platform top and carries the panel; the drawer openings (214 × 908 per bay) are routed through after fixing.

**Middle, 655 wide** (owner's method): backer 350 × 1870 on each platform's inner face (2; also the platforms' back), a support 232 × 1870 screwed to each backer (2), a 100 grid sitting on the supports (long rails 100 × 1870 ×2, cross rails 100 × 619 ×7 at about 300 centres), top 655 × 1870 ×1 flush at 350. 232 + 100 + 18 = 350.

**Footboard, 96 deep, curved ends, outside radius 96** (radius = footboard depth, so the bed sides stay straight and meet the curve where it ends; inside radius 60 clears the mattress corner by about 5 to 6): core plates 60 × 1855 ×2 (bottom on the floor, top = deck at 350; both foot-side corners rounded R60), studs 60 × 314 ×7 (one where each curve starts, about 290 centres), quarter-circle formers R60 ×4; inner skin 450 × ~1980 (cut 2010), outer skin 450 × ~2037 (cut 2070), both trimmed on the job at the platform end line. Kerfs on the inside of each layer, 2 mm skin: largest spacing = radius × blade ÷ depth (about 20 outer, 16 inner with a 3.2 blade 15.5 deep); cut at 10 and 8 so the face stays smooth. Melamine stretches about 1% at R96: test bend first. Fill the top of the kerfs before banding the 36 mm top edge. The footboard travels as its own unit and is screwed through the platform ends from inside the end drawer bays.


### 9e. Bunk bed, curved footboard and the furniture pack (built 2026-12-23)

Owner: "Yes please do, then let's finish up their bed as well. Same order."

**Bunk starter** (`bunk()` in `js/smart/furniture.js`, 136 pieces since the stair drawers). From a client's render with no sizes, so the sizes were ours. **Client's sizes 2026-12-23 (applied 2026-12-24):** single on top (36 x 75 in), one and a half below (42 x 75 in), room 3000 high and 3550 wide (written "300m" and "355m", read as cm). Now 2938 long, 2000 high, bed 1095 deep (was 1400), upper bed 1012 over its beams, stairs still 1800 out from the wall, so they stand 705 in front of the bed. Still ours: everything else.
- Weight goes down by bearing: beams (two layers, one panel with the guard rail, three 540 x 70 slots) stand on the end panels' inner layers at 1500; the end panels stand on the base right over its uprights; the deck grid lies on a ceiling panel on two ledgers; deck at 1686.
- Guard 162 above a 6 in mattress (130 is the least in 16 CFR 1213), slots 70, way in 380 wide. A thicker upper mattress makes the guard too low.
- Stairs 600 wide, 8 treads of 225, 187.3 a step, two boxes. Steel handrail made separately.
- **Drawers under the first three steps** (owner 2026-12-23, side-mount runners): `stairs.drawers` = how many from the bottom. The front takes the riser's place, the box runs back inside the first stair box (runners 550, 550, 400; boxes 537 wide), the tread above is doubled because it lost its riser and bearer, and a floor panel holds the box square. Flush pulls only. Steps without the depth are refused with a warning. Always side mount, whatever Settings says.
- To ask the client: which wall it stands on (is 3550 that wall?), the room the other way, window and door positions (a window locked or barred beside the top bunk), upper mattress no thicker than 6 in. Fix to the wall; not for under-6s.

**New blocks:** `stairs` {w, h = deck height, steps, going}: treads sit on stepped sides, split into boxes that fit a board; flags steps over 220. `curve` {w, h, d = outside radius, deckH, studs}: two kerfed skins on a core; cut as rectangles (`cut` differs from the drawn size, corners drawn as slices marked `arc`). `panel` takes its own openings: openN, openW, openH, openY, openX.

**Laminate bed finished:** the footboard is now in the cut list (skins 2070 and 2010 x 450, 2 plates 1855 x 60, 7 studs 314 x 60, 4 formers 60 x 60): 83 pieces, 11 boards. Bending stays in the workshop: test-bend an offcut first.

**Assembly pack for furniture** (`buildFurniturePack()`): a block's step is its `step` field, or its own name; a starter's how-to lines and order of work are in `steps`, kept in the saved design. Screw counts show only for steps made of boxes, grids and decks. A bed opened from an older save has no steps: use the starter again.

Tests: `node scripts/test-bed.mjs` (both beds) and `node scripts/test-furniture-page.mjs [folder] [pictures]` (packs, reload, Cut Sheet, phone; writes the design files and PDFs). The client's files are in `_inbox/quotes/bunk-and-bed/`.

### 9f. Both beds redrawn the owner's way (2026-12-24)

The owner spotted that the queen bed's platform tops (one 18 mm board, one middle divider, 908 span) would bend, and set out how he wants both beds built. This supersedes the drawer and platform sizes in 9d and the structure in 9e.

**Queen bed (101 pieces, 11 boards):** 3 bays a side (587), mid divs doubled (36), side-mount runners (ADD undermounts would not arrive in time; at 560 wide side mounts do not rack), base grid 70 instead of 100. **No handles (client):** an L profile runs the length of the box right under the top, let into the sides and mid divs. The bed side has ONE long hole (1834 x 244), three fronts 608 x 207 share it, their joints land on the mid divs, so no carcass shows. Finger gap 35. Boxes 560 x 550, sides 162. The doubling strip is glued to the platform top as well as screwed: that stiffens the front edge.

**Bunk (129 pieces, 17 boards, hardwood on its own list):** four 2x5 posts (planed 36 x 120, owner's measurement 2026-12-24) stand flat inside 72 thick end walls (18 + 36 + 18). The 2x5 beams sit on shoulders cut in the posts, facing the room; the back post at the stairs stops under its beam so the way in stays clear. Seven 36 x 75 cross rails lie on 36 x 45 ledgers (2x3 on a ledger instead of 2x5: no joints to cut, same finished depth). Lower bed = front platform like the queen's + a plain grid behind, 1930 x 1146; upper 1012. Bookshelf in two units, 300 deep: a closed base in line with the bed side, and shelves on top facing the end of the room, divider in the middle. 2974 long.
- Settled by the owner 2026-12-24: it stands on the 3550 wall (576 left beside the shelf); three drawer fronts, with the lower bookshelf unit's front blank; the L profile is 58 x 26.

**New in the engine:** box `divLayers` (2 = doubled dividers), `profile: 'L'` (settings `profH` 58, `profD` 26, `finger` 35), `hole: 'one'` (one long opening in the panel over it; warns if a joint misses a divider). Block kind `timber` {w, h, d, n, span, notchY, notchH, notchD}: in the 3D and the clash check, never in the cut list. `build()` returns `loose` (timber and profiles), shown under the cut list, in the assembly pack and sent unpriced to Job Pricing. Panel `openGap`. A mattress on a box whose bays are over 700 warns that the top will bend. Fixed: `cutOut` lost the first strip of a part that starts at 0.

**Cut-out parts show as one piece (2026-12-29).** The owner asked for the bunk's top railing and side to be one panel with spaces cut in it. The front guard already was (one 2074 x 470 panel, three slots), but the 3D drew it in slices and called the strip over the slots "hardware, not on the cut list". Slices of one part now carry the same `whole` (cutOut, stair sides, curved skins); `joined()` and `shell()` in `js/cutlist-3d.js` make them one solid with no seam lines, and `about()` words what a tap says. Sizes and cut lists unchanged. The page test checks that every 3D piece is a cut-list piece, timber, a profile or contents.

**Bunk anchors and hidden screws (2026-12-29).** Owner: "Do all parts have anchor points... some parts look like they will have visible screws no matter what". Every part was checked for what it touches. Added: hardwood cleats 36 x 45 (2 under the end caps, 2 inside the lower bookshelf front, 1 behind the closing strip) and 2 board fixing rails 479 x 80 under the bookshelf top, screwed through the lining into the posts (it had only touched the end wall with its edges). 131 pieces, panel sizes unchanged. New order: outer linings screwed from inside through the posts; face strips pocket-screwed to the lower linings before the posts cover them (now in End walls); ceiling held from above through the ledgers; back guard screwed from under the deck before it is lifted on; stair treads from underneath and stair backs last. Still showing on purpose: capped screws in the sill and the fixing rails. `test-bed.mjs` checks the cleats lie flat on both parts. Only the bunk was checked this way, not the queen bed; the generator has no general check for screws.

**No pocket holes (owner 2026-12-29: "any logic that requires pocket holes will fail as we dont own the jig").** Replaces every pocket-screwed joint in the note above. Face strips: glued and clamped on the bench. Bookshelf: 8 board shelf cleats 270 x 45 (front side and divider), front bay shelves screwed through the divider where the back bay shelves cover them, back bay through the side against the wall. Stairs: hardwood cleats 36 x 45 inside both sides (under treads 4 to 8, on the floor behind the lowest drawer, uprights for both backs and the tall riser); risers screwed from behind into the back edge of the tread below. Lower bookshelf unit: one long cleat inside its open side. Stairs and lower unit are screwed to the posts (the end wall is hollow between them): within 120 of the room wall, and 875 to 990 out. 139 pieces, 24 hardwood cleats. `test-bed.mjs` fails if a pocket screw comes back into the bunk.

**Edge banding check (2026-12-29).** Owner: "Check all edge banding to make sure it's in the right place". `scripts/test-banding.mjs` looks at the four edges of every part from the room, drawers shut and open. Found and fixed: the lower bookshelf top had its short front banded (hidden) and its long open side raw; the bookshelf top's end and any free-standing box's top ends were raw; the end of the top strip at the way in was raw; bed sides came with a banded top edge that then gets doubled, and the queen headboard came banded before its corners are rounded (both now bare there, banded after). Hand banding is written in the notes and steps: way-in cut-out, guard slots, stair sides (upright edges only), doubled edges, headboard. Not banded on purpose: drawer bases, parts under the mattress. The long drawer hole in the bed sides gets its top edge banded by hand (owner 2026-12-29); its ends and bottom stay bare so the fronts keep their 2 mm gap. Same day: side-mount drawer boxes under an L profile leave 15 mm below it (`profClear`; it was 3), so both beds' platform boxes are 150 high, not 162. What's new #121.

**Mattress play (2026-12-29).** Owner: "for most mattresses there should be 25mm play both ways. 25mm extra on width, 25mm on length" (in total, not per side). Default `clear` is 25. The bunk's upper bed had 44 across: its whole front moved back 18 (`ZU` 788 to 806), giving 26 across and 25 along; 19 would have left half millimetres in the bookshelf bays (now 470, `SB`). Upper bed 994 deep, end linings, deck and ceiling panel 976. Lower bunk (25 / 25) and queen bed (26 / 25) already fitted the rule. Still 139 pieces.

**Shapes of its own (2026-12-30).** For the owner's own version of the bunk (152 pieces; his sizes, files in `_inbox/quotes/bunk-and-bed/`, not published) a panel can carry `top: [[x, height], …]` (a sloped or stepped top edge) and `cuts: [[x, y, w, h], …]` (openings of different sizes), the stairs block `cuts` (openings in its right side, measured from the front), and `band: [edges of length w, edges of the other length]` on panels and decks. The shop still cuts the whole rectangle; the block's note says what to saw. They travel in the design file only: there are no boxes for them in the editor yet, so no What's new entry. Tests in `scripts/test-bed.mjs`.

**Kerfed skins cut longer (2026-12-30, owner: "just in case").** A curved end's outer and inner skins are cut about 100 over their finished length (50 spare at each end), was 30: 2140 and 2080 on the queen bed.

**Every edge judged again (2026-12-31).** Owner: "make sure all banding is in the right place... unbanded by design actually unnecessary... onsite banding can only be done on site". Rule: the shop bands every straight factory edge that shows; by hand only edges that do not exist until we saw, rout, bend or round something.
- Moved from hand to shop: the front upright of each stair side (engine), the floor edge of the footboard's outer skin (engine, bent after banding), and on the owner's bunk the front and floor edges of both rail panels, the floor edge of the front bed side and the end wall strips (cut as one 1107 x 130 piece banded on both long edges, then ripped to 54 and 72).
- Stay by hand: stair steps, sloped rail top, way-in corner, drawer hole and slots, headboard top and sides (rounded after gluing), top edge of the doubled bed sides (queen) and the bent skins' top, one 36 mm end of a top strip.
- Bare on purpose, checked as covered: platform frames, back base (behind the front base and under the mattress), loft stands (strips and mattress), footbox insides, backs, risers, drawer bases, upper deck, caps and sill.
- **Doubled parts:** Send to the Cut Sheet sent two banded singles per glued pair, so the shop would have banded each 18 board. `gluedPairs` in `smart-generator.html` now sends one doubled part (3 ticks); piece and board counts are the same.

His choices on that bunk, worth reusing: hardwood posts and beams carry the upper bed, single 18 mm stands never do; two doubled bed sides, the front one running over the footbox; top sides 700 high ending level with the bookshelf, with upright slots 70 wide × 250 high and 70 between them (flat slots are a ladder for a child); stairs against a wall, screwed straight through both sides because the wall and the rail panels hide the screws.

## 10. Wardrobes and walk-ins (built 2026-12-23)

Owner: "remove wardrobe cutlist altogether and focus on smart generator... ability to build more than a single standing wardrobe. Like with kitchens, ability to select orientation at the start. Built in, standalone, L, U, L with Island (Showcase Island) as well as ability to add dresser integrations."

**Engine `js/smart/walkin.js`.** A design is `{ setup, runs[{ wall, at, d, endL, endR, blocks }], island, bandOver }`. Blocks: `ward` (1+ carcasses, sections with fronts and spaces), `corner` (blind corner: the hidden part sits behind the next run, closed with a blind panel, door on the open part, minimum opening 500), `dresser` (chest of drawers or dressing table, counter, mirror backing, cabinet above bridging the wardrobes), `filler`, `gap`. Each block is built by `SmartEngine.build` where it can be, then placed and turned onto its wall; clashes are checked over the whole room. The island has drawers in front, a glass or board top, and shelves, drawers or nothing at the back. Walkways under 900 are warnings, never moved automatically. Runs are planned again from Setup until they are edited by hand.

**Page.** State `WS` in `nwd-smart-wardrobe`; tabs Setup, Design, 3D view, Cut list, Settings. Designs saved before this date (`{w,h,d,units,secs}`) open as one standalone wardrobe with the same parts (`wFromOld`). Saves carry their construction settings (`cons`).

**The old cutlist.** `/cutlist` and `/cutlist.html` redirect to `/smart-generator?m=wardrobe`; the query keeps an old `#cutlist=<id>` working. `SmartWalkin.fromCutlist` converts a saved `{S, ebState}` including hand-set edge banding and grain (`bandOver`). Old lists show in the Files panel as "From the old Cutlist": open, download and delete work; rename, copy and move ask for a Save to My files first. The homeowners' planner hands over to this page (`nwd-planner-handoff`).

**Price.** `price.js` counts screws for the new rails, blind panels, counters, mirror backing and fillers. Glass tops and mirrors are listed to buy with no price.

**Tests.** `scripts/test-walkin.mjs` (941 checks: every layout, front, corner, dresser and island option, no clashes), `scripts/test-walkin-page.mjs` (the page in a browser, about 20 s), `scripts/test-smart-engine.mjs` (still matches the archived cutlist part for part).

**Drawers hidden or showing (2026-12-29).** Owner: "we need an option to inset or expose drawers... when the drawers are flush with the rest of the space, the separate box is not needed". Each drawers space has `front`:

- `behind`: the separate chest, unchanged. Standard under a door, and the only choice behind sliding doors.
- `over`: no chest; boxes on the section's own sides, fronts the width and line of the doors. The lowest front always stops above the toe kick (owner 2026-12-29; it first followed the door to the floor), whatever the door tick says; that tick is hidden when the drawers are at the bottom.
- `in`: the same with fronts between the sides, face flush, 3 mm clear all round (the chest front gap setting).
- Both showing kinds: a full-depth "Shelf, fixed" at every edge of the drawers that meets another space (18 mm taken from the top space), doors only over the other spaces, sharing the shelf edge with `over` fronts and covering it next to `in` fronts. Box = opening less the runner gap, 6 clear under and over, runner = longest stocked length with 10 to spare.
- No `front` (designs from before): chest under a door, overlay fronts with no shelf when open, exactly as before. New drawers get one from `SmartWalkin.fronted`.
- Also fixed: drawers as the top or only space came out with no height; showing drawers in a two-board wardrobe went to the carcass board, now the door board.
- Test: `node scripts/test-drawers.mjs` (a second); page part: `ONLY=drawers node scripts/test-walkin-page.mjs`.

## 11. Kitchen wall cabinets with their own layout (built 2026-12-23)

**Changed 2026-12-28** (owner: "clicking carry on above window didnt fill the space above the window"): 720 high cabinets on a 1500 bottom stop at 2220, so nothing fitted over an ordinary 2100 window. Choosing Carry on above now raises the height of all the wall cabinets enough for a 300 mm cabinet there (first guess, owner to confirm; never under 200; at most 50 under a measured ceiling, `setup.ceil`), says so under the window, and Stop each side puts the old height back (`setup.whAuto`). Hand-changed runs are still never moved: the window says to press Rebuild. Same day, a worse fault fixed: the Setup boxes were not redrawn when another kitchen replaced the one on screen (measured room, My files, uploaded file, new kitchen), so the first change read the old window and pipe sizes into the new design. `drawSetup.of` now tells one setup from another.

Owner: "Some runs are separated by windows, some by extractors, some runs don't follow the same placement as the base. Base can be U while uppers are in L."

- **Setup card 4** (wall cabinets, windows and extractor). `KS.setup.up[wall] = { m: all | part | none, from, to }`, `KS.setup.windows = [{ wall, at, w, sill, top }]` (at = near edge from the corner, sill and top off the floor), `KS.setup.hood = { type: chimney | built | none, fuel, clr, h }`.
- **`genRuns` → `ownUppers()`** makes them; when nothing special is asked for (`plainUppers`) the older code still runs, so those kitchens come out exactly as before. Free stretches per wall, less windows that reach into the cabinets (50 mm each side, `WINGAP`) and the hob opening. End panels on every open end (none where a cabinet finishes against a wall). On the back wall the joints line up with the base units where they can.
- **Corners:** a blind corner on the back wall only where both runs reach the corner and there is room; if there is no room the side run goes into the corner and the back run starts clear of it with an 80 filler; if one wall has none, the other runs straight into the corner.
- **Extractor:** chimney = an opening as wide as the hob unit; built-in = one cabinet over the hob raised by clear space + hood height (`u.rise`, same top line as the rest); none = cabinets carry on, with a warning if they are too low over the hob. Clear space 750 gas / 650 electric. No room above the hood (under 200 mm of cabinet) leaves the space open and says so.
- **Engine:** the only change is `u.rise` on wall units: the run is split into stretches of one height, each built as its own run under the same name.
- **Runs:** "Turn into a gap" keeps the cabinet in `u.was` for "Bring the cabinet back"; `r.hide` switches a wall run off (skipped in `kSpec`, so no parts, hardware or 3D; its cabinets are kept).
- **Plan:** windows drawn in the walls, the hood over the hob. `upIssues()` warns when hand-changed cabinets cover a window or the hood space, sit too low over the hob, a window starts below the worktop, or a corner cabinet has nothing to meet.
- **Older kitchens** (and Amina's) get `hood.old`: no change and no hood warnings until an extractor is chosen. Still 479 and 38 pieces.
- **Above a window (2026-12-23, owner: "they will either break the wall run or continue above the window with smaller cabinets"):** each window has `over` (0 = stop each side, the default and what older kitchens keep; 1 = carry on above). Over it: equal cabinets named "Over window n", raised to the window top + 50 (`u.rise`), same top line, one shelf only from 500 high; a full-height end panel on each neighbour; a strip beside the window too narrow for a cabinet joins the raised stretch. Needs 200 mm of cabinet, otherwise the space is left open and Setup and the notes give the wall cabinet height needed (standard 720 cabinets from 1500 stop at 2220, so a 2100 window needs 850). Corners: a raised blind corner with an end panel on the full-height side run, or a raised filler on the side run. A chimney hood under it still gets its space; a built-in hood takes the higher of the two. `rise` now also works on blind units, fillers and end panels. No engine change.
- Test: `node scripts/test-uppers-page.mjs [picture folder]` (about 25 s).

## 12. Millimetres or centimetres (built 2026-12-23)

Owner: "In any tool, we should be able to switch from mm to cm like you've done in wardrobes and walk-ins", and the showcase island boxes stayed in mm when cm was chosen.

- `js/smart/size-units.js` (`SizeUnits`) replaces the wardrobe-only "Enter these sizes in" choice. It wraps `.value` on each size box: the screen shows cm, every script still gets mm. Boxes drawn later are picked up by themselves. A design saved with the old wardrobe choice of cm switches the device to cm once.
- Which boxes are sizes: `isSizeBox` in `smart-generator.html` (counts are listed in `NOSIZE`). Shelf-height lists and tall-unit insides convert only the sizes, never the counts ("drawer 300 x2, cubby 300 2x3" becomes "drawer 30 x2, cubby 30 2x3"). A mattress set to inches stays in inches.
- Plans, fit lines, drawer fronts and errors beside the boxes follow the unit (`SU.n`, `SU.t`). Clearances under 50 mm stay in mm in sentences.
- Always mm: the Settings tab, the checks box (it says so in cm), cut list, prints, packs, 3D part sizes.
- Wardrobe planner and price estimator: same switch; their WhatsApp message uses the chosen unit. Cut Sheet: its own switch reads and sets the same choice. Job Pricing and Invoices take no sizes.
- Test: `npm run build && node scripts/test-units-page.mjs [picture folder]` (about 25 s): the same design typed in mm and in cm gives the same stored design and cut list.

## 13. The design bar: New, Open, Save (built 2026-12-30)
Owner: "Smart generator seems to lack the ability to start a new project, it just continues from the last entries input. There should be options at the top that tap into file management and creation."

- **Where:** first thing under the tool bar, above the under-construction notice, so it is on the first screen of a phone. The console keeps one Save to My files button; the old My files buttons there are gone.
- **New design** (`newDialog`, `newDesign`): kind, optional name, client and project (members), a starter for furniture, and Keep mine / Back to standard when the construction settings are not standard. Start a new kitchen / wardrobe and the furniture starter button go the same way. "New design" on a project page opens this box with the project filled in; before, the old design stayed on screen.
- **What is open** is kept per kind in `nwd-smart-docs` (file, name, project, fingerprint of the last save). Before this one variable served all four kinds and was lost on refresh, so a refresh forgot the open file, and saving a kitchen after opening a wardrobe offered to save over the wardrobe file.
- **Save** goes straight over the open file. If the account's copy was changed elsewhere since it was opened, it asks first; if the file was deleted, it is saved as a new one.
- **Nothing unsaved is thrown away:** `stash(kind)` keeps the design being replaced (one per kind, `nwd-smart-prev-<kind>`, on this device). Undo on the message, or More, Bring back the previous one.
- The state is drawn after the build, because the build fills in what a design leaves out (drawn before it, a saved wardrobe looked changed after a refresh).
- Test: `node scripts/test-files-bar.mjs` (pretend account, no server needed).
