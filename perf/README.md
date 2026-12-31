# perf

Rendering and performance checks for the Vue site. Nothing here is imported by the site or the
library build. It needs Chrome (`CHROME=` to point elsewhere) or Edge, and Node 22 or later.
There are no extra packages: Chrome is driven over the DevTools protocol.

## Regression checks

The [Regression workflow](../.github/workflows/regression.yml) runs for pull requests,
pushes to `main` and manual runs. It builds the site and library, installs a local
npm tarball in a fresh project, and checks SSR, hydration, CSS fallback, controls,
fields, transitions and site navigation. On failure, look at the first failed step.
The `package-diagnostics` artifact keeps available package reports and hydration
screenshots for seven days.

To reproduce the browser checks from the repository root after `npm ci`, use Bash
with Node 22.12+ and Chrome. On Linux run `export CHROME=google-chrome` or set
`CHROME` to the browser executable.

```bash
(
  set -e
  npm run build
  export GLASS_SWIFTSHADER=1
  work=$(realpath "$(mktemp -d)")
  trap 'rm -rf "$work"' EXIT
  npm_execpath="$(realpath "$(command -v npm)")" node perf/kit/check-package.mjs . "$work/package" "$work/consumer"
  node perf/kit/package-consumer/review.mjs --consumer "$work/consumer" --out "$work/hydration"
  node perf/kit/check-controls.mjs
  node perf/kit/check-fields.mjs
  node perf/kit/check-transitions.mjs
  node perf/kit/check-site-routes.mjs --dist
)
```

`--dist` starts and stops an isolated preview of the built site. Use `--url` instead
to check an existing server. The workflow uses SwiftShader for functional checks.
Leave `GLASS_SWIFTSHADER` unset for hardware rendering checks and performance comparisons.

## Performance measurements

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

Add `--outcomes` to `perf:ab` for the standard 25 website pages. It records a DOM end state
in `extra` after the timing dump for pages without a built-in `verification`. Use `--out` to
save the per-run records. Review both the outcomes and the input events before interpreting
the timing data. Run `node perf/kit/check-catalog.mjs --url http://127.0.0.1:5222 --theme light --out perf/out/catalog-light`
separately to exercise intermediate states such as a switch toggled twice.

