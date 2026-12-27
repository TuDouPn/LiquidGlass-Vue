# K · 四轮数据

[构建清单](builds.json)

单位为 ms。MP 为百万像素，Us 为微秒。次数一律按数值升降判断，需结合总工作量解读。

## solo

[基础统计](solo.json) · [复制统计](solo-extra.json)

|原始样本|GL 次数|其他次数|位图生成|GL 到 2D|位图关闭|其他复制|合计|单次 µs|按下到复制|帧时间戳|回调实际执行|事件派发|
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
|[solo-0a](solo-0a.json.gz)|294|0|0|84.1|0|0|84.1|286.054|15.2|14.2|17.3|2.1|
|[solo-0b](solo-0b.json.gz)|314|0|26.5|34|2.6|0|63.1|200.955|16.6|17.8|18.9|1.4|
|[solo-1b](solo-1b.json.gz)|286|0|25.2|29.4|1.9|0|56.5|197.552|17.3|13.4|20.7|2.9|
|[solo-1a](solo-1a.json.gz)|301|0|0|80.8|0|0|80.8|268.439|15.8|14.9|18.2|2|
|[solo-2a](solo-2a.json.gz)|305|0|0|80.2|0|0|80.2|262.951|20.3|18.7|23|2|
|[solo-2b](solo-2b.json.gz)|315|0|24.8|30.5|0.8|0|56.1|178.095|17|16|18.8|2.6|
|[solo-3b](solo-3b.json.gz)|300|0|19.3|24.7|2|0|46|153.333|15.6|13.1|18.1|2.4|
|[solo-3a](solo-3a.json.gz)|300|0|0|77.8|0|0|77.8|259.333|15.2|15.6|17.8|2.1|

|指标|A|候选|差值|门槛|下降轮数|上升轮数|判定|
|---|---:|---:|---:|---:|---:|---:|---|
|load.fcp|466|462|-4|23.3|2|2|same|
|load.lcp|466|462|-4|23.3|2|2|same|
|load.cls|0|0|0|0|0|0|same|
|load.tbt|0|0|0|0|0|0|same|
|load.longest|271.5|268.5|-3|27|2|2|same|
|load.firstGlass|556.05|551.7|-4.35|27.802|2|2|same|
|load.shaderMs|2.3|2.1|-0.2|1.5|1|2|same|
|load.compileToGlass|82.8|84.05|1.25|5.1|1|3|same|
|load.dd|0|0|0|0|0|0|same|
|load.uploads|2|2|0|0.1|0|0|same|
|load.draws|1|1|0|0.05|0|0|same|
|load.sync|17.5|18|0.5|1.5|1|2|same|
|load.syncMs|2.45|2.2|-0.25|1.35|2|2|same|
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
|motion.frames|478|484.5|6.5|23.9|1|2|same|
|motion.gapMedian|6.3|6.3|0|0.315|0|0|same|
|motion.gapP95|6.4|6.4|0|0.32|0|0|same|
|motion.gapP99|12.6|12.5|-0.1|0.63|3|0|same|
|motion.gapMax|25|28.1|3.1|1.25|2|2|same|
|motion.late|0|0.5|0.5|0|1|2|same|
|motion.scriptMedian|1.05|1|-0.05|0.15|2|1|same|
|motion.scriptP95|2.56|2.65|0.09|0.27|1|3|same|
|motion.scriptMax|5.15|5.65|0.5|0.3|0|4|loss|
|motion.scriptSum|467.85|468.8|0.95|23.393|2|2|same|
|motion.dd|0|0|0|0|0|0|same|
|motion.uploads|144.5|152|7.5|7.225|1|3|same|
|motion.uploadMP|0.142|0.149|0.007|0.007|1|3|same|
|motion.uploadMs|43.35|45.7|2.35|2.167|1|2|same|
|motion.realloc|0|0|0|0|0|0|same|
|motion.mips|145.5|153|7.5|7.275|1|3|same|
|motion.mipMP|24.881|26.163|1.282|1.244|1|3|same|
|motion.mipMs|1.55|1.9|0.35|0.75|1|2|same|
|motion.draws|300.5|307|6.5|15.025|1|2|same|
|motion.drawMs|8.95|15.9|6.95|2.1|0|4|loss|
|motion.shadedMP|7.848|8.122|0.274|0.392|1|3|same|
|motion.shadedOffMP|0|0|0|0|0|0|same|
|motion.copies|300.5|307|6.5|15.025|1|2|same|
|motion.copyMP|7.848|8.122|0.274|0.392|1|3|same|
|motion.copyMs|80.5|56.3|-24.2|4.5|4|0|gain|
|motion.draw2d|0|0|0|0|0|0|same|
|motion.rects|322|327.5|5.5|16.1|1|2|same|
|motion.styles|26|26|0|1.3|0|0|same|
|motion.rangeRects|0|0|0|0|0|0|same|
|motion.resizes|0|0|0|0|0|0|same|
|motion.uniforms|0|0|0|0|0|0|same|
|motion.sync|0|0|0|0|0|0|same|
|motion.syncMs|0|0|0|0|0|0|same|
|input.seen|6.55|7.05|0.5|0.45|3|1|same|
|input.toDraw|14.05|15.9|1.85|0.75|1|3|same|
|input.toFrame|15.25|14.7|-0.55|2.1|3|1|same|
|input.eventMax|48|52|4|2.4|1|1|same|
|errors.gl|0|0|0|0|0|0|same|
|errors.console|0|0|0|0|0|0|same|
|downToCopy|15.5|16.8|1.3|0.9|1|3|same|
|receivedToCopy|8.4|8.75|0.35|0.45|2|2|same|
|dispatchMs|2.05|2.5|0.45|0.15|1|3|same|
|downToLastCopy|15.7|16.9|1.2|1.05|1|3|same|
|downToCallback|18|18.85|0.85|1.35|1|3|same|
|moveToCopy|23.65|24.625|0.975|2.625|1|3|same|
|moveP95|31.348|33.305|1.957|6.93|2|2|same|
|moveToLastCopy|23.65|24.7|1.05|2.775|1|3|same|
|lastCopyP95|31.39|33.398|2.007|7.058|2|2|same|
|glCopyCount|300.5|307|6.5|15.025|1|2|same|
|otherCopyCount|0|0|0|0|0|0|same|
|totalCopyCount|300.5|307|6.5|15.025|1|2|same|
|glCopyMs|80.5|29.95|-50.55|4.5|4|0|gain|
|otherCopyMs|0|0|0|0|0|0|same|
|totalCopyMs|80.5|56.3|-24.2|4.5|4|0|gain|
|glCopyMP|7.848|8.122|0.274|0.392|1|3|same|
|otherCopyMP|0|0|0|0|0|0|same|
|totalCopyMP|7.848|8.122|0.274|0.392|1|3|same|
|bitmapCount|0|307|307|0|0|4|loss|
|bitmapMP|0|52.497|52.497|0|0|4|loss|
|transferMs|0|25|25|0|0|4|loss|
|closeMs|0|1.95|1.95|0|0|4|loss|
|averageCopyUs|265.695|187.824|-77.871|13.658|4|0|gain|
|meanPixels|26117.152|26450.033|332.881|1305.858|1|3|same|
|pressProcessing|4|4|0|0.2|1|2|same|
|pressDuration|24|24|0|1.2|1|0|same|
