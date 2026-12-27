# b 逐项指标

[构建清单](builds.json)

## solo

[计时结果](solo.json) · [补充统计](solo-extra.json)

|原始记录|移动事件|数值|移动至复制|捕获至复制|目标复制次数|目标复制 MP|生成次数|请求层 MP|GPU 生成耗时|
|---|---:|---|---:|---:|---:|---:|---:|---:|---:|
|[solo-0a](solo-0a.json.gz)|24|42 → 85|30.8|20.35|268|6.993|112|—|—|
|[solo-0b](solo-0b.json.gz)|24|42 → 85|31.65|18.85|280|7.405|123|—|—|
|[solo-1b](solo-1b.json.gz)|24|42 → 85|31.25|18.95|272|7.06|118|—|—|
|[solo-1a](solo-1a.json.gz)|24|42 → 85|32.05|20.5|276|7.378|118|—|—|
|[solo-2a](solo-2a.json.gz)|24|42 → 85|31.6|20.65|266|6.932|110|—|—|
|[solo-2b](solo-2b.json.gz)|24|42 → 85|30.9|19.6|271|7.013|117|—|—|
|[solo-3b](solo-3b.json.gz)|24|42 → 85|31.95|18.65|280|7.399|124|—|—|
|[solo-3a](solo-3a.json.gz)|24|42 → 85|32.15|19.85|271|7.18|117|—|—|

|指标|A|候选|差值|变化门槛|上升轮数|下降轮数|判定|
|---|---:|---:|---:|---:|---:|---:|---|
|load.fcp|666|650|-16|54|1|3|same|
|load.lcp|666|650|-16|54|1|3|same|
|load.cls|0|0|0|0|0|0|same|
|load.tbt|3.5|3|-0.5|3|0|3|same|
|load.longest|450|447.5|-2.5|36|3|1|same|
|load.firstGlass|794.65|779.3|-15.35|42.9|1|3|same|
|load.shaderMs|3.5|3.55|0.05|0.175|3|1|same|
|load.compileToGlass|120.25|116.95|-3.3|6.013|2|2|same|
|load.dd|0|0|0|0|0|0|same|
|load.uploads|2|2|0|0.1|0|0|same|
|load.draws|1|1|0|0.05|0|0|same|
|load.sync|20|20|0|1|2|2|same|
|load.syncMs|3.65|4.1|0.45|1.05|2|1|same|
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
|motion.frames|447.5|452|4.5|22.375|3|1|same|
|motion.gapMedian|6.3|6.3|0|0.315|0|0|same|
|motion.gapP95|12.49|12.45|-0.04|0.625|1|2|same|
|motion.gapP99|25.123|25.076|-0.047|1.256|0|3|same|
|motion.gapMax|40.6|37.55|-3.05|9.3|1|2|same|
|motion.late|7.5|5.5|-2|1.5|0|3|same|
|motion.scriptMedian|1.7|1.8|0.1|0.085|3|0|same|
|motion.scriptP95|4.67|4.795|0.125|0.698|3|1|same|
|motion.scriptMax|11.6|12|0.4|1.35|2|1|same|
|motion.scriptSum|752.4|762.9|10.5|37.62|3|1|same|
|motion.dd|0|0|0|0|0|0|same|
|motion.uploads|114.5|119.5|5|9|3|1|same|
|motion.uploadMP|0.115|0.119|0.005|0.009|3|1|same|
|motion.uploadMs|70.2|72.45|2.25|3.51|3|1|same|
|motion.realloc|0|0|0|0|0|0|same|
|motion.mips|114.5|120.5|6|9|3|0|same|
|motion.mipMP|19.58|20.605|1.026|1.539|3|0|same|
|motion.mipMs|2|1.8|-0.2|1.05|2|1|same|
|motion.draws|269.5|276|6.5|13.475|3|1|same|
|motion.drawMs|15.3|13.55|-1.75|1.95|1|3|same|
|motion.shadedMP|7.087|7.229|0.143|0.372|3|1|same|
|motion.shadedOffMP|0|0|0|0|0|0|same|
|motion.copies|269.5|276|6.5|13.475|3|1|same|
|motion.copyMP|7.087|7.229|0.143|0.372|3|1|same|
|motion.copyMs|124.35|126.45|2.1|6.218|3|1|same|
|motion.draw2d|0|0|0|0|0|0|same|
|motion.rects|292.5|298.5|6|14.625|3|1|same|
|motion.styles|26|26|0|1.3|0|0|same|
|motion.rangeRects|0|0|0|0|0|0|same|
|motion.resizes|0|0|0|0|0|0|same|
|motion.uniforms|0|0|0|0|0|0|same|
|motion.sync|0|0|0|0|0|0|same|
|motion.syncMs|0|0|0|0|0|0|same|
|input.seen|8.7|8.85|0.15|2.4|2|2|same|
|input.toDraw|21.15|20.6|-0.55|4.5|2|2|same|
|input.toFrame|20.65|20|-0.65|3|2|2|same|
|input.eventMax|56|52|-4|12|0|2|same|
|errors.gl|0|0|0|0|0|0|same|
|errors.console|0|0|0|0|0|0|same|
|downToCopy|22.65|22|-0.65|3.75|2|2|same|
|moveToCopy|31.825|31.45|-0.375|1.591|1|3|same|
|moveP95|43.278|42.34|-0.938|4.95|1|3|same|
|moveToCapture|11.925|12.275|0.35|1.95|3|1|same|
|captureToCopy|20.425|18.9|-1.525|1.021|0|4|gain|
|activeP95|24.945|18.8|-6.145|1.247|1|3|same|
|targetCopies|269.5|276|6.5|13.475|3|1|same|
|targetMP|7.087|7.23|0.143|0.372|3|1|same|
|targetCopyMs|140.6|141.2|0.6|11.1|3|1|same|
|targetPxEach|18113|17086.5|-1026.5|905.65|0|4|gain|
|targetMeanPx|26294.992|26191.686|-103.306|1314.75|1|3|same|
|targetAvgMs|0.52|0.509|-0.011|0.037|2|2|same|

