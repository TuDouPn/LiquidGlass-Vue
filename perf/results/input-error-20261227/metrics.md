# GlassInput 测量明细

列出所有过门槛的指标及部分未过门槛的交互指标。数值取四轮中位数。gain 表示数值减小，loss 表示数值增大，same 表示未过门槛。

## [normal](normal/ab.json)

|指标|A|B|差值|门槛|B 增加轮数|判定|
|---|---:|---:|---:|---:|---:|---|
|load.fcp|966|980|14|48.3|2|same|
|load.tbt|1044|1187|143|216|3|same|
|load.firstGlass|3597.3|3565.4|-31.9|748.05|2|same|
|motion.gapMedian|6.3|6.3|0|0.315|0|same|
|motion.gapP95|18.725|18.8|0.075|0.936|4|same|
|motion.gapP99|34.448|37.407|2.959|9.155|3|same|
|motion.gapMax|62.45|68.75|6.3|3.123|3|same|
|motion.late|9|9.5|0.5|1.5|2|same|
|motion.scriptMedian|2.45|2.55|0.1|0.15|4|same|
|motion.scriptP95|6.827|8.258|1.43|1.103|4|loss|
|motion.scriptMax|32.1|36.1|4|3.3|3|same|
|motion.scriptSum|1220.05|1252.1|32.05|61.002|4|same|
|motion.uploads|18.5|18.5|0|3|2|same|
|motion.draws|348.5|340.5|-8|40.5|1|same|
|motion.rects|1771.5|1735|-36.5|339|2|same|
|motion.styles|1644|1678.5|34.5|180|3|same|
|motion.uniforms|741.5|700|-41.5|64.5|1|same|
|input.seen|10.2|9.15|-1.05|4.35|1|same|
|input.toDraw|57.4|62.55|5.15|10.2|3|same|
|input.toFrame|58.55|62|3.45|7.65|3|same|
|input.eventMax|84|96|12|12|3|same|

## [errors](errors/ab.json)

|指标|A|B|差值|门槛|B 增加轮数|判定|
|---|---:|---:|---:|---:|---:|---|
|load.fcp|934|944|10|288|2|same|
|load.tbt|959|1171|212|519|2|same|
|load.firstGlass|3426.7|3942.3|515.6|633.6|3|same|
|motion.gapMedian|6.3|6.3|0|0.315|0|same|
|motion.gapP95|18.8|24.877|6.077|0.94|4|loss|
|motion.gapP99|51.637|70.626|18.989|11.421|4|loss|
|motion.gapMax|240.75|171.9|-68.85|37.2|1|same|
|motion.late|23.5|26.5|3|7.5|3|same|
|motion.scriptMedian|2.35|2.2|-0.15|0.15|0|same|
|motion.scriptP95|7.265|7.867|0.602|0.953|3|same|
|motion.scriptMax|193.85|66.45|-127.4|36.6|0|gain|
|motion.scriptSum|2534.85|2338.4|-196.45|126.743|0|gain|
|motion.uploads|15|16.5|1.5|0.75|3|same|
|motion.draws|765|732|-33|67.5|1|same|
|motion.copyMs|339.5|318.3|-21.2|16.975|0|gain|
|motion.rects|1896|1885.5|-10.5|138|1|same|
|motion.styles|1306.5|1248|-58.5|121.5|1|same|
|motion.uniforms|2269|2225.5|-43.5|142.5|3|same|
|input.seen|9.05|9.2|0.15|6.3|2|same|
|input.toDraw|28.85|32.65|3.8|9.45|3|same|
|input.toFrame|33.35|38|4.65|6.45|4|same|
|input.eventMax|232|240|8|312|3|same|

## [final](final/ab.json)

