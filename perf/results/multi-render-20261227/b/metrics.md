# B 逐项结果

[构建清单](builds.json) · [代码差异](changes.patch)

时间单位 ms。表内 ↑ 轮数为候选值高于基线的配对数。方向按数值计算，需结合指标解读。

## many

[计时](many.json) · [合计](many-extra.json)

|样本|FCP|加载阻塞|首个玻璃|加载 GL 绘制|加载同伴复制|交互 GL 绘制|交互 mip 次数|两种复制合计|复制耗时|
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
|[many-0a](many-0a.json.gz)|652|21|744.4|8|0|1573|481|1573|538.7|
|[many-0b](many-0b.json.gz)|588|11|687.5|1|7|1649|65|1655|519.1|
|[many-1b](many-1b.json.gz)|632|13|726.8|1|7|1645|66|1651|504.8|
|[many-1a](many-1a.json.gz)|664|13|755.2|8|0|1637|473|1637|533|
|[many-2a](many-2a.json.gz)|532|15|626.1|8|0|1709|489|1709|513|
|[many-2b](many-2b.json.gz)|556|12|654.5|1|7|1722|64|1728|499.8|
|[many-3b](many-3b.json.gz)|532|5|639.9|1|7|1745|67|1751|512.4|
|[many-3a](many-3a.json.gz)|608|28|698.7|8|0|1637|489|1637|514.9|

|指标|基线|候选|差值|门槛|↑ 轮数|↓ 轮数|判定|
|---|---:|---:|---:|---:|---:|---:|---|
|load.fcp|630|572|-58|84|1|3|same|
|load.lcp|630|572|-58|84|1|3|same|
|load.cls|0|0|0|0|0|0|same|
|load.tbt|18|11.5|-6.5|12|0|3|same|
|load.longest|425.5|416|-9.5|21.275|2|2|same|
|load.firstGlass|721.55|671|-50.55|84.75|1|3|same|
|load.shaderMs|2.3|2.85|0.55|0.6|2|1|same|
|load.compileToGlass|86.6|93.25|6.65|4.33|4|0|loss|
|load.dd|0|0|0|0|0|0|same|
|load.uploads|9|2|-7|0.45|0|4|gain|
|load.draws|8|1|-7|0.4|0|4|gain|
|load.sync|17|17.5|0.5|0.85|2|1|same|
|load.syncMs|2.4|2.75|0.35|0.75|3|1|same|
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
|motion.frames|820|829.5|9.5|41|4|0|same|
|motion.gapMedian|6.3|6.3|0|0.315|0|0|same|
|motion.gapP95|12.5|12.5|0|0.625|0|0|same|
|motion.gapP99|46.941|46.883|-0.058|9.422|0|4|same|
|motion.gapMax|71.95|62.5|-9.45|9.6|1|3|same|
|motion.late|21|21|0|1.05|1|1|same|
|motion.scriptMedian|0|0|0|0|0|0|same|
|motion.scriptP95|9.902|7.95|-1.952|1.267|0|4|gain|
|motion.scriptMax|30.25|22.45|-7.8|11.25|0|4|same|
|motion.scriptSum|1479.15|1341.2|-137.95|125.4|0|4|gain|
|motion.dd|0|0|0|0|0|0|same|
|motion.uploads|484|65.5|-418.5|24.2|0|4|gain|
|motion.uploadMP|0.47|0.132|-0.338|0.023|0|4|gain|
|motion.uploadMs|113.3|21.8|-91.5|17.25|0|4|gain|
|motion.realloc|0|1|1|0|4|0|loss|
|motion.mips|485|65.5|-419.5|24.25|0|4|gain|
|motion.mipMP|33.392|4.509|-28.883|1.67|0|4|gain|
|motion.mipMs|2.95|0.85|-2.1|1.05|0|4|gain|
|motion.draws|1637|1685.5|48.5|96|4|0|same|
|motion.drawMs|17.95|17.5|-0.45|1.65|1|3|same|
|motion.shadedMP|12.861|13.368|0.507|0.643|4|0|same|
|motion.shadedOffMP|0|0|0|0|0|0|same|
|motion.copies|1637|1685.5|48.5|96|4|0|same|
|motion.copyMP|12.861|13.368|0.507|0.643|4|0|same|
|motion.copyMs|523.95|508.45|-15.5|30|0|4|same|
|motion.draw2d|0|6|6|0|4|0|loss|
|motion.rects|1659|1711|52|96|4|0|same|
|motion.styles|173|173|0|8.65|0|0|same|
|motion.rangeRects|0|0|0|0|0|0|same|
|motion.resizes|0|0|0|0|0|0|same|
|motion.uniforms|0|0|0|0|0|0|same|
|motion.sync|0|0|0|0|0|0|same|
|motion.syncMs|0|0|0|0|0|0|same|
|input.seen|7.2|10.6|3.4|1.35|4|0|loss|
|input.toDraw|16.5|20.7|4.2|0.825|4|0|loss|
|input.toFrame|15.15|22.5|7.35|4.05|4|0|loss|
|input.eventMax|80|80|0|4|2|2|same|
|errors.gl|0|0|0|0|0|0|same|
|errors.console|0|0|0|0|0|0|same|
|downToCopy|17.5|21.75|4.25|0.875|4|0|loss|
|moveToCopy|65.4|56.9|-8.5|3.9|1|3|same|
|moveP95|103.46|99.383|-4.077|23.542|1|3|same|
|moveToCapture|28.675|22.15|-6.525|5.775|1|3|same|
|captureToCopy|35.975|34.125|-1.85|3.6|1|3|same|
|activeP95|43.787|41.88|-1.908|2.189|0|3|same|
|targetCopies|209|218|9|12|3|0|same|
|targetMP|3.975|4.237|0.262|0.199|4|0|loss|
|targetCopyMs|67.55|68.25|0.7|8.7|2|2|same|
|targetPxEach|14406|14406|0|720.3|0|0|same|
|targetMeanPx|19079.29|19601.32|522.031|953.964|4|0|same|
|overlap|18|11.5|-6.5|12|0|3|same|
|load.allCopies|8|8|0|0.4|0|0|same|
|load.allCopyMs|4.4|1.85|-2.55|1.5|0|4|gain|
|load.allCopyMP|0.551|0.551|0|0.028|0|0|same|
|load.rawCopies|8|1|-7|0.4|0|4|gain|
|load.peerCopies|0|7|7|0|4|0|loss|
|load.rafMs|55.6|47.45|-8.15|7.95|0|4|gain|
|load.mips|8|1|-7|0.4|0|4|gain|
|motion.allCopies|1637|1691.5|54.5|96|4|0|same|
|motion.allCopyMs|523.95|508.6|-15.35|30|0|4|same|
|motion.allCopyMP|12.86|13.406|0.545|0.643|4|0|same|
|motion.rawCopies|1637|1685.5|48.5|96|4|0|same|
|motion.peerCopies|0|6|6|0|4|0|loss|
|motion.rafMs|1479.15|1341.2|-137.95|125.4|0|4|gain|
