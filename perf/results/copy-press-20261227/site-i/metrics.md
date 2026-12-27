# SITE-I · 四轮数据

[构建清单](builds.json)

单位为 ms。MP 为百万像素，Us 为微秒。次数一律按数值升降判断，需结合总工作量解读。

## site

[基础统计](site.json) · [复制统计](site-extra.json)

|原始样本|GL 次数|其他次数|位图生成|GL 到 2D|位图关闭|其他复制|合计|单次 µs|按下到复制|帧时间戳|回调实际执行|事件派发|
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
|[site-0a](site-0a.json.gz)|243|0|0|74|0|0|74|304.527|20.9|19|23.6|2.9|
|[site-0b](site-0b.json.gz)|245|0|19.3|24.2|0.8|0|44.3|180.816|20.1|9.4|23.4|6.8|
|[site-1b](site-1b.json.gz)|251|0|20.9|26.1|1.8|0|48.8|194.422|21.7|12.2|26.6|7.1|
|[site-1a](site-1a.json.gz)|246|0|0|70.2|0|0|70.2|285.366|21.3|20.5|24.6|2.2|
|[site-2a](site-2a.json.gz)|256|0|0|76.9|0|0|76.9|300.391|19.4|15.9|23.7|2.4|
|[site-2b](site-2b.json.gz)|256|0|21.3|26.9|1.7|0|49.9|194.922|11.1|7|14.5|4.3|
|[site-3b](site-3b.json.gz)|252|0|18|25.8|2.2|0|46|182.54|15.7|7.8|20.7|6.1|
|[site-3a](site-3a.json.gz)|251|0|0|68.3|0|0|68.3|272.112|19.3|19.1|22.5|1.8|

|指标|A|候选|差值|门槛|下降轮数|上升轮数|判定|
|---|---:|---:|---:|---:|---:|---:|---|
|load.fcp|724|738|14|36.2|2|2|same|
|load.lcp|1384|1414|30|69.2|2|2|same|
|load.cls|0|0|0|0|0|0|same|
|load.tbt|202.5|187.5|-15|49.5|2|2|same|
|load.longest|502.5|506.5|4|48|1|3|same|
|load.firstGlass|3475.5|3490.35|14.85|173.775|2|2|same|
|load.shaderMs|1.85|1.4|-0.45|0.45|4|0|gain|
|load.compileToGlass|1861.05|1905.05|44|93.053|2|2|same|
|load.dd|0|0|0|0|0|0|same|
|load.uploads|4|4|0|0.2|0|0|same|
|load.draws|1|1|0|0.05|0|0|same|
|load.sync|18|17.5|-0.5|0.9|2|0|same|
|load.syncMs|1.8|1.9|0.1|1.2|3|1|same|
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
|motion.frames|426|430|4|21.3|0|4|same|
|motion.gapMedian|6.3|6.3|0|0.315|0|0|same|
|motion.gapP95|18.7|17.328|-1.372|0.935|2|0|same|
|motion.gapP99|25.1|28.1|3|1.255|1|2|same|
|motion.gapMax|37.5|31.35|-6.15|1.875|3|1|same|
|motion.late|7.5|5|-2.5|4.5|2|0|same|
|motion.scriptMedian|1.05|1|-0.05|0.15|2|0|same|
|motion.scriptP95|3.96|3.765|-0.195|0.198|3|1|same|
|motion.scriptMax|8.1|7.2|-0.9|0.405|3|1|same|
|motion.scriptSum|510.55|496.85|-13.7|32.7|4|0|same|
|motion.dd|0|0|0|0|0|0|same|
|motion.uploads|91.5|93.5|2|10.5|1|3|same|
|motion.uploadMP|0.093|0.096|0.002|0.011|1|3|same|
|motion.uploadMs|33.35|34.9|1.55|4.05|1|3|same|
|motion.realloc|0|0|0|0|0|0|same|
|motion.mips|92.5|95|2.5|10.5|1|3|same|
|motion.mipMP|15.818|16.245|0.428|1.795|1|3|same|
|motion.mipMs|0.85|1.55|0.7|0.6|0|4|loss|
|motion.draws|248.5|251.5|3|12.425|0|3|same|
|motion.drawMs|7.65|13.9|6.25|1.95|0|4|loss|
|motion.shadedMP|5.6|5.702|0.103|0.528|1|3|same|
|motion.shadedOffMP|0|0|0|0|0|0|same|
|motion.copies|248.5|251.5|3|12.425|0|3|same|
|motion.copyMP|5.6|5.702|0.103|0.528|1|3|same|
|motion.copyMs|72.1|47.4|-24.7|8.55|4|0|gain|
|motion.draw2d|0|0|0|0|0|0|same|
|motion.rects|271|272.5|1.5|13.55|0|4|same|
|motion.styles|26|26|0|1.3|0|0|same|
|motion.rangeRects|0|0|0|0|0|0|same|
|motion.resizes|0|0|0|0|0|0|same|
|motion.uniforms|0|0|0|0|0|0|same|
|motion.sync|0|0|0|0|0|0|same|
|motion.syncMs|0|0|0|0|0|0|same|
|input.seen|7.7|8.35|0.65|1.05|1|2|same|
|input.toDraw|19.25|16.8|-2.45|2.4|4|0|gain|
|input.toFrame|19.05|8.6|-10.45|2.25|4|0|gain|
|input.eventMax|60|52|-8|12|3|1|same|
|errors.gl|0|0|0|0|0|0|same|
|errors.console|0|0|0|0|0|0|same|
|downToCopy|20.15|17.9|-2.25|2.4|3|1|same|
|receivedToCopy|9|5.9|-3.1|0.6|4|0|gain|
|dispatchMs|2.3|6.45|4.15|0.9|0|4|loss|
|downToLastCopy|20.45|17.95|-2.5|2.55|3|1|same|
|downToCallback|23.65|22.05|-1.6|1.5|3|1|same|
|moveToCopy|33.45|32.975|-0.475|5.55|3|1|same|
|moveP95|44.375|42.348|-2.027|2.219|3|1|same|
|moveToLastCopy|33.525|33.05|-0.475|5.55|3|1|same|
|lastCopyP95|44.422|42.355|-2.067|2.221|3|1|same|
|glCopyCount|248.5|251.5|3|12.425|0|3|same|
|otherCopyCount|0|0|0|0|0|0|same|
|totalCopyCount|248.5|251.5|3|12.425|0|3|same|
|glCopyMs|72.1|25.95|-46.15|8.55|4|0|gain|
|otherCopyMs|0|0|0|0|0|0|same|
|totalCopyMs|72.1|47.4|-24.7|8.55|4|0|gain|
|glCopyMP|5.6|5.702|0.102|0.527|1|3|same|
|otherCopyMP|0|0|0|0|0|0|same|
|totalCopyMP|5.6|5.702|0.102|0.527|1|3|same|
|bitmapCount|0|251.5|251.5|0|0|4|loss|
|bitmapMP|0|43.007|43.007|0|0|4|loss|
|transferMs|0|20.1|20.1|0|0|4|loss|
|closeMs|0|1.75|1.75|0|0|4|loss|
|averageCopyUs|292.878|188.481|-104.397|28.741|4|0|gain|
|meanPixels|22532.768|22672.638|139.87|1126.638|1|3|same|
|pressProcessing|7|11|4|3|0|4|loss|
|pressDuration|24|28|4|1.2|1|2|same|
