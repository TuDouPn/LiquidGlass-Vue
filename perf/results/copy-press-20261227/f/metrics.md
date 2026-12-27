# F · 四轮数据

[构建清单](builds.json)

单位为 ms。MP 为百万像素，Us 为微秒。次数一律按数值升降判断，需结合总工作量解读。

## solo

[基础统计](solo.json) · [复制统计](solo-extra.json)

|原始样本|GL 次数|其他次数|位图生成|GL 到 2D|位图关闭|其他复制|合计|单次 µs|按下到复制|帧时间戳|回调实际执行|事件派发|
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
|[solo-0a](solo-0a.json.gz)|300|0|0|79.8|0|0|79.8|266|16.2|14.2|18.3|2.7|
|[solo-0b](solo-0b.json.gz)|306|0|0|78.1|0|0|78.1|255.229|16.9|14.2|19.3|3.3|
|[solo-1b](solo-1b.json.gz)|299|0|0|70.4|0|0|70.4|235.452|16.1|15.9|17.8|3|
|[solo-1a](solo-1a.json.gz)|300|0|0|76.2|0|0|76.2|254|19.3|16|22.3|3.1|
|[solo-2a](solo-2a.json.gz)|287|0|0|77.6|0|0|77.6|270.383|13.4|12.9|15.9|2|
|[solo-2b](solo-2b.json.gz)|296|0|0|75.7|0|0|75.7|255.743|15.9|15.3|18.8|3.5|
|[solo-3b](solo-3b.json.gz)|301|0|0|80.4|0|0|80.4|267.11|21.1|22.4|24|4.6|
|[solo-3a](solo-3a.json.gz)|299|0|0|76.1|0|0|76.1|254.515|14.3|15.3|16.3|1.6|

|指标|A|候选|差值|门槛|下降轮数|上升轮数|判定|
|---|---:|---:|---:|---:|---:|---:|---|
|load.fcp|502|456|-46|54|4|0|same|
|load.lcp|502|456|-46|54|4|0|same|
|load.cls|0|0|0|0|0|0|same|
|load.tbt|0|0|0|0|0|0|same|
|load.longest|281.5|266|-15.5|51|2|2|same|
|load.firstGlass|601.9|545.35|-56.55|69.45|4|0|same|
|load.shaderMs|2.1|1.85|-0.25|0.45|3|1|same|
|load.compileToGlass|86.6|83.65|-2.95|4.33|3|1|same|
|load.dd|0|0|0|0|0|0|same|
|load.uploads|2|2|0|0.1|0|0|same|
|load.draws|1|1|0|0.05|0|0|same|
|load.sync|17|17.5|0.5|0.85|1|2|same|
|load.syncMs|2.5|2.2|-0.3|0.3|4|0|same|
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
|motion.frames|476.5|479|2.5|23.825|0|4|same|
|motion.gapMedian|6.3|6.3|0|0.315|0|0|same|
|motion.gapP95|6.4|6.4|0|0.32|0|0|same|
|motion.gapP99|12.512|12.55|0.038|0.626|2|1|same|
|motion.gapMax|18.85|18.8|-0.05|0.943|2|1|same|
|motion.late|0|0|0|0|1|0|same|
|motion.scriptMedian|1|1|0|0.05|1|1|same|
|motion.scriptP95|2.6|2.56|-0.04|0.13|2|2|same|
|motion.scriptMax|4.75|4.9|0.15|1.05|2|1|same|
|motion.scriptSum|465.95|463.45|-2.5|32.4|2|2|same|
|motion.dd|0|0|0|0|0|0|same|
|motion.uploads|142.5|145.5|3|15|1|3|same|
|motion.uploadMP|0.141|0.143|0.003|0.015|1|3|same|
|motion.uploadMs|44.55|42.45|-2.1|7.95|2|1|same|
|motion.realloc|0|0|0|0|0|0|same|
|motion.mips|143.5|146.5|3|15|1|3|same|
|motion.mipMP|24.538|25.052|0.513|2.565|1|3|same|
|motion.mipMs|1.3|1.15|-0.15|1.2|2|2|same|
|motion.draws|299.5|300|0.5|14.975|1|3|same|
|motion.drawMs|8.95|8.35|-0.6|3.3|2|1|same|
|motion.shadedMP|7.79|7.82|0.03|0.39|1|3|same|
|motion.shadedOffMP|0|0|0|0|0|0|same|
|motion.copies|299.5|300|0.5|14.975|1|3|same|
|motion.copyMP|7.79|7.82|0.03|0.39|1|3|same|
|motion.copyMs|76.9|76.9|0|3.845|3|1|same|
|motion.draw2d|0|0|0|0|0|0|same|
|motion.rects|320|320.5|0.5|16|1|3|same|
|motion.styles|26|26|0|1.3|0|0|same|
|motion.rangeRects|0|0|0|0|0|0|same|
|motion.resizes|0|0|0|0|0|0|same|
|motion.uniforms|0|0|0|0|0|0|same|
|motion.sync|0|0|0|0|0|0|same|
|motion.syncMs|0|0|0|0|0|0|same|
|input.seen|6.55|7.15|0.6|2.7|1|3|same|
|input.toDraw|14.45|15.4|0.95|5.55|1|3|same|
|input.toFrame|14.75|15.6|0.85|2.7|1|2|same|
|input.eventMax|44|48|4|12|0|1|same|
|errors.gl|0|0|0|0|0|0|same|
|errors.console|0|0|0|0|0|0|same|
|downToCopy|15.25|16.5|1.25|4.2|1|3|same|
|receivedToCopy|8.55|9.45|0.9|3|1|3|same|
|dispatchMs|2.35|3.4|1.05|1.65|1|3|same|
|downToLastCopy|15.35|16.55|1.2|4.05|1|3|same|
|downToCallback|17.3|19.05|1.75|3.6|1|3|same|
|moveToCopy|23.925|24.325|0.4|1.65|1|3|same|
|moveP95|30.038|30|-0.038|3.353|2|2|same|
|moveToLastCopy|24|24.375|0.375|1.65|2|2|same|
|lastCopyP95|30.045|30|-0.045|3.33|2|2|same|
|glCopyCount|299.5|300|0.5|14.975|1|3|same|
|otherCopyCount|0|0|0|0|0|0|same|
|totalCopyCount|299.5|300|0.5|14.975|1|3|same|
|glCopyMs|76.9|76.9|0|3.845|3|1|same|
|otherCopyMs|0|0|0|0|0|0|same|
|totalCopyMs|76.9|76.9|0|3.845|3|1|same|
|glCopyMP|7.79|7.82|0.029|0.39|1|3|same|
|otherCopyMP|0|0|0|0|0|0|same|
|totalCopyMP|7.79|7.82|0.029|0.39|1|3|same|
|bitmapCount|0|0|0|0|0|0|same|
|bitmapMP|0|0|0|0|0|0|same|
|transferMs|0|0|0|0|0|0|same|
|closeMs|0|0|0|0|0|0|same|
|averageCopyUs|260.258|255.486|-4.772|18|3|1|same|
|meanPixels|26011.642|26064.484|52.842|1300.582|1|3|same|
|pressProcessing|4.5|5|0.5|3|1|2|same|
|pressDuration|24|24|0|1.2|0|2|same|