## gpu

[计时结果](gpu.json) · [补充统计](gpu-extra.json)

|原始记录|移动事件|数值|移动至复制|捕获至复制|目标复制次数|目标复制 MP|生成次数|请求层 MP|GPU 生成耗时|
|---|---:|---|---:|---:|---:|---:|---:|---:|---:|
|[gpu-0a](gpu-0a.json.gz)|24|42 → 85|32.45|19.2|265|6.883|109|6.089|21.565|
|[gpu-0b](gpu-0b.json.gz)|24|42 → 85|29.9|18.85|265|6.753|111|4.815|9.761|
|[gpu-1b](gpu-1b.json.gz)|24|42 → 85|33|19.95|256|6.308|100|4.344|10.294|
|[gpu-1a](gpu-1a.json.gz)|24|42 → 85|33.5|20.45|256|6.468|101|5.642|11.708|
|[gpu-2a](gpu-2a.json.gz)|24|42 → 85|32.7|21.15|262|6.747|106|5.921|12.074|
|[gpu-2b](gpu-2b.json.gz)|24|42 → 85|31.85|18.65|261|6.55|104|4.493|9.932|
|[gpu-3b](gpu-3b.json.gz)|24|42 → 85|31.05|18.2|260|6.511|106|4.61|11.314|
|[gpu-3a](gpu-3a.json.gz)|24|42 → 85|30.9|18.4|268|7.012|111|6.2|8.747|

