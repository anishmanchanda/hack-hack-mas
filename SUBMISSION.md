# Submission answers: Cut Strip

Entrant: Anish Manchanda (solo). Team name: Cut Strip. Event: hackmas 2026.

## Live static web app

https://anishmanchanda.github.io/hack-hack-mas/

No account, backend or API key. Layouts and traced photos stay in the browser.

## Public source repository, with tests and setup steps

https://github.com/anishmanchanda/hack-hack-mas

Setup (macOS or Linux, Node.js 22.12 or newer): `./run.sh`, then open http://localhost:8000. Tests: `./test.sh` (also needs Python 3.10 to 3.14).

Timing: the code was written on 25 December 2026, before the event dates of 30–31 December. Commit dates should be read with that in mind.

## Demo video

https://anishmanchanda.github.io/hack-hack-mas/demo.mp4

## Saved comparison between the browser solver and the independent Python solver

- `public/comparison.csv`: 122 stamp cases, all agree; 66 also checked by brute force.
- `public/split-comparison.csv`: 288 split-label cases, all agree.
- Reproduce with `./test.sh`. The Python side finds the pieces with its own code and solves with OR-Tools CP-SAT.

## Printable sample strip for the scissors test

- `public/sample-original.pdf`: label printed once.
- `public/sample-optimized.pdf`: fewest stamps.

Print on A4 landscape at 100% scale, check the 50 mm line with a ruler, then cut. The medicine and strip are made up. This is paper, not foil.

## Short write-up

**Problem.** When part of a tablet strip is cut off and the expiry date is printed once, one side of the cut does not have it. How often
strips are cut and sold this way has not been checked.

**Who it is for.** People who design foil artwork for tablet strips. This has not been confirmed with any of them.

**Method.** The strip is a grid of up to 16 pockets. A piece is any edge-connected group with at least the chosen number of tablets. The app
tests every subset of pockets to find the fewest complete stamps that reach every piece. Split labels place each detail separately and use
HiGHS to minimise printed characters. A separate Python solver checks the answers.

**Results (made-up 2 × 5 sample, pieces of two or more tablets).** Printed once, 148 of 265 possible pieces lose batch and expiry. Five
stamps keep all four details on all 265. On 22 × 12 mm pockets a whole stamp does not fit and a split label works, with letters up to 2.0 mm.
A repeating print needs no lining up and loses a detail on 2 to 3 of 265 pieces on the larger pockets, so it may be the better choice there.

**Limits.** Stamps and split labels must be lined up with the pockets; nothing has been tried on a foil press. Counts are possible shapes,
not probabilities of sales. Not a check of medicine quality or legal compliance. Not tested in Safari, Firefox or on a real phone.

**Sources.** No outside source is cited for real strip dimensions or labelling rules; pocket sizes and letter heights are illustrative.

**AI use.** Built with Claude agents and OpenAI Codex directed by the entrant. Software agents wrote most of the code, tests and draft text.

## Disclosures

- **AI use:** software agents wrote most of the code, tests and draft text under the entrant's direction. We found no stated AI rule on the
  event page. We declare this anyway and ask the organisers: is this allowed?
- **Earlier code:** none reused. Research and the written spec were prepared before the event. The code was also written before the event
  dates (25 December 2026). We ask the organisers: is that allowed?
- **Libraries and licences:** React, React DOM, HiGHS, pdf-lib (the PDF library), Vite, Vitest, jsdom, Testing Library, tsx, type definitions, Pytest (MIT);
  Lucide (ISC); TypeScript, OR-Tools (Apache-2.0); PySide6 (LGPL-3.0, browser test only); DM Sans and IBM Plex Mono fonts (OFL-1.1).
- **Sample data:** the medicine "MELORA" and the strip are made up. No real dimensions or labelling facts are claimed.
- **Testing by others:** no pharmacist, manufacturer or patient has tested or endorsed it.