For the [Button and Select cold-start comparison](https://github.com/TuDouPn/LiquidGlass-Vue/blob/8b9e135b8fd4fa91758f207d5c1af870e7e60791/perf/results/first-glass-20261226/README.md),
run the commands below from the repository root. The optional revision pins only
`upstream/engine.ts`, `upstream/GlassLayer.vue`, `upstream/popup.ts` and `GlassSelect.vue`.
Keep other sources and dependencies identical.
The runner serves both builds on 5221 and 5222 and starts a fresh Chrome profile per sample.
It requires hardware WebGL. Each Select case measures the trigger and the panel separately.

```sh
node perf/kit/first-glass.mjs build perf/out/first/a a58f2a8
node perf/kit/first-glass.mjs build perf/out/first/b
node perf/kit/first-glass.mjs ab perf/out/first/results button select select40 select80
```

For visual checks only, pass `--wait-shaders` to `perf:frames` on both sides. This waits for
linking while the animation clock is frozen. Measure real compilation delays separately.

For the [visibility and cross-origin regression checks](https://github.com/TuDouPn/LiquidGlass-Vue/blob/8b9e135b8fd4fa91758f207d5c1af870e7e60791/perf/results/visibility-20261226/README.md),
serve the pre-fix site on 5221 and the current production build on 5222. The first command
expects the old failures. The second can run on its own against the current site. Both use
a temporary loopback server to supply images with and without CORS permission. They also
exercise the Select example. The last command checks animation on Badge and Thinking Orbs
after batched enter and leave notifications on both sites.

```sh
node perf/kit/check-visibility.mjs http://127.0.0.1:5221 --baseline --out perf/out/visibility-a.json
node perf/kit/check-visibility.mjs http://127.0.0.1:5222 --out perf/out/visibility-b.json
node perf/kit/check-visibility-components.mjs perf/out/visibility-components.json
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

The timed catalog and changelog gestures use a finger at x=10 with twelve moves
per swipe. Each swipe must advance the document by more than 200 CSS pixels.
Keep comparisons on the same kit version. Older Chrome runs could accept a
synthetic gesture without scrolling.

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

### Isolated control renderer

Build the same production fixture twice. The first command takes only the control
components and renderer from the specified Git revision. Other dependencies, including
the shared glass engine, stay identical. The comparison starts and stops its own
servers on ports 5221 and 5222. Leave those ports free.

```sh
node perf/kit/controls.mjs build perf/out/controls/a a58f2a8
node perf/kit/controls.mjs build perf/out/controls/b
node perf/kit/controls.mjs ab perf/out/control-results slider switch checkbox switch-1-one switch-10-one switch-10-all switch-30-one switch-30-all
node perf/kit/controls.mjs gpu perf/out/control-results switch-30-all
node perf/kit/check-controls.mjs
```

Each comparison alternates four pairs on the touch profile at DPR 2 and 6× CPU
slowdown. The switch groups toggle the first switch once and update either one
model or the whole group. Run GPU timing separately on hardware supporting
`EXT_disjoint_timer_query_webgl2`. It adds overhead to every measured GL call.

For a visual comparison, serve the two builds separately with
`node perf/lib/serve.mjs perf/out/controls/a 5221` and
`node perf/lib/serve.mjs perf/out/controls/b 5222`, then run

```sh
npm run perf:frames -- --url http://127.0.0.1:5221 --dir perf/out/controls/frames-a --pages slider,switch,checkbox,radio --dpr 2 --wait-shaders
npm run perf:frames -- --url http://127.0.0.1:5222 --dir perf/out/controls/frames-b --pages slider,switch,checkbox,radio --dpr 2 --wait-shaders
npm run perf:pixels -- perf/out/controls/frames-a perf/out/controls/frames-b --json perf/out/control-results/pixels.json
```

See the [control renderer comparison](https://github.com/TuDouPn/LiquidGlass-Vue/blob/8b9e135b8fd4fa91758f207d5c1af870e7e60791/perf/results/controls-20261226/README.md).

### Sweep and Gather

The isolated production fixture uses the same engine on both sides. Build A replaces
only the Sweep, Gather, Wave renderer and GPU helpers from the given revision.
The comparison starts its own servers on 5221 and 5222. It uses four alternating
pairs and two complete interactions per browser launch at DPR 2 and 6× CPU slowdown.

```sh
node perf/kit/transitions.mjs build perf/out/transitions/a a58f2a8
node perf/kit/transitions.mjs build perf/out/transitions/b
node perf/kit/transitions.mjs ab perf/out/transition-results wave band gather warm
node perf/kit/check-transitions.mjs
```

`sync` measures the public call before it returns. `toDraw` ends when the first
draw to the connected effect's default framebuffer returns. Neither measures
physical presentation. `warm` waits 1.5 seconds after the four wave programs
are submitted. Only the first turn should link programs in cold scenarios.

For visual checks, serve the two output directories on the same ports with
`node perf/lib/serve.mjs perf/out/transitions/a 5221` and
`node perf/lib/serve.mjs perf/out/transitions/b 5222`. The fixture changes the
page synchronously. The recorder waits for the real View Transition snapshots
and hashes the WebGL overlays before their drawing buffers are discarded.
Keep shader waits and GPU readbacks out of timing runs.

```sh
npm run perf:frames -- --url http://127.0.0.1:5221 --dir perf/out/transitions/frames-a --transitions --dpr 2 --wait-shaders
npm run perf:frames -- --url http://127.0.0.1:5222 --dir perf/out/transitions/frames-b --transitions --dpr 2 --wait-shaders
npm run perf:pixels -- perf/out/transitions/frames-a perf/out/transitions/frames-b --json perf/out/transition-results/pixels.json
```

See the [transition comparison](https://github.com/TuDouPn/LiquidGlass-Vue/blob/8b9e135b8fd4fa91758f207d5c1af870e7e60791/perf/results/transitions-20261226/README.md).

## Tabs and TabBar

Use the same fixture and styles for both production builds. The last argument of
`build` accepts a revision or a source snapshot containing `src/components/`.
Omit it to build the working tree. For the comparison below, A was a snapshot
taken immediately before editing the travel lens and engine. The
[report](https://github.com/TuDouPn/LiquidGlass-Vue/blob/8b9e135b8fd4fa91758f207d5c1af870e7e60791/perf/results/tabs-20261226/README.md) includes steps to recreate it.

```sh
node perf/kit/tabs.mjs build perf/out/tabs/a perf/out/tabs/baseline
node perf/kit/tabs.mjs build perf/out/tabs/b
node perf/kit/tabs.mjs ab perf/out/tabs/results tabs tab-bar tabs-hybrid tab-bar-hybrid tabs-frosted
node perf/kit/check-tabs.mjs
```

The comparison starts its own servers on ports 5221 and 5222. Each run warms
the selected lens, taps Month and Day, then drags to Year. The harness checks
the model events, accessible selection, settled animation, WebGL and console.
The probe counts uploads and pixels by texture unit. Text and icons share a
front texture. Only the separate functional test reads textures back.

For a visual comparison, serve the two builds with
`node perf/lib/serve.mjs perf/out/tabs/a 5221` and
`node perf/lib/serve.mjs perf/out/tabs/b 5222`. To record only the navigation
bars, add `--pages tab-bar,tab-bar-hybrid`. An optional `--cpu-raster` control
disables GPU page rasterization and partial rasterization while keeping WebGL.
Use these recording flags only for visuals.

```sh
npm run perf:frames -- --url http://127.0.0.1:5221 --dir perf/out/tabs/frames-a --tabs --dpr 2 --wait-shaders
npm run perf:frames -- --url http://127.0.0.1:5221 --dir perf/out/tabs/ref-a --tabs --dpr 2 --wait-shaders
npm run perf:frames -- --url http://127.0.0.1:5222 --dir perf/out/tabs/frames-b --tabs --dpr 2 --wait-shaders
npm run perf:pixels -- perf/out/tabs/frames-a perf/out/tabs/frames-b --also perf/out/tabs/ref-a --json perf/out/tabs/results/pixels.json
```

## Website route and source loading

Build the baseline and candidate with the same library, version and data.
Use `--manifest` for inspecting which chunks belong to previews and which
contain raw SFC text. Serve the two builds in separate terminals. The optional
`--gzip` switch precompresses JS and CSS before listening.

```sh
node node_modules/vite/bin/vite.js build --outDir perf/out/routes/a --manifest
# After the website changes
node node_modules/vite/bin/vite.js build --outDir perf/out/routes/b --manifest
node perf/lib/serve.mjs perf/out/routes/a 5221 --gzip
node perf/lib/serve.mjs perf/out/routes/b 5222 --gzip
```

```sh
node perf/kit/site-routes.mjs --a http://127.0.0.1:5221 --b http://127.0.0.1:5222 --rounds 4 --out perf/out/routes/results
node perf/kit/check-site-routes.mjs --url http://127.0.0.1:5222
```

Each sample uses a fresh Chrome profile, a 393 × 780 touch viewport at DPR 2
and 6× CPU slowdown. `ready` marks the first DOM match for the route's main
control or release list. It does not measure pixels presented to the screen.
`blocking` sums the portion of each long task above 50 ms for tasks starting
before `ready + 2000`. `jsBytes` is the encoded body size of same-origin JS
responses before interaction, excluding HTTP headers. `code` measures click
to readable source, excluding subsequent highlighting. Home uses the existing
slide-to-catalog and first-scroll probe. Use `--pages home,components` to
select a subset. Pass `--eager` to the functional check on the old build.

For visual checks, run the same recorder for both sides and repeat A to
estimate raster noise. Source panels are opened on Button and Select.

```sh
npm run perf:frames -- --url http://127.0.0.1:5221 --site-routes --dir perf/out/routes/frames-a --dpr 2 --wait-shaders
npm run perf:frames -- --url http://127.0.0.1:5221 --site-routes --dir perf/out/routes/repeat-a --dpr 2 --wait-shaders
npm run perf:frames -- --url http://127.0.0.1:5222 --site-routes --dir perf/out/routes/frames-b --dpr 2 --wait-shaders
npm run perf:pixels -- perf/out/routes/frames-a perf/out/routes/frames-b --also perf/out/routes/repeat-a --json perf/out/routes/results/pixels.json
```

See the [website comparison](https://github.com/TuDouPn/LiquidGlass-Vue/blob/8b9e135b8fd4fa91758f207d5c1af870e7e60791/perf/results/site-routes-20261226/README.md).

## Offscreen canvas and texture lifetime

Serve the preceding and current production builds on ports 5221 and 5222.
Run the timings on an otherwise idle machine, separately from the probes.
Create the output directory before running the probes.

```sh
npm run perf:ab -- --a http://127.0.0.1:5221 --b http://127.0.0.1:5222 --pages button,select,slider --rounds 4 --dpr 2 --out perf/out/phase7/ab
node perf/kit/offscreen.mjs http://127.0.0.1:5221 perf/out/phase7/before.json
node perf/kit/offscreen.mjs http://127.0.0.1:5222 perf/out/phase7/after.json --expect-release
node perf/kit/check-reentry.mjs http://127.0.0.1:5222 perf/out/phase7/reentry.json
```

The lifetime probe counts attached canvas pixels and tracks WebGL2 level-zero
2D texture allocations by ID until deletion. These counts exclude driver
overhead and mipmaps. Scrolling can bring other views into the viewport, so
compare the IDs released from the initial set separately from page totals.
The reentry check follows private snapshots across short and long exits and
checks that the shared drawing buffer shrinks when the page leaves the viewport.

```sh
npm run perf:frames -- --url http://127.0.0.1:5221 --dir perf/out/phase7/frames-a --pages button,select,slider,tabs --dpr 2 --wait-shaders
npm run perf:frames -- --url http://127.0.0.1:5222 --dir perf/out/phase7/frames-b --pages button,select,slider,tabs --dpr 2 --wait-shaders
npm run perf:pixels -- perf/out/phase7/frames-a perf/out/phase7/frames-b --json perf/out/phase7/raw.json
npm run perf:pixels -- perf/out/phase7/frames-a perf/out/phase7/frames-b --empty-placeholders --json perf/out/phase7/pixels.json
```

Use the strict comparison first. The optional second pass accepts a change
from a fully transparent 300 × 150 default canvas to a zero-sized canvas at
the same position. It still compares every screenshot and all other hashes.
For a dedicated return test, repeat both recordings with `--reentry` and
separate directories. Each sequence includes a reference frame, a 2600 ms
virtual clock advance offscreen, the first returning frame before the next
animation callback, and six more frames. Compare these recordings separately.
See the [resource and timing results](https://github.com/TuDouPn/LiquidGlass-Vue/blob/8b9e135b8fd4fa91758f207d5c1af870e7e60791/perf/results/offscreen-20261226/README.md).

## Select long frames and Slider input

Use separate production builds. Run the standard comparison before the drag
probe, with no other browser workloads on the same machine.

```sh
npm run perf:ab -- --a http://127.0.0.1:5221 --b http://127.0.0.1:5222 --pages select,slider --rounds 4 --dpr 2 --out perf/out/phase8/ab
node perf/kit/slider-latency.mjs http://127.0.0.1:5221 http://127.0.0.1:5222 perf/out/phase8/drag 4
npm run perf:frames -- --url http://127.0.0.1:5221 --dir perf/out/phase8/frames-a --pages select,slider,switch,checkbox --dpr 2 --wait-shaders
npm run perf:frames -- --url http://127.0.0.1:5222 --dir perf/out/phase8/frames-b --pages select,slider,switch,checkbox --dpr 2 --wait-shaders
npm run perf:pixels -- perf/out/phase8/frames-a perf/out/phase8/frames-b --json perf/out/phase8/pixels.json
```

`input.seen` measures the first input's timestamp to the window capture
listener. It ends before the target's handler runs. `input.toDraw` measures
the first subsequent GL draw anywhere on the page. The drag probe records
the delivered pointer events for the main slider, from press through release,
and the first completed 2D drawImage call on its output canvas after each.
Several events can share a copy. These are submission times, not a measurement
of when the screen displayed the pixels. The probe checks the value, live
contexts and errors for every run. It compares per-run medians and P95s with
the same paired thresholds used by `perf:ab`.

For browsers that deliver early touch samples, use `sampleToCopyP95` to
include a copy that preceded the matching pointermove. The probe matches
pointer ID, timestamp, horizontal position and input value, keeping only
the first raw event after each move. Each of 24 moves counts once. Without
a matching early copy the regular submission is used. `moveToCopyP95`
still measures the first copy after pointermove, even if the thumb was
already painted. Dispatch and processing P95s are separate distributions
and do not sum to the total P95.

See the [Select and Slider comparison](https://github.com/TuDouPn/LiquidGlass-Vue/blob/8b9e135b8fd4fa91758f207d5c1af870e7e60791/perf/results/latency-20261226/README.md).

## Integrated comparisons and release checks

The [three-build comparison](https://github.com/TuDouPn/LiquidGlass-Vue/blob/8b9e135b8fd4fa91758f207d5c1af870e7e60791/perf/results/overall-vue-090-react-404-20261226/README.md)
pins the original Vue release, the working tree after phase 8 and the comparable
React revision. The [follow-up report](https://github.com/TuDouPn/LiquidGlass-Vue/blob/8b9e135b8fd4fa91758f207d5c1af870e7e60791/perf/results/stages-10-15-20261227/README.md)
records the experiments, accepted changes and remaining limitations. See the
[method](https://github.com/TuDouPn/LiquidGlass-Vue/blob/8b9e135b8fd4fa91758f207d5c1af870e7e60791/perf/results/stages-10-15-20261227/METHOD.md) for units, noise handling and
the distinction between generic page measurements and component-specific probes.

Run these commands from the repository root after `npm run build`. Substitute a
directory containing a separate production build for `perf/out/baseline/dist`.
Use a new scratch directory for each run. The pair runner owns loopback ports
5221 and 5222 for each command, verifies both builds and shuts down both servers.

```sh
node perf/results/stages-10-15-20261227/tools/pair.mjs ab perf/out/baseline/dist dist perf/out/full/ab all
node perf/results/stages-10-15-20261227/tools/verify-ab.mjs perf/out/full/ab perf/out/full/summary --all --archive --screen
node perf/results/stages-10-15-20261227/tools/pair.mjs site perf/out/baseline/dist dist perf/out/full/network components,home,button,select,changelog --slow-4g
node perf/results/stages-10-15-20261227/tools/pair.mjs serve perf/out/baseline/dist dist perf/out/full/film perf/results/stages-10-15-20261227/tools/film.mjs perf/out/full/film perf/out/full/frames all --clock-idle
node perf/results/stages-10-15-20261227/tools/verify-film.mjs perf/out/full/film perf/out/full/frames
```

The full run uses four pairs at DPR 2. The verifier recomputes the paired
statistics and evaluates the existing limits in `perf/budget.json`. Check the
coverage and missing metrics in `validation.json` as well as the verdicts.
Screenshots, extra shader waits and GPU readbacks belong in separate runs.

For a local release rehearsal, package the current library and install it in a
fresh test project. The second command copies the installed dependencies to a
temporary directory outside the repo for isolated type checking, server-side
rendering, browser hydration and fallback checks. The last command exercises
versioned website assets on a second loopback origin. These checks do not
publish a package, deploy the site or refresh the official performance page.

```sh
node perf/kit/check-package.mjs . perf/out/full/package perf/out/full/consumer
node perf/kit/package-consumer/review.mjs --project . --consumer perf/out/full/consumer --out perf/out/full/hydration
node perf/results/stages-10-15-20261227/tools/versioned.mjs dist perf/out/full/versioned.json
```

With only the candidate production server running on 5222, the following
checks cover the example source text, the catalog and a single long-lived tab.
The endurance check stops when both minimums have been met. It uses explicit
garbage collection at rest unless `--no-gc` is supplied. For physical devices
see the [device guide](results/stages-10-15-20261227/tools/device/README.md).

```sh
node perf/kit/catalog-docs/check.mjs --url http://127.0.0.1:5222 --src src --out perf/out/full/docs
node perf/kit/check-catalog.mjs --theme dark --url http://127.0.0.1:5222 --pages all --out perf/out/full/catalog
node perf/kit/soak.mjs --base http://127.0.0.1:5222 --out perf/out/full/endurance --cycles 45 --seconds 1800
```
