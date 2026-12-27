# 第三阶段测试方法与版本记录

本轮以第二阶段 Input 完成后的本地工作区为 A。版本 0.9.0，基于 `a58f2a88d65053f55ad84aa96d101c45d6d03950`，包含尚未提交的前序修改。A 与原始提交不同。每个候选目录的 `changes.patch` 从同一份 A 生成。官网复用该版的源码，列表页与官网分别构建，`builds.json` 记录入口与 assets 文件的字节数和 SHA-256。

## 计时

- Windows，Node.js 24.11.1，Chrome 159.0.8154.113，ANGLE D3D11，GeForce RTX 5060 Ti。模拟 393 × 780 触屏，DPR 2，CPU 六倍降速，GPU 全速。生产构建由本机 gzip 服务提供。每个样本新开浏览器。未测手机真机、功耗、Safari 或弱网。
- 顺序为 AB、BA、AB、BA。[统计工具](../../kit/stats.mjs)使用中位数。差值绝对值需同时超过基线中位数的 5% 和基线 MAD 的 3 倍，且至少 80% 的配对同向。四轮需全部同向。次数、空间或耗时上升统一标为 loss，帧数增加等指标的含义需结合业务解释。缺少完整配对的指标单独标注。
- [列表夹具](build.mjs)各放一个 hybrid 触发器。Select 和 Menu 各用 8、40、80 个纯文本项目，不做虚拟滚动。Select 高度上限 288 px。Menu 在两版都加入同样的 288 px 上限和不压缩行高的规则，避免将少绘制屏幕外区域算作算法节省。实际 80 项 Menu 的默认高度另用[几何检查](geometry.mjs)移除两条夹具规则后验证。
- [列表计时](bench.mjs)等触发器第一次绘制完成，等 500 ms，再观察 650 ms 空闲，进入交互窗口后等 200 ms，点按触发器。D 至 F 在点击后等 3600 ms，并等待列表解锁与面板出图，然后点第 2 项，观察关闭后 1300 ms。两次操作之间的时间包含点击本身的处理，无法精准固定，逐样本保留。验证选中值、单次事件、弹层关闭、焦点归还、列表项数和可滚动高度。
- [官网计时](site.mjs)复用 [runOnce](../../kit/measure.mjs) 与[官网交互](../../kit/pages.mjs)，打开主示例前经过页面加载、居中及 3 秒空闲。两次操作间等 4200 ms。Select 为三项分组配送示例，选择次日达并核对隐藏表单。Menu 为带图标、子菜单与分隔线的组合式示例，按 Escape 关闭并检查焦点。这两页不走纯文本行的简化渲染路径。面板出图计时只观察面板自身，整页的绘制、复制和脚本指标包含页头等其他控件。
- [复算脚本](verify.mjs)从每个 `<场景>-<轮次><a或b>.json.gz` 读取探针原始数据，复查页面可见性、交互、WebGL 上下文、控制台和错误，再重算指标与每一项判定。每个场景的 JSON 是四对统计结果，`cost.json` 单列跨窗口成本。每版的 `metrics.md` 汇总两者。

## 指标口径

从首次 pointerdown 时间戳起算。下列指标单位为 ms，次数和容量另计。

| 字段 | 口径 |
|---|---|
| open.dom | MutationObserver 首次看到打开的面板和对应选项。包含 SDK 的响应、准备及挂载 |
| open.text | 第一项通过浏览器 checkVisibility 的首个动画回调，检查可见性与不透明度。它是可见性的近似值，无法确认实际呈现给用户的第一帧 |
| open.unlock | 首项可见、没有 data-glass-arriving 且列表 overflowY 不为 hidden。Select 随后可滚动。短列表即使没有溢出也记录解除限制的时间。Menu 没有同样的入场锁 |
| open.glass | 面板直属 Canvas 首次完成 drawImage 调用。触发器和页头不会命中。面板可在此前以 CSS 显示，不能用此数值替代文字可读或点击响应时间 |
| open.maxGap、open.over50 | 与按下至第二次操作有交集的动画帧间隔最大值、超过 50 ms 的次数。间隔按探针整帧统计 |
| open.earlyMax | 列表夹具按下后前 1500 ms 内的最大帧间隔，减少各轮等待时长差异的影响 |
| input.eventMax | 整个交互窗口内 Event Timing 记录的最长事件，包括选择或关闭操作 |
| motion.late、motion.gapP99 | 整段开合中超过 25 ms 的帧间隔次数、帧间隔第 99 百分位 |
| motion.copyMs、motion.copyPerCall | WebGL 画布复制到 2D Canvas 的累计调用耗时、每个样本内的单次平均调用耗时。均为主线程计时，未测 GPU 执行时间 |
| all.links、all.rafMs、all.copyMs | 每个样本先合计 load、idle、motion 三个窗口的程序链接次数、动画回调耗时、复制耗时，再取中位数。便于识别工作前移 |
| load.firstGlass | 页面任意玻璃首次绘制。官网可能来自页头，夹具仅含触发器 |
| load.tbt、load.tbtOverlap | 原探针只纳入 FCP 之后、加载窗口结束前启动的长任务。补充口径先取每个任务与该窗口的交集，再累加每个交集超过 50 ms 的部分。两种结果都保留 |