|指标|A|候选|差值|变化门槛|上升轮数|下降轮数|判定|
|---|---:|---:|---:|---:|---:|---:|---|
|load.fcp|652|642|-10|32.6|1|3|same|
|load.lcp|652|642|-10|32.6|1|3|same|
|load.cls|0|0|0|0|0|0|same|
|load.tbt|4|6|2|3|4|0|same|
|load.longest|456|456|0|33|1|3|same|
|load.firstGlass|786.2|777.1|-9.1|39.31|1|3|same|
|load.shaderMs|3.25|2.95|-0.3|0.45|1|3|same|
|load.compileToGlass|122.65|122.6|-0.05|11.7|2|2|same|
|load.dd|0|0|0|0|0|0|same|
|load.uploads|2|2|0|0.1|0|0|same|
|load.draws|1|1|0|0.05|0|0|same|
|load.sync|235.5|236|0.5|11.775|2|1|same|
|load.syncMs|20|20.45|0.45|4.95|2|2|same|
|ctx.asked|1|1|0|0.05|0|0|same|
|ctx.live|1|1|0|0.05|0|0|same|
|ctx.depth|0|0|0|0|0|0|same|
|idle.raf|160.137|161.044|0.908|8.007|3|1|same|
|idle.timer|0|0|0|0|0|0|same|
|idle.observer|0|0|0|0|0|0|same|
|idle.draws|0|0|0|0|0|0|same|
|idle.copies|0|0|0|0|0|0|same|
|idle.dd|0|0|0|0|0|0|same|
|idle.uploads|0|0|0|0|0|0|same|
|idle.scriptMs|42.906|44.659|1.753|2.145|3|1|same|
|motion.frames|442|437.5|-4.5|22.1|0|3|same|
|motion.gapMedian|6.3|6.3|0|0.315|0|0|same|
|motion.gapP95|12.6|12.6|0|0.63|0|0|same|
|motion.gapP99|27.24|25.05|-2.19|6.42|1|3|same|
|motion.gapMax|43.75|43.8|0.05|2.188|2|1|same|
|motion.late|9|5|-4|1.5|0|3|same|
|motion.scriptMedian|2.5|2.5|0|0.15|1|1|same|
|motion.scriptP95|7.265|7.38|0.115|1.012|2|2|same|
|motion.scriptMax|13.75|14.75|1|0.688|4|0|loss|
|motion.scriptSum|1056.9|1053.35|-3.55|52.845|2|1|same|
|motion.dd|0|0|0|0|0|0|same|
|motion.uploads|107.5|104|-3.5|7.5|1|3|same|
|motion.uploadMP|0.108|0.105|-0.004|0.006|1|3|same|
|motion.uploadMs|60.3|59.55|-0.75|3.3|2|2|same|
|motion.realloc|0|0|0|0|0|0|same|
|motion.mips|107.5|105|-2.5|7.5|1|3|same|
|motion.mipMP|18.383|17.955|-0.428|1.283|1|3|same|
|motion.mipMs|1.95|1.2|-0.75|1.35|2|2|same|
|motion.draws|263.5|260.5|-3|13.175|0|2|same|
|motion.drawMs|21.5|20.75|-0.75|1.5|2|2|same|
|motion.shadedMP|6.815|6.53|-0.284|0.398|0|4|same|
|motion.shadedOffMP|0|0|0|0|0|0|same|
|motion.copies|263.5|260.5|-3|13.175|0|2|same|
|motion.copyMP|6.815|6.53|-0.284|0.398|0|4|same|
|motion.copyMs|113.3|109.4|-3.9|5.665|1|3|same|
|motion.draw2d|0|0|0|0|0|0|same|
|motion.rects|286|282.5|-3.5|14.3|0|2|same|
|motion.styles|26|26|0|1.3|0|0|same|
|motion.rangeRects|0|0|0|0|0|0|same|
|motion.resizes|0|0|0|0|0|0|same|
|motion.uniforms|0|0|0|0|0|0|same|
|motion.sync|1961.5|1927.5|-34|98.075|1|3|same|
|motion.syncMs|221.05|222.55|1.5|11.053|2|2|same|
|input.seen|10.7|9.35|-1.35|2.55|1|3|same|
|input.toDraw|23.2|23.05|-0.15|1.16|1|3|same|
|input.toFrame|22.5|20.65|-1.85|3.75|1|3|same|
|input.eventMax|56|60|4|2.8|2|2|same|
|errors.gl|0|0|0|0|0|0|same|
|errors.console|0|0|0|0|0|0|same|
|downToCopy|24.7|24.55|-0.15|1.235|1|3|same|
|moveToCopy|32.575|31.45|-1.125|1.629|1|3|same|
|moveP95|44.962|48.165|3.203|2.303|3|1|same|
|moveToCapture|12.775|12.3|-0.475|1.95|2|2|same|
|captureToCopy|19.825|18.75|-1.075|2.925|0|4|same|
|activeP95|24.913|24.9|-0.013|1.246|1|2|same|
|targetCopies|263.5|260.5|-3|13.175|0|2|same|
|targetMP|6.815|6.531|-0.284|0.399|0|4|same|
|targetCopyMs|126.35|123.05|-3.3|7.65|1|3|same|
|targetPxEach|18054|16065|-1989|902.7|0|4|gain|
|targetMeanPx|25862.334|25070.472|-791.862|1293.117|0|4|same|
|drawArraysMs|2.367|2.39|0.023|0.118|3|1|same|
|drawArraysUs|9.035|9.106|0.071|0.452|3|1|same|
|generateMipmapMs|11.891|10.113|-1.778|4.992|1|3|same|
|generateMipmapUs|114.916|99.221|-15.695|55.69|1|3|same|
|texSubImage2DMs|1.917|1.243|-0.674|2.152|2|2|same|
|texSubImage2DUs|17.924|11.94|-5.984|18.801|2|2|same|
|levelMean|3|1.09|-1.91|0.15|0|4|gain|
|targetAvgMs|0.484|0.472|-0.011|0.024|1|3|same|
|requestedMipMP|6.005|4.551|-1.454|0.419|0|4|gain|
|gpuDrawMs|2.367|2.39|0.023|0.118|3|1|same|
|gpuMipMs|11.891|10.113|-1.778|4.992|1|3|same|
|gpuPatchMs|1.917|1.243|-0.674|2.152|2|2|same|
|gpuSum|15.461|14.042|-1.419|3.03|1|3|same|
