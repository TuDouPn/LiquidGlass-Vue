# d 逐项指标

[构建清单](builds.json)

## solo

[计时结果](solo.json) · [补充统计](solo-extra.json)

|原始记录|移动事件|数值|移动至复制|捕获至复制|目标复制次数|目标复制 MP|生成次数|请求层 MP|GPU 生成耗时|
|---|---:|---|---:|---:|---:|---:|---:|---:|---:|
|[solo-0a](solo-0a.json.gz)|24|42 → 85|33.35|20.9|278|7.459|119|—|—|
|[solo-0b](solo-0b.json.gz)|24|42 → 85|29.95|16.4|272|6.667|116|—|—|
|[solo-1b](solo-1b.json.gz)|24|42 → 85|29.45|17.45|270|6.583|117|—|—|
|[solo-1a](solo-1a.json.gz)|24|42 → 85|32.75|18.75|271|7.154|115|—|—|
|[solo-2a](solo-2a.json.gz)|24|42 → 85|30.6|19.35|277|7.401|117|—|—|
|[solo-2b](solo-2b.json.gz)|24|42 → 85|27.4|17|271|6.586|117|—|—|
|[solo-3b](solo-3b.json.gz)|24|42 → 85|27.7|17.2|273|6.647|117|—|—|
|[solo-3a](solo-3a.json.gz)|24|42 → 85|34.3|19.15|269|7.051|114|—|—|

|指标|A|候选|差值|变化门槛|上升轮数|下降轮数|判定|
|---|---:|---:|---:|---:|---:|---:|---|
|load.fcp|656|648|-8|42|1|3|same|
|load.lcp|656|648|-8|42|1|3|same|
|load.cls|0|0|0|0|0|0|same|
|load.tbt|4|5|1|1.5|3|0|same|
|load.longest|450.5|453|2.5|25.5|3|1|same|
|load.firstGlass|786.6|775.05|-11.55|45.9|1|3|same|
|load.shaderMs|3.45|3.25|-0.2|1.05|1|3|same|
|load.compileToGlass|116.95|119.15|2.2|5.848|3|1|same|
|load.dd|0|0|0|0|0|0|same|
|load.uploads|2|2|0|0.1|0|0|same|
|load.draws|1|1|0|0.05|0|0|same|
|load.sync|19.5|20|0.5|1.5|2|1|same|
|load.syncMs|3.6|3.8|0.2|1.95|2|2|same|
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
|motion.frames|451|449.5|-1.5|22.55|1|3|same|
|motion.gapMedian|6.3|6.3|0|0.315|0|0|same|
|motion.gapP95|12.482|12.527|0.045|0.624|3|0|same|
|motion.gapP99|25.15|25.1|-0.05|1.258|0|3|same|
|motion.gapMax|37.6|37.5|-0.1|1.88|1|2|same|
|motion.late|7.5|6|-1.5|3|0|3|same|
|motion.scriptMedian|1.75|1.7|-0.05|0.15|1|2|same|
|motion.scriptP95|4.783|4.62|-0.163|0.637|1|2|same|
|motion.scriptMax|11.8|8.55|-3.25|1.5|0|4|gain|
|motion.scriptSum|748.6|703.7|-44.9|48.15|0|4|same|
|motion.dd|0|0|0|0|0|0|same|
|motion.uploads|116|116|0|5.8|2|2|same|
|motion.uploadMP|0.116|0.116|0|0.006|2|2|same|
|motion.uploadMs|68.4|70.55|2.15|5.7|4|0|same|
|motion.realloc|0|0|0|0|0|0|same|
|motion.mips|116|117|1|5.8|2|1|same|
|motion.mipMP|19.836|20.007|0.171|0.992|2|1|same|
|motion.mipMs|1.8|2.35|0.55|1.05|3|1|same|
|motion.draws|274|271.5|-2.5|13.7|1|3|same|
|motion.drawMs|14.7|15.8|1.1|3|2|2|same|
|motion.shadedMP|7.277|6.617|-0.661|0.457|0|4|gain|
|motion.shadedOffMP|0|0|0|0|0|0|same|
|motion.copies|274|271.5|-2.5|13.7|1|3|same|
|motion.copyMP|7.277|6.617|-0.661|0.457|0|4|gain|
|motion.copyMs|126.85|124.65|-2.2|9.75|2|2|same|
|motion.draw2d|0|0|0|0|0|0|same|
|motion.rects|295.5|293.5|-2|14.775|1|2|same|
|motion.styles|26|26|0|1.3|0|0|same|
|motion.rangeRects|0|0|0|0|0|0|same|
|motion.resizes|0|0|0|0|0|0|same|
|motion.uniforms|0|0|0|0|0|0|same|
|motion.sync|0|0|0|0|0|0|same|
|motion.syncMs|0|0|0|0|0|0|same|
|input.seen|9.5|7.7|-1.8|3.75|1|3|same|
|input.toDraw|21.45|20.7|-0.75|3.9|1|3|same|
|input.toFrame|21.3|19.45|-1.85|3.6|1|3|same|
|input.eventMax|52|56|4|12|2|1|same|
|errors.gl|0|0|0|0|0|0|same|
|errors.console|0|0|0|0|0|0|same|
|downToCopy|23.15|22.2|-0.95|3.75|1|3|same|
|moveToCopy|33.05|28.575|-4.475|2.325|0|4|gain|
|moveP95|43.93|42.778|-1.153|2.872|1|3|same|
|moveToCapture|12.425|11.85|-0.575|0.675|1|3|same|
|captureToCopy|19.25|17.1|-2.15|0.963|0|4|gain|
|activeP95|19.42|18.825|-0.595|1.86|1|3|same|
|targetCopies|274|271.5|-2.5|13.7|1|3|same|
|targetMP|7.278|6.617|-0.661|0.458|0|4|gain|
|targetCopyMs|140|139.45|-0.55|7|2|2|same|
|targetPxEach|18724|14739|-3985|1833|0|4|gain|
|targetMeanPx|26558.499|24364.789|-2193.71|1327.925|0|4|gain|
|targetAvgMs|0.511|0.513|0.002|0.026|3|1|same|

