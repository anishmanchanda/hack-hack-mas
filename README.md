# Cut Strip

Chemists often cut a tablet strip and sell part of it. If the expiry date is printed once, one side of the cut loses it.
Cut Strip lets you cut a strip on screen, tries every piece that could be sold, and finds the fewest printed stamps that keep
name, strength, batch and expiry on all of them.

## Run it

Needs macOS or Linux and Node.js 22.12 or newer. The first run needs internet access; after that it works offline.

```sh
./run.sh              # http://localhost:8000
PORT=9000 ./run.sh    # another port
./test.sh             # also needs Python 3.10 to 3.14
```

Packages and caches stay in this folder (`node_modules`, `.venv`, `.cache`). `dist/` is a plain static site: any static host can serve it.
There is no backend, account, API key or AI model in the app.

## Two-minute demo

1. Click the scissors after column 2. One piece loses its batch and expiry.
2. Press **Try every piece**: 148 of the 265 possible pieces lose at least one detail. Replay the worst one.
3. Press **Fewest stamps**: five stamps are enough. **Show proof** colours five separate pairs. Each could be sold alone, so four stamps can never work.
4. Cut anywhere, keeping two or more tablets per piece. Every piece keeps its label.
5. Lower the smallest piece to one tablet. The page says every pocket needs a stamp.
6. **Export layout**, print at 100%, check the 50 mm line with a ruler, and repeat the cut with scissors.

Other things to try: straight cuts only, dragging fields in **Edit strip**, tracing over a photo (it stays in the browser), a 12 mm wide
pocket where the text no longer fits, and **Rescue label** for a strip already on the shelf.

Ready-made PDFs for the paper test: `public/sample-original.pdf` and `public/sample-optimized.pdf`.

## Method

- The strip is a grid of up to 16 pockets. A piece is any edge-connected group of pockets with at least the chosen number of tablets.
  With straight cuts only, pieces are rectangles.
- A field survives if at least one complete copy lies on the piece. Text crossing a cut is lost.
- The solver (`src/solver.ts`, in a Web Worker) checks every subset of pockets, so the minimum is exact. It is a minimum hitting set.
- If that many non-overlapping pieces exist, they prove the minimum and are shown. Otherwise the page says the minimum comes from exhaustive search.
- The fit check uses Courier Bold metrics, the chosen letter height and a 1 mm margin. Printed area is the text block's rectangle.

## Checks

`./test.sh` type-checks, builds, and runs the Vitest and Pytest suites. Pytest finds the pieces with different code, solves each case with
OR-Tools CP-SAT, and uses brute force on grids of 10 pockets or fewer. The saved result, `public/comparison.csv`, has 122 cases. All agree;
66 of them were also checked by brute force. The page counts the agreement from that file under **How it works**.

`BROWSER=1 ./test.sh` adds a walk-through in installed Google Chrome. That script has not been run yet: the build sandbox could not start Chrome.
The same path was walked by a one-off script in Qt WebEngine (Chromium) at 1280 and 390 px wide, without page errors.

To regenerate the sample PDFs: `node --import tsx checks/sample.ts`.

## Limits

- It checks whether printed information survives cutting. It does not check medicine quality, legal compliance or whether a strip should be cut.
- Shares count possible shapes. They are not probabilities of real sales.
- The medicine "MELORA" and all strip data are made up. Pocket size and letter height defaults are illustrative, not taken from a regulation.
- Printed area is not a cost estimate.
- No pharmacist, manufacturer or patient has tested or endorsed it.

## Disclosure

AI agents wrote most of the code, tests and text under the entrant's direction. No earlier project code was reused (`REUSED.md`).

Main libraries: React, pdf-lib, Vite, Vitest, jsdom, Testing Library, tsx (MIT); Lucide (ISC); TypeScript, Playwright, OR-Tools (Apache-2.0); Pytest (MIT);
DM Sans and IBM Plex Mono fonts (OFL-1.1).
