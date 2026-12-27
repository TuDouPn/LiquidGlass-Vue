# SITE-J · 四轮数据

[构建清单](builds.json)

单位为 ms。MP 为百万像素，Us 为微秒。次数一律按数值升降判断，需结合总工作量解读。

## site

[基础统计](site.json) · [复制统计](site-extra.json)

|原始样本|GL 次数|其他次数|位图生成|GL 到 2D|位图关闭|其他复制|合计|单次 µs|按下到复制|帧时间戳|回调实际执行|事件派发|
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
|[site-0a](site-0a.json.gz)|256|0|0|73.9|0|0|73.9|288.672|19.7|17.3|23.2|2|
|[site-0b](site-0b.json.gz)|250|0|22.4|26.2|1.2|0|49.8|199.2|23.8|23.6|27.2|2.5|
|[site-1b](site-1b.json.gz)|259|0|23.1|30|2.3|0|55.4|213.9|15.1|14.3|18.4|1.5|
|[site-1a](site-1a.json.gz)|258|0|0|70.2|0|0|70.2|272.093|22.7|23|27|2|
|[site-2a](site-2a.json.gz)|262|0|0|75.9|0|0|75.9|289.695|17.3|13|20.7|1.8|
|[site-2b](site-2b.json.gz)|245|0|19.3|25.6|1.1|0|46|187.755|20.3|20.6|23.9|3|
|[site-3b](site-3b.json.gz)|254|0|21.6|26.2|1.1|0|48.9|192.52|24.4|25|28.4|2.2|
|[site-3a](site-3a.json.gz)|253|0|0|71.7|0|0|71.7|283.399|15.5|13.5|20.5|1.4|

|指标|A|候选|差值|门槛|下降轮数|上升轮数|判定|
|---|---:|---:|---:|---:|---:|---:|---|
|load.fcp|718|738|20|42|2|2|same|
|load.lcp|1378|1372|-6|126|3|1|same|
|load.cls|0|0|0|0|0|0|same|
|load.tbt|184|184|0|16.5|2|1|same|
|load.longest|523.5|512|-11.5|90|3|1|same|
|load.firstGlass|3472.6|3489.2|16.6|173.63|2|2|same|
|load.shaderMs|1.7|1.75|0.05|1.05|2|2|same|
|load.compileToGlass|1880.95|1907.3|26.35|94.048|1|3|same|
|load.dd|0|0|0|0|0|0|same|
|load.uploads|4|4|0|0.2|0|0|same|
|load.draws|1|1|0|0.05|0|0|same|
|load.sync|17.5|17|-0.5|1.5|1|0|same|
|load.syncMs|2.1|2.6|0.5|0.75|1|2|same|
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
|motion.frames|436|430|-6|21.8|2|2|same|
|motion.gapMedian|6.3|6.3|0|0.315|0|0|same|
|motion.gapP95|12.6|16.26|3.66|0.63|0|4|loss|
|motion.gapP99|25.032|25.1|0.068|1.252|1|3|same|
|motion.gapMax|37.55|34.4|-3.15|1.877|4|0|gain|
|motion.late|4.5|6.5|2|4.5|1|3|same|
|motion.scriptMedian|1.1|1|-0.1|0.055|3|1|same|
|motion.scriptP95|3.565|3.695|0.13|0.178|1|3|same|
|motion.scriptMax|8.3|8.4|0.1|1.8|2|2|same|
|motion.scriptSum|509|489|-20|25.45|3|1|same|
|motion.dd|0|0|0|0|0|0|same|
|motion.uploads|97.5|94|-3.5|4.875|2|1|same|
|motion.uploadMP|0.099|0.096|-0.003|0.005|2|1|same|
|motion.uploadMs|35|32.4|-2.6|1.75|3|1|same|
|motion.realloc|0|0|0|0|0|0|same|
|motion.mips|98.5|95|-3.5|4.925|2|1|same|
|motion.mipMP|16.843|16.245|-0.598|0.842|2|1|same|
|motion.mipMs|1.2|1.45|0.25|1.5|1|2|same|
|motion.draws|257|252|-5|12.85|2|2|same|
|motion.drawMs|7.8|14.4|6.6|3.3|0|4|loss|
|motion.shadedMP|5.936|5.729|-0.207|0.312|2|2|same|
|motion.shadedOffMP|0|0|0|0|0|0|same|
|motion.copies|257|252|-5|12.85|2|2|same|
|motion.copyMP|5.936|5.729|-0.207|0.312|2|2|same|
|motion.copyMs|72.8|49.35|-23.45|5.55|4|0|gain|
|motion.draw2d|0|0|0|0|0|0|same|
|motion.rects|277.5|273|-4.5|13.875|3|1|same|
|motion.styles|26|26|0|1.3|0|0|same|
|motion.rangeRects|0|0|0|0|0|0|same|
|motion.resizes|0|0|0|0|0|0|same|
|motion.uniforms|0|0|0|0|0|0|same|
|motion.sync|0|0|0|0|0|0|same|
|motion.syncMs|0|0|0|0|0|0|same|
|input.seen|8.1|9.6|1.5|5.7|1|3|same|
|input.toDraw|17.25|21|3.75|6.3|1|3|same|
|input.toFrame|15.4|22.1|6.7|6.45|1|3|same|
|input.eventMax|56|56|0|2.8|1|1|same|
|errors.gl|0|0|0|0|0|0|same|
|errors.console|0|0|0|0|0|0|same|
|downToCopy|18.5|22.05|3.55|6.3|1|3|same|
|receivedToCopy|8|9.45|1.45|0.6|1|3|same|
|dispatchMs|1.9|2.35|0.45|0.3|1|3|same|
|downToLastCopy|18.7|22.1|3.4|6.15|1|3|same|
|downToCallback|21.95|25.55|3.6|4.05|1|3|same|
|moveToCopy|27.7|30.6|2.9|1.575|0|4|loss|
|moveP95|42.255|43.02|0.765|3.083|1|3|same|
|moveToLastCopy|27.825|30.65|2.825|1.575|0|4|loss|
|lastCopyP95|42.34|43.19|0.85|2.828|1|3|same|
|glCopyCount|257|252|-5|12.85|2|2|same|
|otherCopyCount|0|0|0|0|0|0|same|
|totalCopyCount|257|252|-5|12.85|2|2|same|
|glCopyMs|72.8|26.2|-46.6|5.55|4|0|gain|
|otherCopyMs|0|0|0|0|0|0|same|
|totalCopyMs|72.8|49.35|-23.45|5.55|4|0|gain|
|glCopyMP|5.935|5.728|-0.207|0.311|2|2|same|
|otherCopyMP|0|0|0|0|0|0|same|
|totalCopyMP|5.935|5.728|-0.207|0.311|2|2|same|
|bitmapCount|0|252|252|0|0|4|loss|
|bitmapMP|0|43.092|43.092|0|0|4|loss|
|transferMs|0|22|22|0|0|4|loss|
|closeMs|0|1.15|1.15|0|0|4|loss|
|averageCopyUs|286.036|195.86|-90.176|14.302|4|0|gain|
|meanPixels|23094.043|22730.305|-363.737|1154.702|4|0|same|
|pressProcessing|6|6.5|0.5|3|2|2|same|
|pressDuration|24|28|4|1.2|1|2|same|
