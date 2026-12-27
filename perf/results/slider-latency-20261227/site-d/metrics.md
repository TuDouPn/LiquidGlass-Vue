# site-d 逐项指标

[构建清单](builds.json)

## site

[计时结果](site.json) · [补充统计](site-extra.json)

|原始记录|移动事件|数值|移动至复制|捕获至复制|目标复制次数|目标复制 MP|生成次数|请求层 MP|GPU 生成耗时|
|---|---:|---|---:|---:|---:|---:|---:|---:|---:|
|[site-0a](site-0a.json.gz)|24|40 → 83|48.55|21.45|218|4.748|64|—|—|
|[site-0b](site-0b.json.gz)|24|40 → 83|43.2|17.35|220|4.383|63|—|—|
|[site-1b](site-1b.json.gz)|24|40 → 83|42.3|17.9|217|4.321|64|—|—|
|[site-1a](site-1a.json.gz)|24|40 → 83|49.85|22.65|216|4.639|61|—|—|
|[site-2a](site-2a.json.gz)|24|40 → 83|50.3|22.25|220|4.833|63|—|—|
|[site-2b](site-2b.json.gz)|24|40 → 83|46.75|18.35|219|4.373|64|—|—|
|[site-3b](site-3b.json.gz)|24|40 → 83|49.1|19.15|220|4.428|66|—|—|
|[site-3a](site-3a.json.gz)|24|40 → 83|55|24.25|218|4.725|62|—|—|

|指标|A|候选|差值|变化门槛|上升轮数|下降轮数|判定|
|---|---:|---:|---:|---:|---:|---:|---|
|load.fcp|1070|1092|22|53.5|3|1|same|
|load.lcp|2170|2192|22|108.5|4|0|same|
|load.cls|0|0|0|0|0|0|same|
|load.tbt|524|516|-8|27|1|3|same|
|load.longest|890|896.5|6.5|44.5|3|1|same|
|load.firstGlass|3797.15|3804.3|7.15|189.858|3|1|same|
|load.shaderMs|3.45|3.1|-0.35|0.3|0|4|gain|
|load.compileToGlass|1199.3|1198.6|-0.7|59.965|2|2|same|
|load.dd|0|0|0|0|0|0|same|
|load.uploads|4|4|0|0.2|0|0|same|
|load.draws|1|1|0|0.05|0|0|same|
|load.sync|19|19.5|0.5|0.95|2|1|same|
|load.syncMs|3.5|3.5|0|0.175|1|2|same|
|ctx.asked|2|2|0|0.1|0|0|same|
|ctx.live|2|2|0|0.1|0|0|same|
|ctx.depth|0|0|0|0|0|0|same|
|idle.raf|0|0|0|0|0|0|same|
|idle.timer|0|0|0|0|0|0|same|
|idle.observer|0|0|0|0|0|0|same|
|idle.draws|0|0|0|0|0|0|same|
|idle.copies|0|0|0|0|0|0|same|
|idle.dd|0|0|0|0|0|0|same|
|idle.uploads|0|0|0|0|0|0|same|
|idle.scriptMs|0|0|0|0|0|0|same|
|motion.frames|398|398|0|19.9|2|2|same|
|motion.gapMedian|6.3|6.3|0|0.315|0|0|same|
|motion.gapP95|31.207|31.2|-0.008|1.56|1|2|same|
|motion.gapP99|37.602|37.55|-0.052|1.88|0|3|same|
|motion.gapMax|53.1|56.25|3.15|9.45|3|1|same|
|motion.late|21|21|0|1.05|0|2|same|
|motion.scriptMedian|1.8|1.8|0|0.09|1|0|same|
|motion.scriptP95|7.285|6.11|-1.175|0.39|0|4|gain|
|motion.scriptMax|17.55|11.75|-5.8|2.7|0|4|gain|
|motion.scriptSum|719.6|651.15|-68.45|35.98|0|4|gain|
|motion.dd|0|0|0|0|0|0|same|
|motion.uploads|62.5|63|0.5|3.125|2|1|same|
|motion.uploadMP|0.067|0.067|0.001|0.003|2|1|same|
|motion.uploadMs|39.15|39.55|0.4|4.8|2|2|same|
|motion.realloc|0|0|0|0|0|0|same|
|motion.mips|62.5|64|1.5|3.125|3|1|same|
|motion.mipMP|10.688|10.944|0.257|0.534|3|1|same|
|motion.mipMs|1.1|1.15|0.05|0.3|2|2|same|
|motion.draws|218|219.5|1.5|10.9|3|1|same|
|motion.drawMs|12.45|11.9|-0.55|2.55|1|3|same|
|motion.shadedMP|4.736|4.378|-0.358|0.237|0|4|gain|
|motion.shadedOffMP|0|0|0|0|0|0|same|
|motion.copies|218|219.5|1.5|10.9|3|1|same|
|motion.copyMP|4.736|4.378|-0.358|0.237|0|4|gain|
|motion.copyMs|102|104.25|2.25|5.1|3|1|same|
|motion.draw2d|0|0|0|0|0|0|same|
|motion.rects|241.5|242.5|1|12.075|3|1|same|
|motion.styles|26|26|0|1.3|0|0|same|
|motion.rangeRects|0|0|0|0|0|0|same|
|motion.resizes|0|0|0|0|0|0|same|
|motion.uniforms|0|0|0|0|0|0|same|
|motion.sync|0|0|0|0|0|0|same|
|motion.syncMs|0|0|0|0|0|0|same|
|input.seen|14.45|12.5|-1.95|3.15|1|3|same|
|input.toDraw|29.5|27.8|-1.7|1.95|1|3|same|
|input.toFrame|29.85|28.6|-1.25|2.85|1|3|same|
|input.eventMax|72|72|0|3.6|1|0|same|
|errors.gl|0|0|0|0|0|0|same|
|errors.console|0|0|0|0|0|0|same|
|downToCopy|31|29.45|-1.55|2.7|1|3|same|
|moveToCopy|50.075|44.975|-5.1|2.625|0|4|gain|
|moveP95|70.465|57.265|-13.2|10.965|0|4|gain|
|moveToCapture|27.75|27.025|-0.725|1.388|2|2|same|
|captureToCopy|22.45|18.125|-4.325|1.8|0|4|gain|
|activeP95|34.4|34.4|0|9.3|2|1|same|
|targetCopies|218|219.5|1.5|10.9|3|1|same|
|targetMP|4.737|4.378|-0.359|0.237|0|4|gain|
|targetCopyMs|111.9|115.45|3.55|5.595|3|1|same|
|targetPxEach|17784|14308|-3476|889.2|0|4|gain|
|targetMeanPx|21729.016|19945.472|-1783.544|1086.451|0|4|gain|
|targetAvgMs|0.515|0.525|0.011|0.026|3|1|same|
