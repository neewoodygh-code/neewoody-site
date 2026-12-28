# Better measurement input: research and plan (2026-12-28)

**Step 1 built 2026-12-28** (`js/measure-walk.js`; notes in `docs/concierge-build-log.md`). **Lasers parked by the owner the same day:** "Lasers we can integrate later, if ever. Most callouts still require precise measurements with tape." Steps 2 and 3 not built.

Owner: "research how we can do the measurement input in a more sophisticated way." Applies to `concierge/measure.html`.

## Where it is slow today
One long form per wall: with a door and a pillar the page is about 4,600 px tall on a phone. The drawing is off the screen while you type, the phone keyboard covers half of what is left, and each opening is asked as "distance to its nearest edge" plus "width", so the tape is moved for each width.

## What the research found
| Way | How close | Phones | Verdict |
|---|---|---|---|
| Tape, running sizes from one corner | tape accuracy; mistakes do not add up as they do from thing to thing | all | **Yes, first** |
| Laser measure that types like a keyboard (Leica X4, X6, D5, D810, S910 per Leica) | about 1 mm | Android (Leica: pair unencrypted); iPhone (Leica: encrypted) | **Yes** |
| Laser over Web Bluetooth (Bosch GLM 50 C family) | about 1 mm | Chrome and Samsung Internet on Android; not iPhone, not Firefox | **Yes, once we have one to test with** |
| Sizes drawn on a wall photo | notes only, typed by hand | all | **Yes** |
| Phone scan (LiDAR, AR) | a few cm; under 10 cm in one test, kitchens worst because units hide the walls | iPhone Pro; ARCore phones | No, not for cutting |
| Measuring from a photo with an A4 sheet | 5 to 25 mm in the write-ups found | all | No, not for cutting |
| Speaking the sizes | - | needs signal: Chrome on Android has no offline speech (May 2026) | No for now |

No proper millimetre study of phone scanning in kitchens was found; the scan figures come from developers' own tests.

## Recommended build
1. **Measure along the wall.** One screen, no scrolling: the wall drawing on top, one question in the middle, our own big number pad at the bottom. Hook the tape in the left corner and leave it: tap what you meet (door, window, pipe, socket, pillar), type where it starts, then where it ends, then its heights. The far corner is the wall length. Widths and gaps are worked out; anything past the end of the wall or overlapping is said at once. Today's form stays as "All details" for changes. Same saved data (`at`, `w`), so nothing already measured changes.
2. **Before you leave, by job.** Pick kitchen, wardrobe or laundry first; it asks only what that job needs and lists what is missing (kitchen: pipes, gas or cooker switch, sockets, window sill height; wardrobe: width and height in three places, diagonal, skirting and cornice).
3. **Tap the drawing** to change a size, and **sizes on photos**: two taps for a line, type the size; saved with the photo, the photo itself unchanged.
4. **Laser.** (a) Lasers that type: a figure in metres such as 3.456 is understood as 3456 mm, and Enter goes to the next question. (b) A Connect laser button for Bosch over Web Bluetooth. The laser answers whatever question is on the screen, which is why step 1 comes first.

## Laser facts to check before buying or building
- Bosch GLM 50-27 seen on Jiji Ghana at GH₵2,899 (one listing). The **C** in the name (GLM 50-27 C / CG) is the Bluetooth one; check the box.
- Leica: the newest D2 sends by NFC, not Bluetooth, according to a shop listing. Keyboard mode is not confirmed for D1, D2 or X3.
- Cheap Mileseey S50: goes through the Smart Life app, not readable by a page so far. Avoid.
- Bosch over Bluetooth: characteristic `02a6c0d1-0451-4000-b000-fb3210111989`, write `c0 55 02 01 00 1a`, replies start `c0 55 10 06` with a little-endian float in bytes 7 to 10, apparently metres. From one hobby project (ketan/bosch-glm50c-rangefinder, BSD-3) on a Mac; the service id is not given and nobody was found doing it from a web page. **Needs a real meter to prove.**
- Leica Bluetooth: service `3ab10100-f831-4395-b29d-570977d5bf94`, distance `3ab10101-…` (float, metres). Community work, not from Leica.

Sources: links are in the session answer of 2026-12-28 and in the names above (Leica X4 FAQ and X6 manual, caniuse web-bluetooth, MDN, blink-dev P8P-x7AnC6I, nomtek.com RoomPlan test, Northumbria A4 paper, Jiji Ghana).
