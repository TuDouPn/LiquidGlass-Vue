# 第九阶段复现与数据口径

2026-12-26 在 Windows 上启动。Node 24.11.1、npm 11.6.2、Chrome 159.0.8154.113 无头模式。SystemInfo、chrome://gpu、WebGL2 设备字符串均指向 NVIDIA GeForce RTX 5060 Ti、D3D11，驱动 32.0.16.2140。支持并行编译和 GPU 计时扩展。常规测试未开启 GPU 逐调用查询、录屏或跟踪。

## 比较对象

- A 取 [a58f2a8](https://github.com/TuDouPn/LiquidGlass-Vue/commit/a58f2a88d65053f55ad84aa96d101c45d6d03950)。与 v0.9.0 标签 a9bb4cf 的差异限于两份 README 和截图。
- B 取同一提交上的完整八阶段生产源码，含未跟踪的 offscreen.ts。B 没有单独的提交号。重新构建后，190 个源文件与当前工作区一致，336 个网站文件与第八阶段保留的 dist 逐字节一致。两版都完成 npm run build，包括类型、静态资源及库构建。详见[相对路径、字节数及 SHA-256](artifacts.json)。
- C 固定 [React 4.0.4](https://github.com/bilalgursen/liquid-glass/commit/b467fca70a57142a82e77e1bdaae4f7352e30537)，与初始摸底同版。使用同一套最小页面，官网只比较两版 Vue。4.0.5 的配色未参与。

## 测量

393 × 780 触屏、DPR 2、主线程六倍降速、GPU 全速。两版按 AB、BA、AB、BA 排序，三方按 ABC、CBA、ABC、CBA 排序。每个场景独立启动 Chrome，未清空系统与驱动缓存。测试、构建、视觉录制串行执行。三方中 B 总在中间，可能受运行顺序影响。不能将本机数据外推至手机、Safari 或弱网。

按 [stats.mjs](../../kit/stats.mjs) 对同一轮配对。差值绝对值须超过基线中位数的 5% 和基线的 3 倍 MAD，四对均同向，才标记改善或回退。未达门槛表示证据不足。没有对大量指标进行多重检验校正。绘制次数及工作量单独解读。每帧脚本只含探针包裹的 rAF 回调。帧间隔包含静置时间，不能直接换算出设备帧率。

| 数据 | 测量边界 |
|---|---|
| [跨框架](cross/README.md) | 静态内容、相同尺寸和手势。探针记录第一笔 GL 到 2D 复制。对 Select 为触发器，转场加载前没有玻璃。 |
| [官网](site/METHOD.md) | 真实路由、同一预压缩 gzip 服务。DOM 就绪只表明目标元素出现。 |
| [官网动作](standard/ab.json) | 按项目标准脚本打开 Select 并点选第二项、拖动 Slider、切换 Radio。输入时间取首次按下。Radio 断言最终选中项，标准 Select、Slider 脚本记录事件和绘制，操作结果另由独立测试核验。 |
| [拖动](drag/summary.json) | 记录目标 Slider 上的 pointermove 至自身 Canvas.drawImage 返回，对每轮取中位和 P95，再对四轮取中位。事件可共享一帧，未测显示器出光。 |
| [冷启动](first/) | 使用专用页面。等触发器首绘再点击，保持列表展开至面板复制和滚动解锁，检查非透明像素及选择结果。时间起点为 pointerdown 的事件时间戳。 |
| [转场](transitions/) | 同页首次和再次触发，分离同步调用、状态查询与可见覆盖层上的绘制。 |
| [离屏](offscreen-b.json) | 资源诊断，逐页记录纹理像素和重新交互结果。单轮观察，不做性能判定或显存换算。 |
| [视觉](visual/) | 暂停页面时钟，每 1/60 秒推进一次。两版均等待着色器，首次等待时间另测。保留严格比较，另列透明占位画布处理后的结果。 |

## 复现顺序

使用项目的独立工作副本，先安装锁定依赖。第八阶段没有单独提交。[源码补丁](eight-stages.patch.gz)以 A 为基底，保留混合换行的原始字节。这里已在单独目录应用补丁，核对与 B 的源码完全相同。需要空的临时目录和结果目录。下列脚本会写入结果，复测前将原始报告保存在另一副本。开发服务器不参与测试。PowerShell 从仓库根目录运行。

```powershell
$p = 'perf/out/p9'
$o = 'perf/results/overall-vue-090-react-404-20261226'
New-Item -ItemType Directory -Path "$p/base","$p/current","$p/visual-tools"
git -c core.autocrlf=true archive --format=tar -o "$p/base.tar" a58f2a8 src public scripts index.html package.json package-lock.json vite.config.ts vite.lib.config.ts tsconfig.json tsconfig.lib.json LICENSE.upstream README.md README.en.md
tar -xf "$p/base.tar" -C "$p/base"
tar -xf "$p/base.tar" -C "$p/current"
node -e "const fs=require('fs');fs.writeFileSync('$p/eight.patch',require('zlib').gunzipSync(fs.readFileSync('$o/eight-stages.patch.gz')))"
git -c core.autocrlf=false apply --whitespace=nowarn --directory=perf/out/p9/current "$p/eight.patch"
if ($LASTEXITCODE -ne 0) { throw 'Cannot restore the stage-eight sources' }
Copy-Item "$o/visual/run.mjs" "$p/visual-tools/"
npm run build
foreach ($s in 'base','current') {
  Push-Location "$p/$s"
  npm run build
  Pop-Location
}
node perf/kit/env.mjs --out "$p/env"
```

接着按[三方脚本说明](cross/README.md#复现)准备依赖、构建、计时、汇总。以下步骤中，suite.mjs 会将测试夹具复制进各自的完整 Vue 树，不使用单文件替换。请确保 5221–5222、5231–5233、5251–5252、5261–5262 空闲。官网脚本跳过已有页面结果，复测必须使用新的结果目录。

```powershell
node "$o/tables.mjs"
node "$o/intervals.mjs" --save
node "$o/cross/derived.mjs"
node "$o/suite.mjs" fixtures site drag standard first wave offscreen visual tabs transitions
```

[逐轮原始指标](cross/rounds.csv)和[最长帧](cross/intervals.csv)按样本记录。intervals.csv 的 phase 以当前间隔结束前已经发生的按下次数标记，1 表示首次按下后到第二次按下前，2 表示第二次按下之后。计时项可能嵌套，不能相加。每项最大间隔取单轮最大值，再取四轮中位数。
