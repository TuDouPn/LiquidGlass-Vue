# Carousel 配对中位数与判定

表中列出达到门槛的指标和主要用户体验指标。计数增减沿用脚本的机械判定。各目录 ab.json 含完整结果。

## [bend](bend/ab.json)

|指标|A|B|B − A|门槛|B 增加轮数|判定|
|---|---:|---:|---:|---:|---:|---|
|load.fcp|998|1192|194|49.9|2|same|
|load.tbt|2157.5|2445|287.5|107.875|4|loss|
|load.dd|6|12|6|0.3|4|loss|
|load.uploads|8|11|3|0.4|4|loss|
|load.syncMs|34.55|70.15|35.6|3.15|4|loss|
|ctx.asked|1|2|1|0.05|4|loss|
|ctx.live|1|2|1|0.05|4|loss|
|idle.raf|86.816|37.023|-49.793|6.257|0|gain|
|idle.timer|0.332|0.664|0.332|0.017|4|loss|
|idle.draws|52.786|45.825|-6.962|2.639|0|gain|
|idle.copies|27.223|23.577|-3.646|1.361|0|gain|
|idle.scriptMs|423.092|363.807|-59.285|21.155|0|gain|
|motion.gapMedian|6.3|6.3|0|0.315|0|same|
|motion.gapP95|153.23|189.863|36.633|26.07|4|loss|
|motion.gapP99|186.054|239.855|53.801|17.958|4|loss|
|motion.gapMax|206.25|268.8|62.55|28.2|4|loss|
|motion.late|39|36|-3|1.95|0|same|
|motion.scriptMedian|0|0|0|0|0|same|
|motion.scriptP95|136.56|173.338|36.778|13.47|4|loss|
|motion.scriptMax|184.6|244.4|59.8|15.3|4|loss|
|motion.scriptSum|4996.65|5736.15|739.5|709.95|3|same|
|motion.uploadMs|62.65|60.85|-1.8|8.25|2|same|
|motion.mips|350.5|328|-22.5|17.525|0|gain|
|motion.mipMP|5.753|5.348|-0.405|0.345|0|gain|
|motion.drawMs|13.75|14.4|0.65|2.55|2|same|
|motion.copies|333.5|357.5|24|16.675|4|loss|
|motion.copyMs|226.85|241.85|15|11.343|4|loss|
|motion.draw2d|943|1763|820|112.5|4|loss|
|motion.resizes|387|753|366|36|4|loss|
|motion.sync|102.5|265.5|163|5.125|4|loss|
|motion.syncMs|80.45|141.4|60.95|7.5|4|loss|
|input.toDraw|109.45|75.8|-33.65|22.2|0|gain|
|input.toFrame|215.8|241.45|25.65|39.9|4|same|

## [plain](plain/ab.json)

|指标|A|B|B − A|门槛|B 增加轮数|判定|
|---|---:|---:|---:|---:|---:|---|
|load.fcp|1002|990|-12|144|2|same|
|load.tbt|2180|2125|-55|408|2|same|
|idle.timer|0.332|0.664|0.332|0.017|4|loss|
|motion.gapMedian|6.3|6.3|0|0.315|0|same|
|motion.gapP95|152.375|144.37|-8.005|19.68|1|same|
|motion.gapP99|186.75|182.044|-4.706|18.9|1|same|
|motion.gapMax|228.15|209.5|-18.65|37.5|0|same|
|motion.late|37.5|36|-1.5|4.5|1|same|
|motion.scriptMedian|0|0|0|0|0|same|
|motion.scriptP95|134.91|129.58|-5.33|10.245|1|same|
|motion.scriptMax|213.05|192.1|-20.95|27.6|1|same|
|motion.scriptSum|4971.95|4664.95|-307|438.3|1|same|
|motion.uploadMs|59.1|56.45|-2.65|6.75|2|same|
|motion.drawMs|13.55|11.2|-2.35|2.1|0|gain|
|input.toDraw|117.7|108.7|-9|23.55|2|same|
|input.toFrame|230.35|215.2|-15.15|35.1|1|same|

## [final](final/ab.json)