此轮测的是打开已有页面时的第一次展开。用户若在触发器刚出现时立即点击，异步编译能提前做完的部分可能更少。

## 中间方案

[基线追踪摘要](pilot.json)仅列 80 项页面一次 Chromium trace 中超过 10 ms 的 EventDispatch。Select focusin 为 306 ms、第一次 click 为 179 ms，Menu 第一次 click 为 368 ms。追踪会造成干扰，这些样本不入四轮统计。

| 版本 | 实验与结论 |
|---|---|
| [B](b/metrics.md) · [差异](b/changes.patch) | 简化普通选项与顶层叶节点。80 项 Select 挂载 553 → 498 ms，Menu 488 → 368 ms |
| [C](c/metrics.md) · [差异](c/changes.patch) | 尝试合并触屏 focusin 准备，同时提前提交着色器并简化列表淡入。80 项 Select 解锁从 1821 增至 2080 ms。撤回焦点处理改动 |
| [D](d/metrics.md) · [差异](d/changes.patch) | 尝试给更多 Select 提供预生成数据。8、40 项解锁分别增加 143、202 ms，8 项 Menu 最长事件增加 32 ms。撤回数据路径改动 |
| [E](e/metrics.md) · [差异](e/changes.patch) | Select 按八项分组挂载并单独推进淡入。80 项挂载 514 → 512 ms，未过门槛，首行可见慢 57 ms。移除分块，保留逐项稳定的键。加入 Menu 自适应高度并检查[默认尺寸](geometry-e.json)和[交互](interactions-e.json)。[官网复测](site/metrics.md)中 Select 和 Menu 首行可见分别慢 314、144 ms，Select 交互帧间隔 P99 从 67.79 增至 81.28 ms |
| [F](f/metrics.md) · [差异](f/changes.patch) | 普通模式下的 Select 和 grow 菜单在低帧率时同步推进展开弹簧和选项入场。仅在首个打开帧之后补时，每步最多 1/15 秒，跳过 250 ms 及更长停顿。快速模式沿用原有倍率。预热限于 Select、Menu 的触发器。含中英文更新记录 |
| [G](g/metrics.md) · [差异](g/changes.patch) | 对初始选项达到 8 项的 Select 延后面板编译，优先让列表响应。8 个标准行高共 320 px，已超过默认 288 px 列表高度。复测 8、40、80 项，与同轮 A 比较，检查输入、长帧与真实玻璃等待的取舍 |
| [H](overview-h.md) · [差异](h/changes.patch) | 仅对 Menu 提前编译面板。Select 取消长度分支，统一按需编译并优先展现选项。短菜单放得下时关闭多余的滚动层，子菜单独立控制透明度。官网与列表各场景重新对照 |
| [I](overview.md) · [差异](i/changes.patch) | H 官网 Menu 的第一次面板复制提前约 2.69 秒，但文字可见时间从 784 增至 1060 ms，输入到下一帧从 86 增至 115 ms。将提前编译限制为预估超过一屏的 grow 数据菜单。重测官网 Menu、8 项和 80 项，验证预热关闭、开启两条路径 |

B、C 每个组件只测 80 项，点击后等 1400 ms 并等待解锁即选择，可能早于面板出图，这两轮不采信玻璃出图结论。D、E、F 各重新跑完整长短列表。各候选只与同轮 A 比较，多项改动合并后的结果不能归因给其中单独一项。