## gpu

[计时结果](gpu.json) · [补充统计](gpu-extra.json)

|原始记录|移动事件|数值|移动至复制|捕获至复制|目标复制次数|目标复制 MP|生成次数|请求层 MP|GPU 生成耗时|
|---|---:|---|---:|---:|---:|---:|---:|---:|---:|
|[gpu-0a](gpu-0a.json.gz)|24|42 → 85|32.45|19.75|260|6.66|103|5.754|20.348|
|[gpu-0b](gpu-0b.json.gz)|24|42 → 85|27.3|15.3|269|6.516|114|4.94|8.655|
|[gpu-1b](gpu-1b.json.gz)|24|42 → 85|28.8|16.8|260|6.136|104|4.503|18.01|
|[gpu-1a](gpu-1a.json.gz)|24|42 → 85|31.5|18.55|268|7.019|111|6.2|8.343|
|[gpu-2a](gpu-2a.json.gz)|24|42 → 85|32.05|19.15|257|6.524|103|5.754|15.267|
|[gpu-2b](gpu-2b.json.gz)|24|42 → 85|31.5|16.95|251|5.772|99|4.315|8.69|
|[gpu-3b](gpu-3b.json.gz)|24|42 → 85|28.95|16.65|254|5.893|100|4.357|9.988|
|[gpu-3a](gpu-3a.json.gz)|24|42 → 85|33.55|20.45|256|6.482|100|5.586|23.565|