|指标|A|B|B − A|门槛|B 增加轮数|判定|
|---|---:|---:|---:|---:|---:|---|
|load.fcp|1030|998|-32|51.5|0|same|
|load.tbt|2139|2465.5|326.5|106.95|4|loss|
|load.dd|6|12|6|0.3|4|loss|
|load.uploads|8|11|3|0.4|4|loss|
|load.syncMs|33.2|69.05|35.85|3.6|4|loss|
|ctx.asked|1|2|1|0.05|4|loss|
|ctx.live|1|2|1|0.05|4|loss|
|idle.raf|89.263|41.831|-47.432|4.61|0|gain|
|idle.timer|0.332|0.665|0.333|0.017|4|loss|
|idle.draws|54.753|46.554|-8.199|4.062|0|gain|
|idle.copies|28.206|23.942|-4.264|2.031|0|gain|
|idle.scriptMs|419.921|349.279|-70.642|66.425|0|gain|
|motion.gapMedian|6.3|6.3|0|0.315|0|same|
|motion.gapP95|149.725|162.512|12.787|31.92|3|same|
|motion.gapP99|186.329|193.428|7.099|9.924|3|same|
|motion.gapMax|218.8|231.35|12.55|56.1|4|same|
|motion.late|38.5|37.5|-1|1.925|2|same|
|motion.scriptMedian|0|0|0|0|0|same|
|motion.scriptP95|138.09|144.637|6.547|16.62|3|same|
|motion.scriptMax|188.9|208.05|19.15|36.3|3|same|
|motion.scriptSum|4973.2|5070.5|97.3|248.66|3|same|
|motion.uploadMs|59.65|60.2|0.55|4.35|3|same|
|motion.drawMs|12.5|15.4|2.9|1.5|3|same|
|motion.draw2d|960|1223|263|99|4|loss|
|motion.rects|9136.5|8190|-946.5|606|0|gain|
|motion.styles|7799.5|6592|-1207.5|651|0|gain|
|motion.sync|103.5|264.5|161|7.5|4|loss|
|motion.syncMs|76.9|123.35|46.45|11.4|4|loss|
|input.toDraw|103.25|82.65|-20.6|30.15|0|same|
|input.toFrame|211.05|226.1|15.05|65.7|3|same|

## [result/bend](result/bend/ab.json)

|指标|A|B|B − A|门槛|B 增加轮数|判定|
|---|---:|---:|---:|---:|---:|---|
|load.fcp|1004|1022|18|174|3|same|
|load.tbt|1944|2273.5|329.5|97.2|3|same|
|load.dd|6|12|6|0.3|4|loss|
|load.uploads|8|11|3|0.4|4|loss|
|load.syncMs|34.35|73.3|38.95|3.6|4|loss|
|ctx.asked|1|2|1|0.05|4|loss|
|ctx.live|1|2|1|0.05|4|loss|
|idle.raf|76.793|35.672|-41.121|6.765|0|gain|
|idle.draws|58.601|52.031|-6.57|2.93|0|gain|
|idle.copies|30.047|26.678|-3.368|1.502|0|gain|
|idle.scriptMs|359.754|306.498|-53.256|47.415|0|gain|
|motion.gapMedian|6.3|6.3|0|0.315|0|same|
|motion.gapP95|128.1|134.377|6.278|18.6|2|same|
|motion.gapP99|157.702|164.553|6.851|34.611|2|same|
|motion.gapMax|187.55|200.1|12.55|46.65|2|same|
|motion.late|36.5|36.5|0|1.825|2|same|
|motion.scriptMedian|0|0|0|0|0|same|
|motion.scriptP95|110.608|107.118|-3.49|12.113|2|same|
|motion.scriptMax|168.85|172.25|3.4|21.15|2|same|
|motion.scriptSum|4079.5|4129.15|49.65|494.85|2|same|
|motion.uploadMs|47.4|50.05|2.65|6|4|same|
|motion.drawMs|12.2|13.8|1.6|1.05|3|same|
|motion.shadedMP|14.62|16.97|2.35|1.562|4|loss|
|motion.copies|330.5|415.5|85|22.5|4|loss|
|motion.copyMP|14.62|16.97|2.35|1.562|4|loss|
|motion.copyMs|201.95|251.8|49.85|35.4|4|loss|
|motion.draw2d|867|1193.5|326.5|97.5|4|loss|
|motion.styles|7114|6461.5|-652.5|627|0|gain|
|motion.resizes|350|384|34|27|4|loss|
|motion.uniforms|2020|2665|645|432|4|loss|
|motion.sync|86|277.5|191.5|10.5|4|loss|
|motion.syncMs|60.05|113.35|53.3|7.95|4|loss|
|input.toDraw|97.75|69.95|-27.8|14.85|0|gain|
|input.toFrame|197.55|48.1|-149.45|15.75|0|gain|

## [result/plain](result/plain/ab.json)

|指标|A|B|B − A|门槛|B 增加轮数|判定|
|---|---:|---:|---:|---:|---:|---|
|load.fcp|926|988|62|54|3|same|
|load.tbt|1961.5|2790.5|829|208.5|4|loss|
|motion.gapMedian|6.3|6.3|0|0.315|0|same|
|motion.gapP95|123.4|121.29|-2.11|14.115|2|same|
|motion.gapP99|158.685|158.879|0.194|11.775|2|same|
|motion.gapMax|193.7|190.65|-3.05|9.685|2|same|
|motion.late|36|38|2|1.8|3|same|
|motion.scriptMedian|0|0|0|0|0|same|
|motion.scriptP95|111.222|106.47|-4.752|10.493|1|same|
|motion.scriptMax|162.6|162.1|-0.5|11.1|2|same|
|motion.scriptSum|4032.2|4067.6|35.4|201.61|2|same|
|motion.uploadMs|49.05|45.5|-3.55|8.4|1|same|
|motion.mips|345|364.5|19.5|17.25|4|loss|
|motion.drawMs|12.05|13.9|1.85|2.7|3|same|
|motion.shadedMP|15.125|16.14|1.015|0.756|4|loss|
|motion.copyMP|15.125|16.14|1.015|0.756|4|loss|
|input.toDraw|89.45|101.1|11.65|16.5|3|same|
|input.toFrame|184.2|185.75|1.55|31.5|2|same|
