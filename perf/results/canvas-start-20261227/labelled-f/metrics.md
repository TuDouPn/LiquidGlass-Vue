# labelled-f · 逐轮结果

[构建清单](builds.json)

单位为 ms，MP 为百万像素。判定只按数值增减，次数与耗时的含义需分别解读。

## cold

[基础统计](cold.json) · [两条复制路径合计](cold-extra.json)

|原始数据|加载最长任务|加载阻塞|FCP|首个玻璃|最后一个画布提交|交互复制次数|交互复制 MP|GL 到 2D|2D 到 2D|总复制耗时|
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
|[cold-0a](cold-0a.json.gz)|660|64|892|1002.8|1032.3|—|—|—|—|—|
|[cold-0b](cold-0b.json.gz)|720|20|960|1058.9|1080|—|—|—|—|—|
|[cold-1b](cold-1b.json.gz)|670|22|856|955.2|978.4|—|—|—|—|—|
|[cold-1a](cold-1a.json.gz)|660|50|868|979.5|1000.9|—|—|—|—|—|
|[cold-2a](cold-2a.json.gz)|767|86|976|1094|1126.6|—|—|—|—|—|
|[cold-2b](cold-2b.json.gz)|665|25|864|965.1|991.2|—|—|—|—|—|
|[cold-3b](cold-3b.json.gz)|607|22|824|937.8|959.8|—|—|—|—|—|
|[cold-3a](cold-3a.json.gz)|667|48|876|978.4|1001.2|—|—|—|—|—|

|指标|A|候选|差值|门槛|上升轮数|下降轮数|判定|
|---|---:|---:|---:|---:|---:|---:|---|
|load.fcp|884|860|-24|44.2|1|3|same|
|load.lcp|884|860|-24|44.2|1|3|same|
|load.cls|0|0|0|0|0|0|same|
|load.tbt|57|22|-35|24|0|4|gain|
|load.longest|663.5|667.5|4|33.175|2|2|same|
|load.firstGlass|991.15|960.15|-31|49.558|1|3|same|
|load.shaderMs|2.55|2.4|-0.15|1.35|2|2|same|
|load.compileToGlass|104.1|95.65|-8.45|20.1|1|3|same|
|load.dd|0|0|0|0|0|0|same|
|load.uploads|2|2|0|0.1|0|0|same|
|load.draws|1|1|0|0.05|0|0|same|
|load.sync|16.5|16|-0.5|1.5|1|1|same|
|load.syncMs|2.85|2.5|-0.35|1.35|2|2|same|
|allReady|1016.75|984.8|-31.95|50.838|1|3|same|
|presentationSpread|25.8|22.3|-3.5|12.3|1|3|same|
|overlap|57|22|-35|24|0|4|gain|
|load.peerCount|29|29|0|1.45|0|0|same|
|load.allCopyCount|30|30|0|1.5|0|0|same|
|load.peerMs|2.25|1.15|-1.1|1.35|0|4|same|
|load.allCopyMs|3.1|2.15|-0.95|1.5|0|4|same|
|load.directMs|1|0.9|-0.1|0.3|1|2|same|
|load.peerMP|1.997|1.997|0|0.1|0|0|same|
|load.allCopyMP|2.066|2.066|0|0.103|0|0|same|
|load.meanPixels|68850|68850|0|3442.5|0|0|same|
|load.meanCopyUs|103.333|71.667|-31.667|50|0|4|same|
|load.rafMs|63.35|54|-9.35|21.45|0|4|same|
