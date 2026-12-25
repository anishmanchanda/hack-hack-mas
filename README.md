# Cut Strip

When a tablet strip is cut and the expiry date is printed once, one side of the cut loses it.
Cut Strip lets you cut a strip on screen, tries every piece that could be sold, and finds the fewest printed stamps that keep
name, strength, batch and expiry on all of them. When a whole stamp does not fit, it splits the label across pockets.

It is meant for people who design foil artwork for tablet strips. How often strips are cut this way, and whether those people want this,
has not been checked: `EVIDENCE.md` says what is known and has a field sheet for finding out.

![Split label on a slim strip sold in pieces of five or more. The expiry date runs across pockets.](docs/walkthrough/desktop-6-across-pockets.png)

## Run it

Needs macOS or Linux and Node.js 22.12 or newer. The first run needs internet access; after that it works offline.

```sh
./run.sh              # http://localhost:8000
PORT=9000 ./run.sh    # another port
./test.sh             # also needs Python 3.10 to 3.14
BROWSER=1 ./test.sh   # adds the browser walk-through, after a large download
```

Packages and caches stay in this folder (`node_modules`, `.venv`, `.cache`). `dist/` is a plain static site: any static host can serve it.
There is no backend, account, API key or AI model in the app.

## Two-minute demo

1. Click the scissors after column 2. One piece loses its batch and expiry.
2. Press **Try every piece**: 148 of the 265 possible pieces lose at least one detail. Replay the worst one.
3. Press **Fewest stamps**: five stamps are enough. **Show proof** colours five separate pairs. Each could be sold alone, so four stamps can never work.
4. Cut anywhere, keeping two or more tablets per piece. Every piece keeps its label.
5. Under **Print comparison**, show **Repeating print** and press **Worst shift**: 3 of 265 pieces lose a detail, with about five times the print.
6. Pick the **2 × 5 slim strip**. A whole stamp no longer fits. Press **Split the label**: it works, with letters up to 2.0 mm.
7. Raise the smallest piece to five tablets and show 2.6 mm letters. The expiry date now runs across pockets, and all 198 pieces keep it.
8. **Export layout**, print at 100%, check the 50 mm line with a ruler, and repeat the cut with scissors.

Other things to try: one-tablet sales (every pocket needs a stamp), sliding the print until a stamp fails, keeping a pocket clear for a logo, straight cuts only, dragging fields in **Edit strip**, tracing over a photo (it stays in the browser), a 12 mm wide
pocket where the text no longer fits, and **Rescue label** for a strip already on the shelf.

Ready-made PDFs for the paper test: `public/sample-original.pdf` and `public/sample-optimized.pdf`.

## Method

- The strip is a grid of up to 16 pockets. A piece is any edge-connected group of pockets with at least the chosen number of tablets.
  With straight cuts only, pieces are rectangles.
- A field survives if at least one complete copy lies on the piece. Text crossing a cut is lost.
- The solver (`src/solver.ts`, in a Web Worker) checks every subset of pockets, so the minimum is exact. It is a minimum hitting set.
- If that many non-overlapping pieces exist, they prove the minimum and are shown. Otherwise the page says the minimum comes from exhaustive search.
- The fit check uses Courier Bold metrics, the chosen letter height and a 1 mm margin. Printed area is one rectangle per text line.
- Split labels (`src/split.ts`) place each detail separately, one line per copy, in one pocket or across neighbours. HiGHS (WebAssembly)
  minimises printed characters, subject to the lines that fit in a pocket and pockets kept clear. The largest letter height is searched from
  1.0 to 3.0 mm. Each solve stops after 5 seconds, and the page says so if that leaves a question open.
- Repeating print (`src/repeat.ts`) is a plain rectangular repeat of the whole text block. The result changes only when a text edge passes a
  pocket edge, so one test between each two such shifts covers every shift.

## Compared with other ways of printing

Sample label, 1.4 mm letters, pieces of two or more tablets, 2 mm gap in the repeat. The page computes these numbers.

| Layout | 22 × 22 mm pockets | 22 × 12 mm pockets | Must line up with pockets |
|---|---|---|---|
| Printed once | 148 of 265 lose a detail, 107 mm² | 148 of 265, 107 mm² | no |
| Repeating print | 2 to 3 of 265, 2,657 mm² | 2 to 95 of 265, 1,449 mm² | no |
| Fewest stamps | 0 of 265, 533 mm² | does not fit | yes |
| Every pocket | 0 of 265, 1,066 mm² | does not fit | yes |
| Split label | 0 of 265, 533 mm² | 0 of 265, 533 mm² | yes |

Repeating print is nearly as safe on large pockets and needs no lining up, so it may be the better choice there. For pieces of three or
more tablets on that strip it loses nothing.

**Can five stamps be made?** The layout is the same on every strip, so it repeats every 110 mm. The print may slip ±4.2 mm across and ±5.7 mm
down before a stamp crosses a cut line. Splitting gives less room: ±1.3 mm and ±2.2 mm for the 2.0 mm letters on the slim strip. This is
geometry only. Nothing has been printed on a foil press, and no printer has confirmed these limits.

## Checks

`./test.sh` type-checks, builds, and runs the Vitest and Pytest suites. Pytest finds the pieces with different code, solves each case with
OR-Tools CP-SAT, and uses brute force on grids of 10 pockets or fewer. The saved result, `public/comparison.csv`, has 122 cases. All agree;
66 of them were also checked by brute force. A second CP-SAT model solves 288 split-label cases (`public/split-comparison.csv`), and all agree.
Random shifts of the repeating print, placed by separate Python code, stay within the range the app reports. The page counts the agreement
from those files under **How it works**.

`BROWSER=1 ./test.sh` also clicks through the demo in Chromium (Qt WebEngine) at 1280 and 390 px wide. The script is `checks/walkthrough.py`.
The log and screenshots of its last run are in `docs/walkthrough`. It checks that the page makes a complete PDF, not that a file is saved.
The app has not been tested in Safari or Firefox, or on a real phone.

To regenerate the sample PDFs: `node --import tsx checks/sample.ts`.

## Limits

- It checks whether printed information survives cutting. It does not check medicine quality, legal compliance or whether a strip should be cut.
- Shares count possible shapes. They are not probabilities of real sales.
- The medicine "MELORA" and all strip data are made up. Pocket size and letter height defaults are illustrative, not taken from a regulation.
- Printed area is not a cost estimate.
- No pharmacist, manufacturer or patient has tested or endorsed it.

## Disclosure

AI agents wrote most of the code, tests and text under the entrant's direction. No earlier project code was reused (`REUSED.md`).

Main libraries: React, HiGHS, pdf-lib, Vite, Vitest, jsdom, Testing Library, tsx (MIT); Lucide (ISC); TypeScript, OR-Tools (Apache-2.0); Pytest (MIT); PySide6 (LGPL-3.0, browser test only);
DM Sans and IBM Plex Mono fonts (OFL-1.1).
