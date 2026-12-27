# F 逐项结果

[构建清单](builds.json) · [代码差异](changes.patch)

时间单位 ms。表内 ↑ 轮数为候选值高于基线的配对数。方向按数值计算，需结合指标解读。

## many

[计时](many.json) · [合计](many-extra.json)

|样本|FCP|加载阻塞|首个玻璃|加载 GL 绘制|加载同伴复制|交互 GL 绘制|交互 mip 次数|两种复制合计|复制耗时|
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
|[many-0a](many-0a.json.gz)|740|36|855.9|8|0|1406|450|1406|538.8|
|[many-0b](many-0b.json.gz)|800|31|932.5|1|7|1449|60|1455|538.4|
|[many-1b](many-1b.json.gz)|692|41|827.2|1|7|1471|64|1477|544.4|
|[many-1a](many-1a.json.gz)|784|38|908|8|0|1475|458|1475|550.6|
|[many-2a](many-2a.json.gz)|752|37|876.4|8|0|1501|450|1501|551.7|
|[many-2b](many-2b.json.gz)|688|26|807.2|1|7|1416|61|1422|551.2|
|[many-3b](many-3b.json.gz)|716|19|833.7|1|7|1462|60|1468|551.8|
|[many-3a](many-3a.json.gz)|752|38|875.3|8|0|1292|441|1292|527|

|指标|基线|候选|差值|门槛|↑ 轮数|↓ 轮数|判定|
|---|---:|---:|---:|---:|---:|---:|---|
|load.fcp|752|704|-48|37.6|1|3|same|
|load.lcp|752|704|-48|37.6|1|3|same|
|load.cls|0|0|0|0|0|0|same|
|load.tbt|37.5|28.5|-9|1.875|1|3|same|
|load.longest|532|520.5|-11.5|26.6|2|2|same|
|load.firstGlass|875.85|830.45|-45.4|43.792|1|3|same|
|load.shaderMs|3.1|2.95|-0.15|0.45|1|2|same|
|load.compileToGlass|115.4|115.45|0.05|5.77|2|2|same|
|load.dd|0|0|0|0|0|0|same|
|load.uploads|9|2|-7|0.45|0|4|gain|
|load.draws|8|1|-7|0.4|0|4|gain|
|load.sync|20|19|-1|1|0|3|same|
|load.syncMs|3|3.1|0.1|0.45|3|1|same|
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
|motion.frames|796|800|4|39.8|3|1|same|
|motion.gapMedian|6.3|6.3|0|0.315|0|0|same|
|motion.gapP95|12.905|12.55|-0.355|0.915|0|3|same|
|motion.gapP99|62.752|62.767|0.015|3.138|1|3|same|
|motion.gapMax|106.3|103.25|-3.05|9.3|2|2|same|
|motion.late|22.5|22|-0.5|1.5|0|3|same|
|motion.scriptMedian|0|0|0|0|0|0|same|
|motion.scriptP95|12.165|9.03|-3.135|0.945|0|4|gain|
|motion.scriptMax|39.8|32.65|-7.15|4.5|0|4|gain|
|motion.scriptSum|1653.35|1512.4|-140.95|82.668|0|4|gain|
|motion.dd|0|0|0|0|0|0|same|
|motion.uploads|448|59.5|-388.5|22.4|0|4|gain|
|motion.uploadMP|0.436|0.058|-0.379|0.022|0|4|gain|
|motion.uploadMs|138.55|29.5|-109.05|6.928|0|4|gain|
|motion.realloc|0|0|0|0|0|0|same|
|motion.mips|450|60.5|-389.5|22.5|0|4|gain|
|motion.mipMP|30.983|4.165|-26.818|1.549|0|4|gain|
|motion.mipMs|3.3|0.75|-2.55|0.75|0|4|gain|
|motion.draws|1440.5|1455.5|15|142.5|2|2|same|
|motion.drawMs|19.65|20|0.35|3.9|2|2|same|
|motion.shadedMP|11.505|11.652|0.147|0.945|3|1|same|
|motion.shadedOffMP|0|0|0|0|0|0|same|
|motion.copies|1440.5|1455.5|15|142.5|2|2|same|
|motion.copyMP|11.505|11.652|0.147|0.945|3|1|same|
|motion.copyMs|544.7|547.6|2.9|27.235|1|3|same|
|motion.draw2d|0|6|6|0|4|0|loss|
|motion.rects|1463|1483|20|144|2|1|same|
|motion.styles|173|173|0|8.65|0|0|same|
|motion.rangeRects|0|0|0|0|0|0|same|
|motion.resizes|0|0|0|0|0|0|same|
|motion.uniforms|0|0|0|0|0|0|same|
|motion.sync|0|0|0|0|0|0|same|
|motion.syncMs|0|0|0|0|0|0|same|
|input.seen|8.25|11.4|3.15|4.2|3|1|same|
|input.toDraw|19.75|22.75|3|5.55|2|2|same|
|input.toFrame|20.75|22.5|1.75|3|3|1|same|
|input.eventMax|96|96|0|12|2|1|same|
|errors.gl|0|0|0|0|0|0|same|
|errors.console|0|0|0|0|0|0|same|
|downToCopy|20.75|24.2|3.45|5.55|2|2|same|
|moveToCopy|94.5|71.175|-23.325|5.1|0|4|gain|
|moveP95|184.585|160.515|-24.07|9.229|0|4|gain|
|moveToCapture|44.9|40.775|-4.125|6.525|2|2|same|
|captureToCopy|48.225|34.925|-13.3|5.7|0|4|gain|
|activeP95|60.808|59.45|-1.358|5.048|2|2|same|
|targetCopies|184|187.5|3.5|16.5|3|1|same|
|targetMP|3.684|3.797|0.113|0.184|4|0|same|
|targetCopyMs|73.7|62.65|-11.05|3.685|0|4|gain|
|targetPxEach|14406|14406|0|720.3|1|0|same|
|targetMeanPx|20025.158|20222.737|197.579|1001.258|2|2|same|
|overlap|37.5|28.5|-9|1.875|1|3|same|
|load.allCopies|8|8|0|0.4|0|0|same|
|load.allCopyMs|5.05|2.75|-2.3|0.3|0|4|gain|
|load.allCopyMP|0.551|0.551|0|0.028|0|0|same|
|load.rawCopies|8|1|-7|0.4|0|4|gain|
|load.peerCopies|0|7|7|0|4|0|loss|
|load.rafMs|70.3|56.8|-13.5|3.515|0|4|gain|
|load.mips|8|1|-7|0.4|0|4|gain|
|motion.allCopies|1440.5|1461.5|21|142.5|3|1|same|
|motion.allCopyMs|544.7|547.8|3.1|27.235|1|3|same|
|motion.allCopyMP|11.505|11.689|0.184|0.945|3|1|same|
|motion.rawCopies|1440.5|1455.5|15|142.5|2|2|same|
|motion.peerCopies|0|6|6|0|4|0|loss|
|motion.rafMs|1653.35|1512.4|-140.95|82.668|0|4|gain|

