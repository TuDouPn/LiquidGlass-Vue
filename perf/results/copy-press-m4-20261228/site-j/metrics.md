# SITE-J · 四轮数据

[构建清单](builds.json)

单位为 ms。MP 为百万像素，Us 为微秒。次数一律按数值升降判断，需结合总工作量解读。

## site

[基础统计](site.json) · [复制统计](site-extra.json)

|原始样本|GL 次数|其他次数|位图生成|GL 到 2D|位图关闭|其他复制|合计|单次 µs|按下到复制|帧时间戳|回调实际执行|事件派发|
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
|[site-0a](site-0a.json.gz)|133|0|0|16.2|0|0|16.2|121.805|21.1|31.2|35.3|1.3|
|[site-0b](site-0b.json.gz)|132|0|6.1|6.4|0.1|0|12.6|95.455|20.4|31.8|35.9|0.7|
|[site-1b](site-1b.json.gz)|123|0|4.8|3.3|1.3|0|9.4|76.423|33.4|46.3|49.6|1.3|
|[site-1a](site-1a.json.gz)|133|0|0|15|0|0|15|112.782|31.9|43.5|47|0.4|
|[site-2a](site-2a.json.gz)|132|0|0|14.3|0|0|14.3|108.333|24.2|36|39.5|1.4|
|[site-2b](site-2b.json.gz)|133|0|4.2|6.3|0.3|0|10.8|81.203|37.4|46.5|50.5|1.1|
|[site-3b](site-3b.json.gz)|132|0|4.6|7.9|0|0|12.5|94.697|25.6|35.3|38.1|0.9|
|[site-3a](site-3a.json.gz)|133|0|0|12.2|0|0|12.2|91.729|28.5|38.9|41.4|1.2|

|指标|A|候选|差值|门槛|下降轮数|上升轮数|判定|
|---|---:|---:|---:|---:|---:|---:|---|
|load.fcp|310|250|-60|18|3|1|same|
|load.lcp|568|528|-40|174|2|1|same|
|load.cls|0|0|0|0|0|0|same|
|load.tbt|197|162|-35|90|3|1|same|
|load.longest|233.5|204|-29.5|33|3|1|same|
|load.firstGlass|3160.65|3107.1|-53.55|158.033|4|0|same|
|load.shaderMs|0.2|0.9|0.7|0.45|1|3|same|
|load.compileToGlass|2418.25|2492.65|74.4|120.913|0|4|same|
|load.dd|0|0|0|0|0|0|same|
|load.uploads|4|4|0|0.2|0|0|same|
|load.draws|1|1|0|0.05|0|0|same|
|load.sync|11.5|11|-0.5|1.5|2|0|same|
|load.syncMs|0.6|0.1|-0.5|1.65|2|1|same|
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
|motion.frames|201|201|0|10.05|1|0|same|
|motion.gapMedian|16.7|16.7|0|0.835|0|0|same|
|motion.gapP95|16.75|16.7|-0.05|0.838|2|0|same|
|motion.gapP99|16.8|16.8|0|0.84|0|0|same|
|motion.gapMax|16.8|16.8|0|0.84|0|0|same|
|motion.late|0|0|0|0|0|0|same|
|motion.scriptMedian|0.1|0.25|0.15|0.005|0|4|loss|
|motion.scriptP95|2.5|2.55|0.05|0.6|2|2|same|
|motion.scriptMax|3.5|3.8|0.3|0.3|1|3|same|
|motion.scriptSum|126.95|135.65|8.7|26.7|1|3|same|
|motion.dd|0|0|0|0|0|0|same|
|motion.uploads|75|74.5|-0.5|3.75|2|1|same|
|motion.uploadMP|0.078|0.077|-0.001|0.004|2|1|same|
|motion.uploadMs|9.55|12.4|2.85|9.45|1|3|same|
|motion.realloc|0|0|0|0|0|0|same|
|motion.mips|76|76|0|3.8|1|0|same|
|motion.mipMP|12.996|12.996|0|0.65|1|0|same|
|motion.mipMs|0.85|0.15|-0.7|1.35|3|0|same|
|motion.draws|133|132|-1|6.65|3|1|same|
|motion.drawMs|1.8|3.6|1.8|1.35|0|4|loss|
|motion.shadedMP|3.913|3.869|-0.045|0.196|3|1|same|
|motion.shadedOffMP|0|0|0|0|0|0|same|
|motion.copies|133|132|-1|6.65|3|1|same|
|motion.copyMP|3.913|3.869|-0.045|0.196|3|1|same|
|motion.copyMs|14.65|11.65|-3|2.85|3|1|same|
|motion.draw2d|0|0|0|0|0|0|same|
|motion.rects|158|157|-1|7.9|3|1|same|
|motion.styles|26|26|0|1.3|0|0|same|
|motion.rangeRects|0|0|0|0|0|0|same|
|motion.resizes|0|0|0|0|0|0|same|
|motion.uniforms|0|0|0|0|0|0|same|
|motion.sync|0|0|0|0|0|0|same|
|motion.syncMs|0|0|0|0|0|0|same|
|input.seen|11.05|15.5|4.45|9.6|2|2|same|
|input.toDraw|26.1|29.35|3.25|9.6|2|2|same|
|input.toFrame|37.45|40.8|3.35|11.25|1|3|same|
|input.eventMax|56|52|-4|12|3|1|same|
|errors.gl|0|0|0|0|0|0|same|
|errors.console|0|0|0|0|0|0|same|
|downToCopy|26.35|29.5|3.15|11.1|2|2|same|
|receivedToCopy|13.75|13.9|0.15|2.25|2|2|same|
|dispatchMs|1.25|1|-0.25|0.3|3|1|same|
|downToLastCopy|26.35|29.5|3.15|11.1|2|2|same|
|downToCallback|40.45|43.85|3.4|9.15|1|3|same|
|moveToCopy|34.075|34.175|0.1|1.704|3|1|same|
|moveP95|50.235|50.833|0.598|2.947|1|3|same|
|moveToLastCopy|34.075|34.175|0.1|1.704|3|1|same|
|lastCopyP95|50.235|50.833|0.598|2.947|1|3|same|
|glCopyCount|133|132|-1|6.65|3|1|same|
|otherCopyCount|0|0|0|0|0|0|same|
|totalCopyCount|133|132|-1|6.65|3|1|same|
|glCopyMs|14.65|6.35|-8.3|2.85|4|0|gain|
|otherCopyMs|0|0|0|0|0|0|same|
|totalCopyMs|14.65|11.65|-3|2.85|3|1|same|
|glCopyMP|3.913|3.869|-0.044|0.196|3|1|same|
|otherCopyMP|0|0|0|0|0|0|same|
|totalCopyMP|3.913|3.869|-0.044|0.196|3|1|same|
|bitmapCount|0|132|132|0|0|4|loss|
|bitmapMP|0|22.572|22.572|0|0|4|loss|
|transferMs|0|4.7|4.7|0|0|4|loss|
|closeMs|0|0.2|0.2|0|0|3|same|
|averageCopyUs|110.558|87.95|-22.608|20.207|3|1|same|
|meanPixels|29419.489|29307.473|-112.015|1470.974|3|1|same|
|pressProcessing|2.5|3|0.5|1.5|1|2|same|
|pressDuration|28|36|8|12|0|2|same|