[F 的八组数据](overview-f.md)中，官网 Select 面板首次复制从 3575 降至 805 ms，但最长事件从 584 增至 664 ms，展开最大帧间隔从 466 增至 528 ms，交互 P99 从 75 增至 85 ms。加载阻塞按原算法从 589 增至 1187 ms，计入跨过 FCP 的长任务后从 1566 增至 1687 ms，仍超过门槛。80 项 Select 的最长事件也从 608 增至 656 ms，交互中复制耗时从 111 增至 146 ms。G 的 80 项四轮对照里，首次出图与基线接近，首行可见提前 68 ms，滚动解锁提前 257 ms，最长事件与复制耗时都未过门槛。H 采用这一取舍。

F 的[逐帧检查](frames/details.json)中玻璃画布一致，Menu 有 28 帧、Select 有 1 帧整页差异。额外的键盘检查还发现 F 中子菜单已展开却处于全透明状态。主列表的透明度不再向下继承后，子菜单仍在读旧变量。G 和 H 已将嵌套菜单排除在主列表淡入规则之外。

## 复算与复测

在项目根目录复算已保存的结果，无需启动浏览器。

```powershell
$r = 'perf/results/popup-latency-20261227'
node "$r/verify.mjs" f select8 select40 select80 menu8 menu40 menu80
node "$r/verify.mjs" site-f select menu
node "$r/verify.mjs" g select8 select40 select80
node "$r/verify.mjs" h select8 select40 select80 menu8 menu40 menu80
node "$r/verify.mjs" site-h select menu
node "$r/verify.mjs" i menu8 menu80
node "$r/verify.mjs" site-i menu
node "$r/overview.mjs" f
node "$r/overview.mjs" h
node "$r/overview.mjs"
```

以下示例从本阶段结束时的工作区复制快照，反向应用对应版本的差异还原 A，再生成 H、I。所有补丁只应用到新建的临时目录。若后续源码已有调整，需要先恢复对应的本阶段快照。构建与计时按顺序执行，端口 5221、5222 应空闲。

```powershell
$r = 'perf/results/popup-latency-20261227'
$pair = 'perf/results/stages-10-15-20261227/tools/pair.mjs'
$o = 'perf/out/popup-repeat'
if (Test-Path $o) { throw 'Choose a new output directory' }
node $pair snapshot . "$o/a"
$from = 'i'
git apply --check --reverse --directory="$o/a" "$r/$from/changes.patch"
if ($LASTEXITCODE -ne 0) { throw 'Check the source snapshot and patch version' }
git apply --reverse --directory="$o/a" "$r/$from/changes.patch"
node $pair snapshot . "$o/i"
node $pair snapshot "$o/a" "$o/h"
git apply --directory="$o/h" "$r/h/changes.patch"
if ($LASTEXITCODE -ne 0) { throw 'Check the H candidate patch' }
foreach ($id in 'a','h','i') {
  node "$r/build.mjs" "$o/$id"
  node $pair build "$o/$id" "$o/$id/dist" site
}
node $pair serve "$o/a/dist" "$o/h/dist" "$o/site" "$r/site.mjs" "$o/site"
node $pair serve "$o/a/fixture" "$o/h/fixture" "$o/full" "$r/bench.mjs" "$o/full" select80 menu80 select8 menu8 select40 menu40 --hold
node $pair frames "$o/a/dist" "$o/h/dist" "$o/frames" "$o/png" --pages select,menu
node $pair serve "$o/a/fixture" "$o/i/fixture" "$o/menus" "$r/bench.mjs" "$o/menus" menu8 menu80 --hold
node $pair serve "$o/a/dist" "$o/i/dist" "$o/site-i" "$r/site.mjs" "$o/site-i" menu
node $pair frames "$o/a/dist" "$o/i/dist" "$o/frames-i" "$o/png-i" --pages select,menu
```

实际复查用 [visual.mjs](visual.mjs) 先核对基线产物散列，再复用同一份 A 录制。只对存在差异的页面重新录制 A。主报告保留首次对照和双基线对照。H、I 的官网 A/B 构建清单分别与各自逐帧对照的构建清单一致。
