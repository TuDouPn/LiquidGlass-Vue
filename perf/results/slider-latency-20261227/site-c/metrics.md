# site-c 逐项指标

[构建清单](builds.json)

## site

[计时结果](site.json) · [补充统计](site-extra.json)

|原始记录|移动事件|数值|移动至复制|捕获至复制|目标复制次数|目标复制 MP|生成次数|请求层 MP|GPU 生成耗时|
|---|---:|---|---:|---:|---:|---:|---:|---:|---:|
|[site-0a](site-0a.json.gz)|24|40 → 83|48.6|21.6|224|4.995|66|—|—|
|[site-0b](site-0b.json.gz)|24|40 → 83|44.2|17.85|222|4.771|67|—|—|
|[site-1b](site-1b.json.gz)|24|40 → 83|45.5|17.65|221|4.748|68|—|—|
|[site-1a](site-1a.json.gz)|24|40 → 83|49.95|23.15|217|4.692|62|—|—|
|[site-2a](site-2a.json.gz)|24|40 → 83|45.9|21.35|217|4.69|62|—|—|
|[site-2b](site-2b.json.gz)|24|40 → 83|47.3|17.95|219|4.623|65|—|—|
|[site-3b](site-3b.json.gz)|24|40 → 83|38.4|14.9|235|5.355|78|—|—|
|[site-3a](site-3a.json.gz)|24|40 → 83|52.35|22.7|221|4.897|64|—|—|

|指标|A|候选|差值|变化门槛|上升轮数|下降轮数|判定|
|---|---:|---:|---:|---:|---:|---:|---|
|load.fcp|1002|1082|80|234|2|2|same|
|load.lcp|2192|2210|18|228|1|3|same|
|load.cls|0|0|0|0|0|0|same|
|load.tbt|851.5|543.5|-308|1000.5|1|3|same|
|load.longest|911.5|903.5|-8|52.5|2|2|same|
|load.firstGlass|3810.3|3806|-4.3|190.515|1|3|same|
|load.shaderMs|3.05|3.1|0.05|0.152|2|2|same|
|load.compileToGlass|1183.3|1170.2|-13.1|139.05|2|2|same|
|load.dd|0|0|0|0|0|0|same|
|load.uploads|4|4|0|0.2|0|0|same|
|load.draws|1|1|0|0.05|0|0|same|
|load.sync|18|19.5|1.5|0.9|3|0|same|
|load.syncMs|3.45|3.5|0.05|1.05|2|2|same|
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
|motion.frames|398|402|4|19.9|3|0|same|
|motion.gapMedian|6.3|6.3|0|0.315|0|0|same|
|motion.gapP95|31.2|30.84|-0.36|1.56|1|2|same|
|motion.gapP99|40.554|37.599|-2.955|9.012|1|3|same|
|motion.gapMax|56.3|59.4|3.1|2.815|2|2|same|
|motion.late|21|21.5|0.5|1.05|2|1|same|
|motion.scriptMedian|1.8|1.8|0|0.09|1|1|same|
|motion.scriptP95|7.65|5.955|-1.695|0.48|0|4|gain|
|motion.scriptMax|17.65|12.05|-5.6|0.882|0|4|gain|
|motion.scriptSum|721.2|664.45|-56.75|36.06|0|4|gain|
|motion.dd|0|0|0|0|0|0|same|
|motion.uploads|63|66.5|3.5|3.15|3|0|same|
|motion.uploadMP|0.067|0.071|0.004|0.003|3|0|same|
|motion.uploadMs|38.45|40.7|2.25|6.15|3|1|same|
|motion.realloc|0|0|0|0|0|0|same|
|motion.mips|63|67.5|4.5|3.15|4|0|loss|
|motion.mipMP|10.773|11.543|0.77|0.539|4|0|loss|
|motion.mipMs|1.2|1|-0.2|0.6|2|2|same|
|motion.draws|219|221.5|2.5|10.95|3|1|same|
|motion.drawMs|11.75|12|0.25|1.8|2|2|same|
|motion.shadedMP|4.795|4.76|-0.035|0.31|2|2|same|
|motion.shadedOffMP|0|0|0|0|0|0|same|
|motion.copies|219|221.5|2.5|10.95|3|1|same|
|motion.copyMP|4.795|4.76|-0.035|0.31|2|2|same|
|motion.copyMs|101.05|103.55|2.5|5.053|3|1|same|
|motion.draw2d|0|0|0|0|0|0|same|
|motion.rects|243.5|244.5|1|12.175|3|1|same|
|motion.styles|26|26|0|1.3|0|0|same|
|motion.rangeRects|0|0|0|0|0|0|same|
|motion.resizes|0|0|0|0|0|0|same|
|motion.uniforms|0|0|0|0|0|0|same|
|motion.sync|0|0|0|0|0|0|same|
|motion.syncMs|0|0|0|0|0|0|same|
|input.seen|11.95|13.35|1.4|7.35|2|2|same|
|input.toDraw|27|28|1|8.4|2|2|same|
|input.toFrame|27.9|29.2|1.3|6.6|2|2|same|
|input.eventMax|68|68|0|12|2|2|same|
|errors.gl|0|0|0|0|0|0|same|
|errors.console|0|0|0|0|0|0|same|
|downToCopy|28.75|29.7|0.95|9.15|2|2|same|
|moveToCopy|49.275|44.85|-4.425|5.625|1|3|same|
|moveP95|61.335|62.275|0.94|15.555|1|3|same|
|moveToCapture|26.525|28.05|1.525|2.775|3|1|same|
|captureToCopy|22.15|17.75|-4.4|2.025|0|4|gain|
|activeP95|37.45|31.61|-5.84|1.872|0|4|gain|
|targetCopies|219|221.5|2.5|10.95|3|1|same|
|targetMP|4.794|4.759|-0.035|0.31|2|2|same|
|targetCopyMs|112.25|114.4|2.15|5.612|2|2|same|
|targetPxEach|17784|15808|-1976|889.2|0|4|gain|
|targetMeanPx|21890.052|21487.304|-402.748|1094.503|1|3|same|
|targetAvgMs|0.509|0.519|0.01|0.025|2|2|same|