|指标|A|候选|差值|变化门槛|上升轮数|下降轮数|判定|
|---|---:|---:|---:|---:|---:|---:|---|
|load.fcp|672|668|-4|48|2|2|same|
|load.lcp|672|668|-4|48|2|2|same|
|load.cls|0|0|0|0|0|0|same|
|load.tbt|4.5|8|3.5|1.5|3|0|same|
|load.longest|462.5|457|-5.5|23.125|1|3|same|
|load.firstGlass|807.25|803.1|-4.15|40.363|2|2|same|
|load.shaderMs|2.9|2.75|-0.15|0.45|1|3|same|
|load.compileToGlass|120.15|124|3.85|7.5|2|2|same|
|load.dd|0|0|0|0|0|0|same|
|load.uploads|2|2|0|0.1|0|0|same|
|load.draws|1|1|0|0.05|0|0|same|
|load.sync|235.5|236|0.5|11.775|1|0|same|
|load.syncMs|19.25|20.45|1.2|2.55|3|1|same|
|ctx.asked|1|1|0|0.05|0|0|same|
|ctx.live|1|1|0|0.05|0|0|same|
|ctx.depth|0|0|0|0|0|0|same|
|idle.raf|160.466|159.391|-1.075|8.023|0|4|same|
|idle.timer|0|0|0|0|0|0|same|
|idle.observer|0|0|0|0|0|0|same|
|idle.draws|0|0|0|0|0|0|same|
|idle.copies|0|0|0|0|0|0|same|
|idle.dd|0|0|0|0|0|0|same|
|idle.uploads|0|0|0|0|0|0|same|
|idle.scriptMs|43.135|43.814|0.679|2.157|2|2|same|
|motion.frames|436|434|-2|21.8|1|3|same|
|motion.gapMedian|6.3|6.3|0|0.315|0|0|same|
|motion.gapP95|12.613|13.25|0.637|0.631|2|1|same|
|motion.gapP99|28.791|25.1|-3.691|4.127|1|3|same|
|motion.gapMax|43.75|43.8|0.05|2.188|1|0|same|
|motion.late|7.5|6.5|-1|1.5|1|2|same|
|motion.scriptMedian|2.45|2.5|0.05|0.15|2|0|same|
|motion.scriptP95|6.933|6.295|-0.638|0.347|0|4|gain|
|motion.scriptMax|14.7|10.85|-3.85|0.9|0|4|gain|
|motion.scriptSum|1042.65|1006.25|-36.4|52.133|0|4|same|
|motion.dd|0|0|0|0|0|0|same|
|motion.uploads|103|101|-2|5.15|1|3|same|
|motion.uploadMP|0.104|0.102|-0.002|0.005|1|3|same|
|motion.uploadMs|58.05|58.95|0.9|5.25|3|1|same|
|motion.realloc|0|0|0|0|0|0|same|
|motion.mips|103|102|-1|5.15|1|2|same|
|motion.mipMP|17.613|17.442|-0.171|0.881|1|2|same|
|motion.mipMs|1.7|0.95|-0.75|0.15|1|3|same|
|motion.draws|258.5|257|-1.5|12.925|1|3|same|
|motion.drawMs|20.35|20.4|0.05|3.75|2|2|same|
|motion.shadedMP|6.592|6.014|-0.578|0.33|0|4|gain|
|motion.shadedOffMP|0|0|0|0|0|0|same|
|motion.copies|258.5|257|-1.5|12.925|1|3|same|
|motion.copyMP|6.592|6.014|-0.578|0.33|0|4|gain|
|motion.copyMs|108.2|110.65|2.45|5.41|4|0|same|
|motion.draw2d|0|0|0|0|0|0|same|
|motion.rects|281.5|280.5|-1|14.075|1|3|same|
|motion.styles|26|26|0|1.3|0|0|same|
|motion.rangeRects|0|0|0|0|0|0|same|
|motion.resizes|0|0|0|0|0|0|same|
|motion.uniforms|0|0|0|0|0|0|same|
|motion.sync|1919|1916.5|-2.5|95.95|1|3|same|
|motion.syncMs|217.8|224.75|6.95|10.89|3|1|same|
|input.seen|13.7|12.3|-1.4|1.2|3|1|same|
|input.toDraw|26.25|26.3|0.05|3.45|2|2|same|
|input.toFrame|24.5|26.75|2.25|3.3|2|2|same|
|input.eventMax|56|64|8|2.8|3|0|same|
|errors.gl|0|0|0|0|0|0|same|
|errors.console|0|0|0|0|0|0|same|
|downToCopy|28|28.05|0.05|4.05|2|2|same|
|moveToCopy|32.25|28.875|-3.375|1.613|0|4|gain|
|moveP95|49.477|47.868|-1.61|4.275|1|3|same|
|moveToCapture|12.775|12.825|0.05|0.825|2|2|same|
|captureToCopy|19.45|16.725|-2.725|1.8|0|4|gain|
|activeP95|25|25|0|1.25|0|1|same|
|targetCopies|258.5|257|-1.5|12.925|1|3|same|
|targetMP|6.592|6.014|-0.578|0.33|0|4|gain|
|targetCopyMs|121.3|124.8|3.5|6.065|3|1|same|
|targetPxEach|18054|14553|-3501|902.7|0|4|gain|
|targetMeanPx|25500.848|23399.435|-2101.414|1275.042|0|4|gain|
|drawArraysMs|2.181|1.741|-0.44|0.436|0|4|gain|
|drawArraysUs|8.502|6.892|-1.61|1.951|0|4|same|
|generateMipmapMs|17.807|9.339|-8.469|12.447|1|3|same|
|generateMipmapUs|172.886|93.826|-79.06|131.141|1|3|same|
|texSubImage2DMs|2.243|1.308|-0.935|3.819|1|3|same|
|texSubImage2DUs|20.714|12.296|-8.419|33.445|1|3|same|
|levelMean|3|1.094|-1.906|0.15|0|4|gain|
|targetAvgMs|0.468|0.481|0.013|0.026|3|1|same|
|requestedMipMP|5.754|4.43|-1.323|0.288|0|4|gain|
|gpuDrawMs|2.181|1.741|-0.44|0.436|0|4|gain|
|gpuMipMs|17.807|9.339|-8.469|12.447|1|3|same|
|gpuPatchMs|2.243|1.308|-0.935|3.819|1|3|same|
|gpuSum|22.551|12.683|-9.869|12.311|1|3|same|

