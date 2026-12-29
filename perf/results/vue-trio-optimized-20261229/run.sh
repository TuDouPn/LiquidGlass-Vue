#!/bin/bash
set -u
status=0
p=perf/out/trio-1229
for task in 'bench all select80 tabs bar slider button checkbox select40 select8 sliders checks many switch cards badge gather sweep' 'last last sliders' 'timers gpu sliders'; do
  set -- $task
  runner=$1
  shift
  date
  node "$p/cross/$runner.mjs" "$@" >> "$p/run.log" 2>&1 || { echo "Check $runner in $p/run.log"; status=1; }
done
date
exit "$status"