|指标|A|B|差值|门槛|B 增加轮数|判定|
|---|---:|---:|---:|---:|---:|---|
|load.fcp|968|906|-62|60|1|same|
|load.tbt|1160.5|1089.5|-71|253.5|2|same|
|load.firstGlass|3479.85|3268.8|-211.05|756.45|2|same|
|motion.gapMedian|6.3|6.3|0|0.315|0|same|
|motion.gapP95|18.8|18.8|0|0.94|1|same|
|motion.gapP99|37.45|34.858|-2.593|1.873|2|same|
|motion.gapMax|68.7|65.6|-3.1|9.45|2|same|
|motion.late|9|8|-1|7.5|2|same|
|motion.scriptMedian|2.4|2.5|0.1|0.12|2|same|
|motion.scriptP95|6.893|7.235|0.343|1.665|2|same|
|motion.scriptMax|33.55|33.1|-0.45|2.85|0|same|
|motion.scriptSum|1223.45|1239.6|16.15|61.172|3|same|
|motion.uploads|18.5|19.5|1|1.5|2|same|
|motion.uploadMs|6.6|7.25|0.65|0.33|4|loss|
|motion.mipMs|0.85|2|1.15|0.15|4|loss|
|motion.draws|301|352|51|93|2|same|
|motion.rects|1738.5|1826.5|88|106.5|3|same|
|motion.styles|1729.5|1651.5|-78|135|1|same|
|motion.uniforms|694|745.5|51.5|147|3|same|
|input.seen|13.55|8.45|-5.1|1.2|1|same|
|input.toDraw|62.1|53.3|-8.8|3.105|1|same|
|input.toFrame|61.7|54.5|-7.2|3.085|1|same|
|input.eventMax|84|84|0|12|2|same|

## [result/errors](result/errors/ab.json)

|指标|A|B|差值|门槛|B 增加轮数|判定|
|---|---:|---:|---:|---:|---:|---|
|load.fcp|994|996|2|72|2|same|
|load.tbt|1183.5|1136.5|-47|114|2|same|
|load.firstGlass|3511.55|3927.85|416.3|322.95|3|same|
|motion.gapMedian|6.3|6.3|0|0.315|0|same|
|motion.gapP95|18.953|18.8|-0.152|0.948|1|same|
|motion.gapP99|56.424|65.65|9.226|2.821|2|same|
|motion.gapMax|212.6|171.95|-40.65|150.3|1|same|
|motion.late|26|25|-1|1.5|1|same|
|motion.scriptMedian|2.4|2.35|-0.05|0.15|1|same|
|motion.scriptP95|7.75|7.843|0.093|0.388|3|same|
|motion.scriptMax|206.7|75.6|-131.1|280.95|1|same|
|motion.scriptSum|2535.35|2432.6|-102.75|185.4|1|same|
|motion.uploads|14|16.5|2.5|0.7|3|same|
|motion.draws|771.5|777|5.5|67.5|2|same|
|motion.rects|1855|1886.5|31.5|124.5|2|same|
|motion.styles|1285.5|1369.5|84|67.5|3|same|
|motion.uniforms|2287|2378.5|91.5|114.35|4|same|
|input.seen|11.9|9.1|-2.8|4.5|0|same|
|input.toDraw|33.7|29.05|-4.65|6.9|0|same|
|input.toFrame|40|33.15|-6.85|8.1|0|same|
|input.eventMax|128|200|72|24|4|loss|

## [result/normal](result/normal/ab.json)

|指标|A|B|差值|门槛|B 增加轮数|判定|
|---|---:|---:|---:|---:|---:|---|
|load.fcp|1124|964|-160|540|0|same|
|load.tbt|1503.5|1051.5|-452|1176|1|same|
|load.firstGlass|3944.9|3853.45|-91.45|603.45|1|same|
|motion.gapMedian|6.3|6.3|0|0.315|0|same|
|motion.gapP95|18.8|18.75|-0.05|0.94|0|same|
|motion.gapP99|34.777|31.347|-3.43|8.019|1|same|
|motion.gapMax|65.55|68.7|3.15|9.3|3|same|
|motion.late|9.5|7|-2.5|3|0|same|
|motion.scriptMedian|2.45|2.4|-0.05|0.15|0|same|
|motion.scriptP95|6.987|6.787|-0.2|1.23|3|same|
|motion.scriptMax|33.65|31.6|-2.05|1.683|1|same|
|motion.scriptSum|1216.55|1199.95|-16.6|60.828|0|same|
|motion.uploads|18.5|18|-0.5|1.5|1|same|
|motion.draws|377.5|322.5|-55|18.875|1|same|
|motion.rects|1797.5|1738|-59.5|94.5|2|same|
|motion.styles|1653|1750.5|97.5|171|3|same|
|motion.uniforms|765.5|702.5|-63|38.275|1|same|
|input.seen|9.3|10.5|1.2|2.7|2|same|
|input.toDraw|56.3|55.25|-1.05|7.05|3|same|
|input.toFrame|56.8|52.95|-3.85|7.65|2|same|
|input.eventMax|96|88|-8|4.8|1|same|
