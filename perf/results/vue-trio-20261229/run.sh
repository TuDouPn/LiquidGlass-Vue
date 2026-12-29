#!/bin/bash
set -u
status=0
p=perf/out/trio-1229
o=perf/results/vue-trio-20261229
for task in 'bench all slider sliders button many switch checks checkbox tabs bar select8 select40 select80 cards badge gather sweep' 'last last sliders' 'timers gpu sliders'; do
  set -- $task
  runner=$1
  shift
  date
  node "$p/cross/$runner.mjs" "$@" >> "$p/run.log" 2>&1 || { echo "Check $runner in $p/run.log"; status=1; }
done
date
exit "$status"