## one

[计时](one.json) · [合计](one-extra.json)

|样本|FCP|加载阻塞|首个玻璃|加载 GL 绘制|加载同伴复制|交互 GL 绘制|交互 mip 次数|两种复制合计|复制耗时|
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
|[one-0a](one-0a.json.gz)|676|57|799.3|8|0|1666|91|1666|593.6|
|[one-0b](one-0b.json.gz)|756|18|875.8|1|7|1391|86|1397|563.9|
|[one-1b](one-1b.json.gz)|792|21|905.8|1|7|1362|94|1368|577.1|
|[one-1a](one-1a.json.gz)|720|36|839.5|8|0|1469|85|1469|588.3|
|[one-2a](one-2a.json.gz)|724|56|841.4|8|0|1439|83|1439|592.1|
|[one-2b](one-2b.json.gz)|704|30|826.9|1|7|1348|87|1354|568.2|
|[one-3b](one-3b.json.gz)|780|14|901.7|1|7|1508|91|1514|546|
|[one-3a](one-3a.json.gz)|728|45|856.5|8|0|1519|90|1519|602|

|指标|基线|候选|差值|门槛|↑ 轮数|↓ 轮数|判定|
|---|---:|---:|---:|---:|---:|---:|---|
|load.fcp|722|768|46|36.1|3|1|same|
|load.lcp|722|768|46|36.1|3|1|same|
|load.cls|0|0|0|0|0|0|same|
|load.tbt|50.5|19.5|-31|18|0|4|gain|
|load.longest|507.5|548.5|41|37.5|4|0|loss|
|load.firstGlass|840.45|888.75|48.3|42.023|3|1|same|
|load.shaderMs|2.65|2.9|0.25|0.75|2|2|same|
|load.compileToGlass|115|112.95|-2.05|9|1|3|same|
|load.dd|0|0|0|0|0|0|same|
|load.uploads|9|2|-7|0.45|0|4|gain|
|load.draws|8|1|-7|0.4|0|4|gain|
|load.sync|19.5|19.5|0|1.5|1|1|same|
|load.syncMs|2.35|3.1|0.75|0.3|3|1|same|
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
|motion.frames|820.5|815|-5.5|41.025|1|3|same|
|motion.gapMedian|6.3|6.3|0|0.315|0|0|same|
|motion.gapP95|12.5|12.55|0.05|0.625|2|0|same|
|motion.gapP99|28.234|31.281|3.047|9.3|2|2|same|
|motion.gapMax|37.6|43.75|6.15|1.88|3|1|same|
|motion.late|12.5|13|0.5|6|1|3|same|
|motion.scriptMedian|0|0|0|0|0|0|same|
|motion.scriptP95|8.14|8.9|0.76|0.407|3|1|same|
|motion.scriptMax|18.5|24.1|5.6|3|3|1|same|
|motion.scriptSum|1360.05|1413.3|53.25|68.002|3|1|same|
|motion.dd|0|0|0|0|0|0|same|
|motion.uploads|86.5|88|1.5|9|3|1|same|
|motion.uploadMP|0.083|0.152|0.069|0.007|4|0|loss|
|motion.uploadMs|40.7|39.45|-1.25|4.5|1|3|same|
|motion.realloc|0|1|1|0|4|0|loss|
|motion.mips|87.5|89|1.5|9|3|1|same|
|motion.mipMP|6.024|6.127|0.103|0.62|3|1|same|
|motion.mipMs|1.4|1.25|-0.15|0.6|0|4|same|
|motion.draws|1494|1376.5|-117.5|120|0|4|same|
|motion.drawMs|20.35|22.65|2.3|3.15|3|1|same|
|motion.shadedMP|12.67|12.089|-0.581|1.071|0|4|same|
|motion.shadedOffMP|0|0|0|0|0|0|same|
|motion.copies|1494|1376.5|-117.5|120|0|4|same|
|motion.copyMP|12.67|12.089|-0.581|1.071|0|4|same|
|motion.copyMs|592.85|565.5|-27.35|29.643|0|4|same|
|motion.draw2d|0|6|6|0|4|0|loss|
|motion.rects|1535|1425.5|-109.5|124.5|1|3|same|
|motion.styles|26|26|0|1.3|0|0|same|
|motion.rangeRects|0|0|0|0|0|0|same|
|motion.resizes|0|2|2|0|4|0|loss|
|motion.uniforms|0|0|0|0|0|0|same|
|motion.sync|0|0|0|0|0|0|same|
|motion.syncMs|0|0|0|0|0|0|same|
|input.seen|8.5|8.95|0.45|2.85|2|2|same|
|input.toDraw|20.15|19.85|-0.3|1.8|2|2|same|
|input.toFrame|21.4|21.25|-0.15|3|2|2|same|
|input.eventMax|48|56|8|12|2|1|same|
|errors.gl|0|0|0|0|0|0|same|
|errors.console|0|0|0|0|0|0|same|
|allReady|880.25|899.9|19.65|44.013|3|1|same|
|presentationSpread|39.6|11.05|-28.55|11.55|0|4|gain|
|downToCopy|21|20.65|-0.35|2.4|2|2|same|
|moveToCopy|32.525|32|-0.525|1.875|1|3|same|
|moveP95|45.023|50.325|5.302|5.692|4|0|same|
|moveToLastCopy|40.85|40.275|-0.575|4.5|1|3|same|
|lastCopyP95|55.902|63.155|7.253|4.29|4|0|loss|
|overlap|50.5|19.5|-31|18|0|4|gain|
|load.allCopies|8|8|0|0.4|0|0|same|
|load.allCopyMs|5.95|2.2|-3.75|2.25|0|4|gain|
|load.allCopyMP|0.551|0.551|0|0.028|0|0|same|
|load.rawCopies|8|1|-7|0.4|0|4|gain|
|load.peerCopies|0|7|7|0|4|0|loss|
|load.rafMs|78.45|52.2|-26.25|17.1|0|4|gain|
|load.mips|8|1|-7|0.4|0|4|gain|
|motion.allCopies|1494|1382.5|-111.5|120|0|4|same|
|motion.allCopyMs|592.85|566.05|-26.8|29.643|0|4|same|
|motion.allCopyMP|12.67|12.126|-0.544|1.071|0|4|same|
|motion.rawCopies|1494|1376.5|-117.5|120|0|4|same|
|motion.peerCopies|0|6|6|0|4|0|loss|
|motion.rafMs|1360.05|1413.3|53.25|68.003|3|1|same|