## gpu1

[计时结果](gpu1.json) · [补充统计](gpu1-extra.json)

|原始记录|移动事件|数值|移动至复制|捕获至复制|目标复制次数|目标复制 MP|生成次数|请求层 MP|GPU 生成耗时|
|---|---:|---|---:|---:|---:|---:|---:|---:|---:|
|[gpu1-0a](gpu1-0a.json.gz)|24|42 → 85|31.35|18.95|261|1.787|104|1.383|12.904|
|[gpu1-0b](gpu1-0b.json.gz)|24|42 → 85|27.45|15.6|253|1.499|8|0.09|2.854|
|[gpu1-1b](gpu1-1b.json.gz)|24|42 → 85|27.25|15.5|272|1.704|6|0.067|1.046|
|[gpu1-1a](gpu1-1a.json.gz)|24|42 → 85|30.35|19.2|268|1.871|111|1.476|15.89|
|[gpu1-2a](gpu1-2a.json.gz)|24|42 → 85|31.7|18.9|266|1.846|109|1.45|10.175|
|[gpu1-2b](gpu1-2b.json.gz)|24|42 → 85|27.8|15.2|269|1.683|8|0.09|1.27|
|[gpu1-3b](gpu1-3b.json.gz)|24|42 → 85|27.85|15.55|269|1.676|6|0.067|0.995|
|[gpu1-3a](gpu1-3a.json.gz)|24|42 → 85|30.05|19.6|255|1.719|102|1.357|18.422|

