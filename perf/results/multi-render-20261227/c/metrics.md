# C 逐项结果

[构建清单](builds.json) · [代码差异](changes.patch)

时间单位 ms。表内 ↑ 轮数为候选值高于基线的配对数。方向按数值计算，需结合指标解读。

## many

[计时](many.json) · [合计](many-extra.json)

|样本|FCP|加载阻塞|首个玻璃|加载 GL 绘制|加载同伴复制|交互 GL 绘制|交互 mip 次数|两种复制合计|复制耗时|
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
|[many-0a](many-0a.json.gz)|552|15|655|8|0|1640|481|1640|515.9|
|[many-0b](many-0b.json.gz)|552|0|638.4|1|7|1732|81|1733|531.9|
|[many-1b](many-1b.json.gz)|552|0|643.8|1|7|1734|79|1735|530.6|
|[many-1a](many-1a.json.gz)|524|15|614.5|8|0|1637|457|1637|520.5|
|[many-2a](many-2a.json.gz)|600|25|696.5|8|0|1615|465|1615|501.3|
|[many-2b](many-2b.json.gz)|624|0|718.8|1|7|1726|77|1727|537.1|
|[many-3b](many-3b.json.gz)|544|1|635.2|1|7|1732|78|1733|511.4|
|[many-3a](many-3a.json.gz)|568|12|660.1|8|0|1667|489|1667|517.6|

|指标|基线|候选|差值|门槛|↑ 轮数|↓ 轮数|判定|
|---|---:|---:|---:|---:|---:|---:|---|
|load.fcp|560|552|-8|66|2|1|same|
|load.lcp|560|552|-8|66|2|1|same|
|load.cls|0|0|0|0|0|0|same|
|load.tbt|15|0|-15|4.5|0|4|gain|
|load.longest|438.5|428.5|-10|57|2|1|same|
|load.firstGlass|657.55|641.1|-16.45|62.25|2|2|same|
|load.shaderMs|2.15|1.75|-0.4|0.6|1|3|same|
|load.compileToGlass|86.25|83.35|-2.9|9.3|2|2|same|
|load.dd|0|0|0|0|0|0|same|
|load.uploads|9|2|-7|0.45|0|4|gain|
|load.draws|8|1|-7|0.4|0|4|gain|
|load.sync|17|17|0|0.85|1|0|same|
|load.syncMs|2.3|2.3|0|1.05|2|2|same|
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
|motion.frames|821.5|833.5|12|41.075|4|0|same|
|motion.gapMedian|6.3|6.3|0|0.315|0|0|same|
|motion.gapP95|12.5|12.5|0|0.625|0|0|same|
|motion.gapP99|46.89|42.785|-4.105|11.523|1|3|same|
|motion.gapMax|75.05|62.5|-12.55|28.2|1|3|same|
|motion.late|21|20.5|-0.5|1.05|0|2|same|
|motion.scriptMedian|0|0|0|0|0|0|same|
|motion.scriptP95|10.14|7.168|-2.973|0.507|0|4|gain|
|motion.scriptMax|26.95|21.9|-5.05|8.1|0|4|same|
|motion.scriptSum|1437.55|1350.15|-87.4|71.877|0|4|gain|
|motion.dd|0|0|0|0|0|0|same|
|motion.uploads|472|78.5|-393.5|36|0|4|gain|
|motion.uploadMP|0.459|0.554|0.095|0.033|4|0|loss|
|motion.uploadMs|110.3|26.95|-83.35|8.1|0|4|gain|
|motion.realloc|0|7|7|0|4|0|loss|
|motion.mips|473|78.5|-394.5|36|0|4|gain|
|motion.mipMP|32.566|5.405|-27.162|2.479|0|4|gain|
|motion.mipMs|3.75|0.7|-3.05|1.65|0|4|gain|
|motion.draws|1638.5|1732|93.5|81.925|4|0|loss|
|motion.drawMs|16.2|17.45|1.25|2.85|3|1|same|
|motion.shadedMP|12.859|13.855|0.996|0.643|4|0|loss|
|motion.shadedOffMP|0|0|0|0|0|0|same|
|motion.copies|1638.5|1732|93.5|81.925|4|0|loss|
|motion.copyMP|12.859|13.855|0.996|0.643|4|0|loss|
|motion.copyMs|516.75|531|14.25|25.838|3|1|same|
|motion.draw2d|0|1|1|0|4|0|loss|
|motion.rects|1659|1776|117|82.95|4|0|loss|
|motion.styles|173|173|0|8.65|0|0|same|
|motion.rangeRects|0|0|0|0|0|0|same|
|motion.resizes|0|14|14|0|4|0|loss|
|motion.uniforms|0|0|0|0|0|0|same|
|motion.sync|0|0|0|0|0|0|same|
|motion.syncMs|0|0|0|0|0|0|same|
|input.seen|8.25|9.35|1.1|3.75|2|2|same|
|input.toDraw|18.05|20.4|2.35|2.55|3|1|same|
|input.toFrame|19.25|19.2|-0.05|0.963|2|2|same|
|input.eventMax|92|76|-16|12|1|3|same|
|errors.gl|0|0|0|0|0|0|same|
|errors.console|0|0|0|0|0|0|same|
|downToCopy|19.1|21.45|2.35|2.7|3|1|same|
|moveToCopy|63.325|52.5|-10.825|16.875|0|4|same|
|moveP95|107.393|82.313|-25.08|47.017|1|3|same|
|moveToCapture|24.7|18.825|-5.875|4.125|0|4|gain|
|captureToCopy|34.85|33.4|-1.45|4.275|1|3|same|
|activeP95|42.115|37.5|-4.615|9.57|1|3|same|
|targetCopies|210|221.5|11.5|10.5|4|0|loss|
|targetMP|3.964|4.456|0.492|0.203|4|0|loss|
|targetCopyMs|65.55|70.6|5.05|3.278|4|0|loss|
|targetPxEach|14406|14406|0|720.3|0|0|same|
|targetMeanPx|18876.726|20092.47|1215.744|943.836|4|0|loss|
|overlap|15|0|-15|4.5|0|4|gain|
|load.allCopies|8|8|0|0.4|0|0|same|
|load.allCopyMs|4.3|1.3|-3|1.8|0|4|gain|
|load.allCopyMP|0.551|0.551|0|0.028|0|0|same|
|load.rawCopies|8|1|-7|0.4|0|4|gain|
|load.peerCopies|0|7|7|0|4|0|loss|
|load.rafMs|52.4|35.95|-16.45|2.62|0|4|gain|
|load.mips|8|1|-7|0.4|0|4|gain|
|motion.allCopies|1638.5|1733|94.5|81.925|4|0|loss|
|motion.allCopyMs|516.75|531.25|14.5|25.838|3|1|same|
|motion.allCopyMP|12.859|13.862|1.003|0.643|4|0|loss|
|motion.rawCopies|1638.5|1732|93.5|81.925|4|0|loss|
|motion.peerCopies|0|1|1|0|4|0|loss|
|motion.rafMs|1437.55|1350.15|-87.4|71.878|0|4|gain|
