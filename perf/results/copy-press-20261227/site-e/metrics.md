# SITE-E · 四轮数据

[构建清单](builds.json)

单位为 ms。MP 为百万像素，Us 为微秒。次数一律按数值升降判断，需结合总工作量解读。

## site

[基础统计](site.json) · [复制统计](site-extra.json)

|原始样本|GL 次数|其他次数|位图生成|GL 到 2D|位图关闭|其他复制|合计|单次 µs|按下到复制|帧时间戳|回调实际执行|事件派发|
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
|[site-0a](site-0a.json.gz)|264|0|0|73.7|0|0|73.7|279.167|18.1|19.4|22.4|2.2|
|[site-0b](site-0b.json.gz)|253|0|0|33.7|0|0|33.7|133.202|19|11.2|25.8|6.3|
|[site-1b](site-1b.json.gz)|249|0|0|37.5|0|0|37.5|150.602|19.9|9.8|24.5|7.7|
|[site-1a](site-1a.json.gz)|250|0|0|74.4|0|0|74.4|297.6|23.8|24|27.5|2.9|
|[site-2a](site-2a.json.gz)|261|0|0|74.4|0|0|74.4|285.057|23|21.1|26.6|1.5|
|[site-2b](site-2b.json.gz)|250|0|0|38.5|0|0|38.5|154|17.9|7.6|24.5|8|
|[site-3b](site-3b.json.gz)|260|0|0|35.5|0|0|35.5|136.538|16.7|10.7|20.9|6.1|
|[site-3a](site-3a.json.gz)|257|0|0|75.3|0|0|75.3|292.996|18.2|14.7|21.1|2.6|

|指标|A|候选|差值|门槛|下降轮数|上升轮数|判定|
|---|---:|---:|---:|---:|---:|---:|---|
|load.fcp|796|724|-72|39.8|3|0|same|
|load.lcp|1478|1404|-74|73.9|3|1|same|
|load.cls|0|0|0|0|0|0|same|
|load.tbt|170.5|195|24.5|21|1|3|same|
|load.longest|531.5|526.5|-5|26.575|2|2|same|
|load.firstGlass|3556.7|3482.7|-74|177.835|3|1|same|
|load.shaderMs|1.9|1.75|-0.15|0.15|2|1|same|
|load.compileToGlass|1894.3|1862.6|-31.7|94.715|3|1|same|
|load.dd|0|0|0|0|0|0|same|
|load.uploads|4|4|0|0.2|0|0|same|
|load.draws|1|1|0|0.05|0|0|same|
|load.sync|17|18|1|0.85|0|3|same|
|load.syncMs|1.6|1.9|0.3|0.6|2|2|same|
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
|motion.frames|437|431.5|-5.5|21.85|3|1|same|
|motion.gapMedian|6.3|6.3|0|0.315|0|0|same|
|motion.gapP95|16.23|18.685|2.455|7.41|2|2|same|
|motion.gapP99|25.033|25|-0.033|1.252|1|2|same|
|motion.gapMax|37.5|34.4|-3.1|1.875|3|1|same|
|motion.late|4|4.5|0.5|4.5|1|1|same|
|motion.scriptMedian|1.15|0.9|-0.25|0.15|4|0|gain|
|motion.scriptP95|3.915|3.355|-0.56|0.832|3|1|same|
|motion.scriptMax|8.1|7.45|-0.65|2.25|3|1|same|
|motion.scriptSum|520.95|450.8|-70.15|26.048|4|0|gain|
|motion.dd|0|0|0|0|0|0|same|
|motion.uploads|101|93|-8|13.5|3|1|same|
|motion.uploadMP|0.102|0.095|-0.007|0.013|3|1|same|
|motion.uploadMs|34.05|33.9|-0.15|2.25|2|2|same|
|motion.realloc|0|0|0|0|0|0|same|
|motion.mips|102|94|-8|13.5|3|1|same|
|motion.mipMP|17.442|16.074|-1.368|2.309|3|1|same|
|motion.mipMs|1.1|1.1|0|0.45|3|1|same|
|motion.draws|259|251.5|-7.5|12.95|3|1|same|
|motion.drawMs|8.25|7.9|-0.35|1.35|2|2|same|
|motion.shadedMP|6.064|5.718|-0.346|0.496|3|1|same|
|motion.shadedOffMP|0|0|0|0|0|0|same|
|motion.copies|259|251.5|-7.5|12.95|3|1|same|
|motion.copyMP|6.064|5.718|-0.346|0.496|3|1|same|
|motion.copyMs|74.4|36.5|-37.9|3.72|4|0|gain|
|motion.draw2d|0|0|0|0|0|0|same|
|motion.rects|282|273.5|-8.5|14.1|3|1|same|
|motion.styles|26|26|0|1.3|0|0|same|
|motion.rangeRects|0|0|0|0|0|0|same|
|motion.resizes|0|0|0|0|0|0|same|
|motion.uniforms|0|0|0|0|0|0|same|
|motion.sync|0|0|0|0|0|0|same|
|motion.syncMs|0|0|0|0|0|0|same|
|input.seen|8.75|10|1.25|4.35|2|2|same|
|input.toDraw|19.15|17.55|-1.6|6.75|3|1|same|
|input.toFrame|20.25|10.25|-10|6.9|4|0|gain|
|input.eventMax|56|56|0|2.8|1|1|same|
|errors.gl|0|0|0|0|0|0|same|
|errors.console|0|0|0|0|0|0|same|
|downToCopy|20.6|18.45|-2.15|7.35|3|1|same|
|receivedToCopy|9.1|6.4|-2.7|2.85|4|0|same|
|dispatchMs|2.4|7|4.6|1.05|0|4|loss|
|downToLastCopy|20.7|18.75|-1.95|7.35|3|1|same|
|downToCallback|24.5|24.5|0|7.65|3|1|same|
|moveToCopy|31.85|29.075|-2.775|3.375|3|1|same|
|moveP95|43.058|40.777|-2.28|4.913|3|1|same|
|moveToLastCopy|31.925|29.075|-2.85|3.3|3|1|same|
|lastCopyP95|43.2|40.777|-2.422|4.785|3|1|same|
|glCopyCount|259|251.5|-7.5|12.95|3|1|same|
|otherCopyCount|0|0|0|0|0|0|same|
|totalCopyCount|259|251.5|-7.5|12.95|3|1|same|
|glCopyMs|74.4|36.5|-37.9|3.72|4|0|gain|
|otherCopyMs|0|0|0|0|0|0|same|
|totalCopyMs|74.4|36.5|-37.9|3.72|4|0|gain|
|glCopyMP|6.064|5.718|-0.346|0.496|3|1|same|
|otherCopyMP|0|0|0|0|0|0|same|
|totalCopyMP|6.064|5.718|-0.346|0.496|3|1|same|
|bitmapCount|0|0|0|0|0|0|same|
|bitmapMP|0|0|0|0|0|0|same|
|transferMs|0|0|0|0|0|0|same|
|closeMs|0|0|0|0|0|0|same|
|averageCopyUs|289.027|143.57|-145.456|18.814|4|0|gain|
|meanPixels|23411.751|22737.124|-674.627|1170.588|3|1|same|
|pressProcessing|6.5|10.5|4|1.5|0|4|loss|
|pressDuration|24|32|8|1.2|0|3|same|
