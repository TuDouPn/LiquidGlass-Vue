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

For steady-state rendering, see the [runtime comparison](results/runtime-20261225/README.md).
Run `node perf/kit/steady.mjs http://127.0.0.1:5221 http://127.0.0.1:5222 mobile` after
starting both production builds. Use `desktop` for mouse scrolling. The script separates
the first scroll from a repeat and records the idle cost of both homepage sections.

For homepage cold starts, see the [comparison and setup](results/cold-start-20261225/README.md).
Run `node perf/kit/cold-start.mjs http://127.0.0.1:5221 http://127.0.0.1:5222 desktop` with
both production builds running. Use `mobile` for the throttled touch profile or `software` for
SwiftShader. Each visit uses a new browser. The probe keeps the intro active, checks glass
pixels after timing, then changes the slider value with the keyboard.

`npm run perf` builds the site, measures every page once, records the budget from that run, records
four pages twice for a pixel comparison, and writes the summary the site shows at `/perf`.

For v0.8.0, see the [React and Vue comparison](results/upstream-403-vue-080.md)
and the [Vue interaction optimizations](results/v080-interactions.md) with
[per-round measurements](results/v080-interactions.csv). The two studies use different
gesture timings. Compare builds within each study.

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

Use `--pages changelog` with `perf:ab` to measure two downward swipes from the top of
`/guide/changelog`. Each sample checks the scroll distance and counts canvases inside
the timeline. See the [scroll results](results/changelog-scroll.md) and
[per-round data](results/changelog-scroll.csv).

Run `node perf/kit/check-glass.mjs` for the production fixture (Chrome, same phone, CPU ×6, DPR 2).
It checks wrapped inline decorations, button drag and release, and opening, scrolling and
selecting the final entry of 8-, 40- and 80-row lists. It builds in a temporary directory.

Desktop tests tab through seven trigger buttons after the glass renders, using Checkbox
as a reference. They check the Search divider when clearing and retyping, then measure
popup trigger alignment after dialog entry, inside a scaled panel and after a reveal from zero.

The Swipe List checks sample a screenshot across the bottom edge of a pressed action
to catch clipped shadows and tab to the last action in a narrow row.

The Sheet checks cover keyboard resizing and focus return with reduced motion on desktop.
They sample the list height, scroll position and footer offset during dismissal and check
that glass updates resume if the closing motion reverses.
Both mouse and touch tests reopen the sheet before its exit animation finishes.
A pixel check verifies that the footer button samples the frosted sheet over a red backdrop.
Another samples a fixed point on the glass as it crosses from red to blue before touch
release and checks the colour again at the 90% stop.
The touch checks use a 393 × 780 viewport at DPR 2 and normal CPU speed. They compare the
model and panel height after each snap, scroll to the last row above the pinned footer at
every height, and exercise swipe, backdrop and explicit dismissal. They also compare opening
and closing durations at default, quick and custom speeds.

Use `--pages sheet-open,sheet-drag` with `perf:ab` to measure opening the play queue
and dragging its handle separately. Opening ends at the 60% stop. The drag starts there
and ends at 90%. Both scenarios check the rendered height and glass readiness.
Use `--pages sheet-drag` with `perf:frames` to record both phases in sequence.
See the [Sheet motion results](results/sheet-motion.md) and [per-round data](results/sheet-motion.csv).

Use `--pages sheet-close` with `perf:ab` to measure closing the play queue. It opens
the sheet and waits for the 60% stop before measuring a tap on Close. The same option
with `perf:frames` records both opening and closing for visual comparison.
See the [Sheet dismissal results](results/sheet-close.md) and [four rounds of data](results/sheet-close.csv).

The fixture also checks first-pull texture reuse and invalidation, large JPEG backgrounds,
light and dark waves, and rejected work. See the [v0.5.1 results](results/v0.5.1.md)
and [per-round measurements](results/v0.5.1.csv).