|指标|A|候选|差值|变化门槛|上升轮数|下降轮数|判定|
|---|---:|---:|---:|---:|---:|---:|---|
|load.fcp|646|654|8|32.3|3|1|same|
|load.lcp|646|654|8|32.3|3|1|same|
|load.cls|0|0|0|0|0|0|same|
|load.tbt|6.5|6.5|0|4.5|2|2|same|
|load.longest|452.5|462.5|10|22.625|2|2|same|
|load.firstGlass|776.05|787.95|11.9|38.803|3|1|same|
|load.shaderMs|3.65|3.15|-0.5|0.3|1|3|same|
|load.compileToGlass|121.3|121.1|-0.2|6.065|3|1|same|
|load.dd|0|0|0|0|0|0|same|
|load.uploads|2|2|0|0.1|0|0|same|
|load.draws|1|1|0|0.05|0|0|same|
|load.sync|235|233.5|-1.5|11.75|2|2|same|
|load.syncMs|20.3|20|-0.3|3.75|2|2|same|
|ctx.asked|1|1|0|0.05|0|0|same|
|ctx.live|1|1|0|0.05|0|0|same|
|ctx.depth|0|0|0|0|0|0|same|
|idle.raf|160.193|160.484|0.292|8.01|2|2|same|
|idle.timer|0|0|0|0|0|0|same|
|idle.observer|0|0|0|0|0|0|same|
|idle.draws|0|0|0|0|0|0|same|
|idle.copies|0|0|0|0|0|0|same|
|idle.dd|0|0|0|0|0|0|same|
|idle.uploads|0|0|0|0|0|0|same|
|idle.scriptMs|43.892|41.983|-1.909|2.907|1|3|same|
|motion.frames|442|447|5|22.1|3|1|same|
|motion.gapMedian|6.3|6.3|0|0.315|0|0|same|
|motion.gapP95|12.593|12.575|-0.018|0.63|1|2|same|
|motion.gapP99|25.1|25.027|-0.073|1.255|0|2|same|
|motion.gapMax|43.8|37.55|-6.25|2.19|0|3|same|
|motion.late|6|4|-2|0.3|1|3|same|
|motion.scriptMedian|2.5|2.5|0|0.125|0|1|same|
|motion.scriptP95|7.05|5.97|-1.08|0.36|0|4|gain|
|motion.scriptMax|14.05|10.05|-4|1.8|0|4|gain|
|motion.scriptSum|1045.8|1001.75|-44.05|68.7|1|3|same|
|motion.dd|0|0|0|0|0|0|same|
|motion.uploads|106.5|113|6.5|10.5|3|1|same|
|motion.uploadMP|0.039|0.041|0.002|0.003|3|1|same|
|motion.uploadMs|55.85|57|1.15|4.5|3|1|same|
|motion.realloc|0|0|0|0|0|0|same|
|motion.mips|106.5|7|-99.5|10.5|0|4|gain|
|motion.mipMP|4.573|0.301|-4.272|0.45|0|4|gain|
|motion.mipMs|1.55|0.3|-1.25|1.05|0|4|gain|
|motion.draws|263.5|269|5.5|13.175|3|1|same|
|motion.drawMs|20.1|20.7|0.6|2.4|3|1|same|
|motion.shadedMP|1.817|1.679|-0.137|0.126|0|4|gain|
|motion.shadedOffMP|0|0|0|0|0|0|same|
|motion.copies|263.5|269|5.5|13.175|3|1|same|
|motion.copyMP|1.817|1.679|-0.137|0.126|0|4|gain|
|motion.copyMs|111.15|112.05|0.9|11.4|2|2|same|
|motion.draw2d|0|0|0|0|0|0|same|
|motion.rects|285.5|292.5|7|14.275|3|1|same|
|motion.styles|26|26|0|1.3|0|0|same|
|motion.rangeRects|0|0|0|0|0|0|same|
|motion.resizes|0|0|0|0|0|0|same|
|motion.uniforms|0|0|0|0|0|0|same|
|motion.sync|1965.5|1813.5|-152|98.275|0|4|gain|
|motion.syncMs|226.85|227.35|0.5|19.95|1|3|same|
|input.seen|10.55|10.2|-0.35|2.7|2|2|same|
|input.toDraw|22.75|22.6|-0.15|2.25|2|2|same|
|input.toFrame|21.75|21.65|-0.1|2.85|2|2|same|
|input.eventMax|60|56|-4|12|0|1|same|
|errors.gl|0|0|0|0|0|0|same|
|errors.console|0|0|0|0|0|0|same|
|downToCopy|24.45|24.55|0.1|2.1|2|2|same|
|moveToCopy|30.85|27.625|-3.225|1.95|0|4|gain|
|moveP95|50.127|42.638|-7.49|5.063|0|4|gain|
|moveToCapture|11.475|11.475|0|0.75|1|3|same|
|captureToCopy|19.075|15.525|-3.55|0.954|0|4|gain|
|activeP95|24.9|18.823|-6.077|1.245|0|4|gain|
|targetCopies|263.5|269|5.5|13.175|3|1|same|
|targetMP|1.817|1.68|-0.137|0.125|0|4|gain|
|targetCopyMs|124.4|126|1.6|11.85|2|2|same|
|targetPxEach|5040|3700|-1340|252|0|4|gain|
|targetMeanPx|6893.349|6243.985|-649.363|344.667|0|4|gain|
|drawArraysMs|1.646|1.573|-0.073|0.493|1|3|same|
|drawArraysUs|6.385|5.871|-0.513|1.605|1|3|same|
|generateMipmapMs|14.397|1.158|-13.239|8.278|0|4|gain|
|generateMipmapUs|133.613|170.104|36.491|74.709|3|1|same|
|texSubImage2DMs|0.909|2.26|1.351|0.317|3|1|same|
|texSubImage2DUs|8.539|21.522|12.983|2.232|3|1|same|
|levelMean|2|1.208|-0.792|0.1|0|4|gain|
|targetAvgMs|0.47|0.475|0.005|0.024|3|1|same|
|requestedMipMP|1.416|0.078|-1.338|0.14|0|4|gain|
|gpuDrawMs|1.646|1.573|-0.073|0.493|1|3|same|
|gpuMipMs|14.397|1.158|-13.239|8.278|0|4|gain|
|gpuPatchMs|0.909|2.26|1.351|0.317|3|1|same|
|gpuSum|18.079|5.8|-12.279|8.316|0|4|gain|

