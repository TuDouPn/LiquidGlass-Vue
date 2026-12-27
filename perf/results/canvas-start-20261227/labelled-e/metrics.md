# labelled-e · 逐轮结果

[构建清单](builds.json)

单位为 ms，MP 为百万像素。判定只按数值增减，次数与耗时的含义需分别解读。

## cold

[基础统计](cold.json) · [两条复制路径合计](cold-extra.json)

|原始数据|加载最长任务|加载阻塞|FCP|首个玻璃|最后一个画布提交|交互复制次数|交互复制 MP|GL 到 2D|2D 到 2D|总复制耗时|
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
|[cold-0a](cold-0a.json.gz)|626|34|852|945.7|966.5|—|—|—|—|—|
|[cold-0b](cold-0b.json.gz)|689|64|916|1029.4|1067.8|—|—|—|—|—|
|[cold-1b](cold-1b.json.gz)|640|21|856|953.1|977.2|—|—|—|—|—|
|[cold-1a](cold-1a.json.gz)|670|40|884|984.2|1003.6|—|—|—|—|—|
|[cold-2a](cold-2a.json.gz)|600|75|880|996|1027.2|—|—|—|—|—|
|[cold-2b](cold-2b.json.gz)|621|22|852|942.1|969.3|—|—|—|—|—|
|[cold-3b](cold-3b.json.gz)|611|19|824|931.5|952.7|—|—|—|—|—|
|[cold-3a](cold-3a.json.gz)|678|40|832|927.1|949.9|—|—|—|—|—|

|指标|A|候选|差值|门槛|上升轮数|下降轮数|判定|
|---|---:|---:|---:|---:|---:|---:|---|
|load.fcp|866|854|-12|48|1|3|same|
|load.lcp|866|854|-12|48|1|3|same|
|load.cls|0|0|0|0|0|0|same|
|load.tbt|40|21.5|-18.5|9|1|3|same|
|load.longest|648|630.5|-17.5|78|2|2|same|
|load.firstGlass|964.95|947.6|-17.35|75.45|2|2|same|
|load.shaderMs|2.15|2.15|0|0.15|3|1|same|
|load.compileToGlass|90.35|94.45|4.1|6.9|3|1|same|
|load.dd|0|0|0|0|0|0|same|
|load.uploads|2|2|0|0.1|0|0|same|
|load.draws|1|1|0|0.05|0|0|same|
|load.sync|16.5|16|-0.5|1.5|1|2|same|
|load.syncMs|2.1|2.4|0.3|0.6|3|1|same|
|allReady|985.05|973.25|-11.8|80.55|2|2|same|
|presentationSpread|21.6|25.2|3.6|5.1|2|2|same|
|overlap|40|21.5|-18.5|9|1|3|same|
|load.peerCount|29|29|0|1.45|0|0|same|
|load.allCopyCount|30|30|0|1.5|0|0|same|
|load.peerMs|1.15|2.15|1|0.9|3|1|same|
|load.allCopyMs|1.8|3.4|1.6|0.9|3|0|same|
|load.directMs|0.75|1.05|0.3|0.6|3|1|same|
|load.peerMP|1.997|1.997|0|0.1|0|0|same|
|load.allCopyMP|2.066|2.066|0|0.103|0|0|same|
|load.meanPixels|68850|68850|0|3442.5|0|0|same|
|load.meanCopyUs|60|113.333|53.333|30|3|0|same|
|load.rafMs|50.8|53.9|3.1|2.85|3|1|same|
