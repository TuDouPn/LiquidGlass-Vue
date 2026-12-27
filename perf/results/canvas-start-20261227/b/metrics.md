# b · 逐轮结果

[构建清单](builds.json)

单位为 ms，MP 为百万像素。判定只按数值增减，次数与耗时的含义需分别解读。

## cold

[基础统计](cold.json) · [两条复制路径合计](cold-extra.json)

|原始数据|加载最长任务|加载阻塞|FCP|首个玻璃|最后一个画布提交|交互复制次数|交互复制 MP|GL 到 2D|2D 到 2D|总复制耗时|
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
|[cold-0a](cold-0a.json.gz)|865|65|1092|1223.2|1251.3|—|—|—|—|—|
|[cold-0b](cold-0b.json.gz)|679|113|936|1070.8|1115.6|—|—|—|—|—|
|[cold-1b](cold-1b.json.gz)|780|88|1048|1172.2|1205.7|—|—|—|—|—|
|[cold-1a](cold-1a.json.gz)|813|62|1068|1174.7|1207.3|—|—|—|—|—|
|[cold-2a](cold-2a.json.gz)|847|74|1060|1171.9|1203.4|—|—|—|—|—|
|[cold-2b](cold-2b.json.gz)|772|69|1008|1118.6|1150.8|—|—|—|—|—|
|[cold-3b](cold-3b.json.gz)|820|69|1056|1163.1|1192.5|—|—|—|—|—|
|[cold-3a](cold-3a.json.gz)|963|89|1192|1318|1350.1|—|—|—|—|—|

|指标|A|候选|差值|门槛|上升轮数|下降轮数|判定|
|---|---:|---:|---:|---:|---:|---:|---|
|load.fcp|1080|1028|-52|54|0|4|same|
|load.lcp|1080|1028|-52|54|0|4|same|
|load.cls|0|0|0|0|0|0|same|
|load.tbt|69.5|78.5|9|18|2|2|same|
|load.longest|856|776|-80|78|0|4|gain|
|load.firstGlass|1198.95|1140.85|-58.1|76.95|0|4|same|
|load.shaderMs|2.85|2.5|-0.35|0.9|1|3|same|
|load.compileToGlass|114.15|108.45|-5.7|25.2|1|3|same|
|load.dd|0|0|0|0|0|0|same|
|load.uploads|2|2|0|0.1|0|0|same|
|load.draws|1|1|0|0.05|0|0|same|
|load.sync|17.5|17|-0.5|1.5|0|2|same|
|load.syncMs|3.35|2.45|-0.9|0.6|0|4|gain|
|allReady|1229.3|1171.65|-57.65|71.85|0|4|same|
|presentationSpread|31.55|32.4|0.85|1.65|3|1|same|
|overlap|69.5|78.5|9|18|2|2|same|
|load.peerCount|29|29|0|1.45|0|0|same|
|load.allCopyCount|30|30|0|1.5|0|0|same|
|load.peerMs|2.8|2.15|-0.65|1.2|2|2|same|
|load.allCopyMs|3.6|3.15|-0.45|1.2|2|2|same|
|load.directMs|1|1.2|0.2|0.3|2|2|same|
|load.peerMP|1.997|1.997|0|0.1|0|0|same|
|load.allCopyMP|2.066|2.066|0|0.103|0|0|same|
|load.meanPixels|68850|68850|0|3442.5|0|0|same|
|load.meanCopyUs|120|105|-15|40|2|2|same|
|load.rafMs|69.5|66.45|-3.05|6.6|2|2|same|
