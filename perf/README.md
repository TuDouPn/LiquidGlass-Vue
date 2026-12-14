# perf

Rendering and performance checks for the Vue site. Nothing here is imported by the site or the
library build. It needs Chrome (`CHROME=` to point elsewhere) or Edge, and Node 22 or later.
There are no extra packages: Chrome is driven over the DevTools protocol.

The pages and the finger motion on each one live in `kit/pages.mjs`. Each component motion stays
inside the main preview. The browser is a phone profile
(393 × 780, touch, the processor slowed six times). Slowing the processor does not slow the GPU,
so the numbers are counts and comparisons, not a phone's milliseconds.

```bash
npm run build
node perf/lib/serve.mjs dist 5221
npm run perf:measure -- --url http://127.0.0.1:5221 --runs 1 --dpr 2 --out perf/out/measure
npm run perf:budget -- --from perf/out/measure/base --write
npm run perf:budget -- --url http://127.0.0.1:5221 --dpr 2 --runs 3
npm run perf:frames -- --url http://127.0.0.1:5221 --dir perf/out/frames --pages button,card --dpr 2
npm run perf:pixels -- perf/out/frames-a perf/out/frames-b
npm run perf:ab -- --a http://127.0.0.1:5221 --b http://127.0.0.1:5222 --pages button,card --dpr 2 --rounds 4
```

`npm run perf` builds the site, measures every page once, records the budget from that run, records
four pages twice for a pixel comparison, and writes the summary the site shows at `/perf`.

The Search scenario focuses the input, types `cal` one key at a time, and verifies that the
list is open and contains Calendar. Samples without that check cannot set the Search budget.
The Tests page shows the measurement setup, screen update intervals, and recording
differences for this project.

To measure the home slider followed by an immediate swipe down the component catalog, run this
scenario separately. It uses the real view transition and a touch gesture, so use the real-time
measurement tools. A sample must reach the catalog and scroll at least 300 CSS px.

```bash
npm run perf:measure -- --pages home-to-catalog --runs 5 --dpr 2 --out perf/out/catalog-entry
npm run perf:measure -- --pages home-to-catalog --runs 1 --dpr 2 --trace --out perf/out/catalog-entry --label trace
npm run perf:report -- perf/out/catalog-entry/trace/home-to-catalog@2x-00.trace.json.gz
npm run perf:ab -- --a http://127.0.0.1:5221 --b http://127.0.0.1:5222 --pages home-to-catalog --rounds 3 --dpr 2 --out perf/out/catalog-entry-ab
```

The result separates release to view-transition readiness from the first 1.5 seconds after the
scroll gesture starts. Readiness means the browser can start revealing the catalog. Use the trace's
`catalog-transition` and `catalog-first-scroll` windows to find where the time goes. Use runs without
`--trace` for timing comparisons because tracing adds overhead.

This does not replace functional checks such as menu keyboard behavior.

Run `node perf/kit/check-glass.mjs` for the production fixture (Chrome, same phone, CPU ×6, DPR 2).
It checks wrapped inline decorations, button drag and release, and opening, scrolling and
selecting the final entry of 8-, 40- and 80-row lists. It builds in a temporary directory.

The fixture also checks first-pull texture reuse and invalidation, large JPEG backgrounds,
light and dark waves, and rejected work. See the [v0.5.1 and v0.5.2 results](results/v0.5.2.md)
and [per-round measurements](results/v0.5.2.csv).
