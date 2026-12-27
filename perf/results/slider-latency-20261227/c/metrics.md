# c 逐项指标

[构建清单](builds.json)

## solo

[计时结果](solo.json) · [补充统计](solo-extra.json)

|原始记录|移动事件|数值|移动至复制|捕获至复制|目标复制次数|目标复制 MP|生成次数|请求层 MP|GPU 生成耗时|
|---|---:|---|---:|---:|---:|---:|---:|---:|---:|
|[solo-0a](solo-0a.json.gz)|24|42 → 85|32.65|19.6|268|7.01|110|—|—|
|[solo-0b](solo-0b.json.gz)|24|42 → 85|28.2|14.15|279|7.412|127|—|—|
|[solo-1b](solo-1b.json.gz)|24|42 → 85|27.9|17.45|261|6.513|104|—|—|
|[solo-1a](solo-1a.json.gz)|24|42 → 85|33.25|20.35|268|7.026|113|—|—|
|[solo-2a](solo-2a.json.gz)|24|42 → 85|33.15|19.7|264|6.817|112|—|—|
|[solo-2b](solo-2b.json.gz)|24|42 → 85|29.4|15.65|277|7.28|127|—|—|
|[solo-3b](solo-3b.json.gz)|24|42 → 85|31.4|17.05|272|7.061|118|—|—|
|[solo-3a](solo-3a.json.gz)|24|42 → 85|33.1|18.85|277|7.424|121|—|—|

|指标|A|候选|差值|变化门槛|上升轮数|下降轮数|判定|
|---|---:|---:|---:|---:|---:|---:|---|
|load.fcp|656|650|-6|36|1|3|same|
|load.lcp|656|650|-6|36|1|3|same|
|load.cls|0|0|0|0|0|0|same|
|load.tbt|3.5|5|1.5|3|2|1|same|
|load.longest|451.5|450|-1.5|22.575|2|2|same|
|load.firstGlass|785.25|790.4|5.15|39.263|3|1|same|
|load.shaderMs|3.65|3.95|0.3|0.183|2|2|same|
|load.compileToGlass|119.85|123.3|3.45|5.992|3|1|same|
|load.dd|0|0|0|0|0|0|same|
|load.uploads|2|2|0|0.1|0|0|same|
|load.draws|1|1|0|0.05|0|0|same|
|load.sync|20|20|0|1|1|1|same|
|load.syncMs|3.8|4.05|0.25|0.75|3|1|same|
|ctx.asked|1|1|0|0.05|0|0|same|
|ctx.live|1|1|0|0.05|0|0|same|
|ctx.depth|0|0|0|0|0|0|same|
|idle.raf|0|0|0|0|0|0|same|
|idle.timer|0|0|0|0|0|0|same|
|idle.observer|0|0|0|0|0|0|same|
|idle.draws|0|0|0|0|0|0|same|
|idle.copies|0|0|0|0|0|0|same|
|idle.dd|0|0|0|0|0|0|same|
|idle.uploads|0|0|0|0|0|0|same|
|idle.scriptMs|0|0|0|0|0|0|same|
|motion.frames|444|452|8|22.2|2|2|same|
|motion.gapMedian|6.3|6.3|0|0.315|0|0|same|
|motion.gapP95|12.55|12.43|-0.12|0.628|1|3|same|
|motion.gapP99|26.93|25|-1.93|5.555|0|4|same|
|motion.gapMax|43.7|37.5|-6.2|2.185|1|2|same|
|motion.late|7|4|-3|4.5|1|3|same|
|motion.scriptMedian|1.75|1.8|0.05|0.15|2|1|same|
|motion.scriptP95|4.9|4.13|-0.77|0.705|0|4|gain|
|motion.scriptMax|12.1|8.3|-3.8|0.75|0|4|gain|
|motion.scriptSum|731.55|694.25|-37.3|78.3|1|3|same|
|motion.dd|0|0|0|0|0|0|same|
|motion.uploads|112.5|121.5|9|5.625|2|2|same|
|motion.uploadMP|0.113|0.121|0.008|0.006|2|2|same|
|motion.uploadMs|66.6|69.7|3.1|3.33|2|2|same|
|motion.realloc|0|0|0|0|0|0|same|
|motion.mips|112.5|122.5|10|5.625|2|2|same|
|motion.mipMP|19.238|20.947|1.71|0.962|2|2|same|
|motion.mipMs|1.9|1.95|0.05|0.6|2|2|same|
|motion.draws|268|274.5|6.5|13.4|2|2|same|
|motion.drawMs|13.85|13.65|-0.2|3.15|1|3|same|
|motion.shadedMP|7.018|7.171|0.153|0.351|2|2|same|
|motion.shadedOffMP|0|0|0|0|0|0|same|
|motion.copies|268|274.5|6.5|13.4|2|2|same|
|motion.copyMP|7.018|7.171|0.153|0.351|2|2|same|
|motion.copyMs|120.6|123|2.4|24.45|3|1|same|
|motion.draw2d|0|0|0|0|0|0|same|
|motion.rects|291|297|6|14.55|2|2|same|
|motion.styles|26|26|0|1.3|0|0|same|
|motion.rangeRects|0|0|0|0|0|0|same|
|motion.resizes|0|0|0|0|0|0|same|
|motion.uniforms|0|0|0|0|0|0|same|
|motion.sync|0|0|0|0|0|0|same|
|motion.syncMs|0|0|0|0|0|0|same|
|input.seen|8.5|11.25|2.75|3|4|0|same|
|input.toDraw|22.2|24.1|1.9|2.85|3|0|same|
|input.toFrame|21|23.35|2.35|4.8|4|0|same|
|input.eventMax|60|48|-12|12|0|3|same|
|errors.gl|0|0|0|0|0|0|same|
|errors.console|0|0|0|0|0|0|same|
|downToCopy|23.8|25.75|1.95|2.7|4|0|same|
|moveToCopy|33.125|28.8|-4.325|1.656|0|4|gain|
|moveP95|45.97|39.438|-6.532|8.933|0|4|same|
|moveToCapture|13.325|13.525|0.2|1.8|3|1|same|
|captureToCopy|19.65|16.35|-3.3|1.125|0|4|gain|
|activeP95|20.792|18.822|-1.97|5.947|1|2|same|
|targetCopies|268|274.5|6.5|13.4|2|2|same|
|targetMP|7.018|7.171|0.153|0.351|2|2|same|
|targetCopyMs|133.6|137.35|3.75|26.1|3|1|same|
|targetPxEach|18054|16708.5|-1345.5|902.7|0|4|gain|
|targetMeanPx|26186.537|26120.787|-65.751|1309.327|2|2|same|
|targetAvgMs|0.494|0.504|0.01|0.072|3|1|same|