## many

[计时结果](many.json) · [补充统计](many-extra.json)

|原始记录|移动事件|数值|移动至复制|捕获至复制|目标复制次数|目标复制 MP|生成次数|请求层 MP|GPU 生成耗时|
|---|---:|---|---:|---:|---:|---:|---:|---:|---:|
|[many-0a](many-0a.json.gz)|24|42 → 85|154.25|77.15|135|3.31|424|—|—|
|[many-0b](many-0b.json.gz)|24|42 → 85|141.25|64.25|145|3.176|402|—|—|
|[many-1b](many-1b.json.gz)|24|42 → 85|144.5|67|146|3.185|426|—|—|
|[many-1a](many-1a.json.gz)|24|42 → 85|157.2|68.45|139|3.389|416|—|—|
|[many-2a](many-2a.json.gz)|24|42 → 85|163.75|83.05|142|3.432|408|—|—|
|[many-2b](many-2b.json.gz)|24|42 → 85|151.7|76.5|149|3.231|426|—|—|
|[many-3b](many-3b.json.gz)|24|42 → 85|148.3|73|145|3.178|426|—|—|
|[many-3a](many-3a.json.gz)|24|42 → 85|160.25|80.95|142|3.437|424|—|—|

|指标|A|候选|差值|变化门槛|上升轮数|下降轮数|判定|
|---|---:|---:|---:|---:|---:|---:|---|
|load.fcp|888|900|12|72|2|2|same|
|load.lcp|888|900|12|72|2|2|same|
|load.cls|0|0|0|0|0|0|same|
|load.tbt|58|65|7|3|4|0|loss|
|load.longest|681.5|694|12.5|39|2|2|same|
|load.firstGlass|1030.3|1043.55|13.25|54.15|2|2|same|
|load.shaderMs|3.1|3.3|0.2|1.05|2|2|same|
|load.compileToGlass|127.2|129.8|2.6|6.36|2|2|same|
|load.dd|0|0|0|0|0|0|same|
|load.uploads|9|9|0|0.45|0|0|same|
|load.draws|8|8|0|0.4|0|0|same|
|load.sync|19|19.5|0.5|0.95|2|1|same|
|load.syncMs|3.2|3.75|0.55|1.5|4|0|same|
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
|motion.frames|754.5|761|6.5|37.725|4|0|same|
|motion.gapMedian|6.3|6.3|0|0.315|0|0|same|
|motion.gapP95|21.9|24.95|3.05|9.3|2|2|same|
|motion.gapP99|96.915|93.772|-3.144|9.285|1|2|same|
|motion.gapMax|125.1|118.8|-6.3|6.255|0|4|gain|
|motion.late|26.5|29|2.5|7.5|2|2|same|
|motion.scriptMedian|0|0|0|0|0|0|same|
|motion.scriptP95|18.125|17.572|-0.553|2.475|2|2|same|
|motion.scriptMax|44.75|43.9|-0.85|4.35|1|2|same|
|motion.scriptSum|2015.95|2009.95|-6|100.798|2|2|same|
|motion.dd|0|0|0|0|0|0|same|
|motion.uploads|420|424|4|21|2|1|same|
|motion.uploadMP|0.41|0.414|0.004|0.021|2|1|same|
|motion.uploadMs|184.85|184.5|-0.35|19.5|2|2|same|
|motion.realloc|0|0|0|0|0|0|same|
|motion.mips|420|426|6|21|3|1|same|
|motion.mipMP|28.917|29.33|0.413|1.446|3|1|same|
|motion.mipMs|4.55|4.65|0.1|0.75|2|2|same|
|motion.draws|1092.5|1136|43.5|54.625|4|0|same|
|motion.drawMs|23.9|20.75|-3.15|2.85|0|4|gain|
|motion.shadedMP|9.344|9.351|0.007|0.467|3|1|same|
|motion.shadedOffMP|0|0|0|0|0|0|same|
|motion.copies|1092.5|1136|43.5|54.625|4|0|same|
|motion.copyMP|9.344|9.351|0.007|0.467|3|1|same|
|motion.copyMs|620.15|619.15|-1|38.85|1|3|same|
|motion.draw2d|0|0|0|0|0|0|same|
|motion.rects|1115|1159|44|55.75|4|0|same|
|motion.styles|173|173|0|8.65|0|0|same|
|motion.rangeRects|0|0|0|0|0|0|same|
|motion.resizes|0|0|0|0|0|0|same|
|motion.uniforms|0|0|0|0|0|0|same|
|motion.sync|0|0|0|0|0|0|same|
|motion.syncMs|0|0|0|0|0|0|same|
|input.seen|12.3|12.3|0|4.35|2|2|same|
|input.toDraw|26.1|25.85|-0.25|5.55|2|2|same|
|input.toFrame|26.15|26.2|0.05|10.95|2|2|same|
|input.eventMax|148|136|-12|12|0|4|same|
|errors.gl|0|0|0|0|0|0|same|
|errors.console|0|0|0|0|0|0|same|
|downToCopy|27.45|27.45|0|5.7|2|2|same|
|moveToCopy|158.725|146.4|-12.325|9|0|4|gain|
|moveP95|222.138|205.04|-17.098|11.107|0|4|gain|
|moveToCapture|83.575|79.775|-3.8|4.179|1|3|same|
|captureToCopy|79.05|70|-9.05|8.85|0|4|gain|
|activeP95|96.993|93.788|-3.205|9.39|1|3|same|
|targetCopies|140.5|145.5|5|7.025|4|0|same|
|targetMP|3.41|3.182|-0.229|0.171|0|4|gain|
|targetCopyMs|86.7|92|5.3|4.335|3|1|same|
|targetPxEach|18054|14553|-3501|902.7|0|4|gain|
|targetMeanPx|24293.075|21859.176|-2433.9|1214.654|0|4|gain|
|targetAvgMs|0.623|0.627|0.004|0.037|2|2|same|
