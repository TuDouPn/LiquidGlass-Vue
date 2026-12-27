# 复现实验

使用独立的 Windows 工作副本、与报告同一份测试工具和锁文件。需要本地 Git 历史中的基线提交、PowerShell、tar、Node.js、npm 和支持 WebGL2 的 Chrome。原始测量采用 Node 24.11.1、npm 11.6.2、Chrome 159。Node 的可执行 TypeScript 诊断脚本需要支持 `stripTypeScriptTypes` 的版本。产品本身的最低版本保持不变。

下列命令均从项目根目录运行。顺序执行，保持机器空闲。选择尚不存在的临时输出目录，避免混用已有结果。脚本会启动并关闭自己的测试服务。正式网站计时和画面采集分开运行。测试不需要发布账号或远程服务器。

## 输入与构建

[复原脚本](tools/reproduce.mjs)从本地 Git 归档恢复原始版，用[第一至八阶段补丁](../overall-vue-090-react-404-20261226/eight-stages.patch.gz)与[此前未提交的文档差异](15/eight-docs.patch.gz)还原八阶段版，最后应用[本轮补丁](15/final.patch.gz)。它按字节检查三套源码，要求当前工作副本的产品代码与本轮记录一致。若比较后又编辑了项目，请在单独的工作副本复测。

```powershell
$r = 'perf/results/stages-10-15-20261227'
$run = 'perf/out/replay-review'
$pair = "$r/tools/pair.mjs"
npm ci
node "$r/tools/check-files.mjs"
node "$r/tools/reproduce.mjs" $run
foreach ($build in @('base', 'current', 'final')) {
    Push-Location "$run/$build"
    try {
        npm run build
        if ($LASTEXITCODE) { throw "Build failed for $build" }
    } finally { Pop-Location }
}
$a = "$run/base/dist"
$b = "$run/current/dist"
$c = "$run/final/dist"
node "$r/tools/audit-site.mjs" $c "$run/manifest.json"
```

三方独立基准包含另外的 React 依赖与锁文件。复测那部分时按[第九阶段说明](../overall-vue-090-react-404-20261226/METHOD.md)准备对应的独立目录。只复测下列项目不需要下载 React 项目。

## 计时、预算与画面

```powershell
node $pair ab $a $c "$run/ab-original" all --outcomes
node "$r/tools/verify-ab.mjs" "$run/ab-original" "$run/original" --all --archive --screen --outcomes
node $pair ab $b $c "$run/ab-eight" all --outcomes
node "$r/tools/verify-ab.mjs" "$run/ab-eight" "$run/eight" --all --archive --screen --outcomes
node $pair ab $b $c "$run/more" tab-bar,thinking-orbs,swipe-list,sheet-open,sheet-drag,sheet-close,home-to-catalog,changelog
node "$r/tools/verify-ab.mjs" "$run/more" "$run/extra" --extra --archive --screen
node $pair drag $b $c "$run/drag"
node $pair site $b $c "$run/local" components,home,button,select,changelog
node $pair site $b $c "$run/network" components,home,button,select,changelog --slow-4g
node $pair serve $b $c "$run/fixed" "$r/tools/film.mjs" "$run/fixed" "$run/raw" all --clock-idle
node "$r/tools/verify-film.mjs" "$run/fixed" "$run/raw"
node "$r/tools/portraits.mjs" "$run/fixed" "$run/raw"
node $pair serve $a $c "$run/older" "$r/tools/film.mjs" "$run/older" "$run/raw-original" all --clock-idle --use-b "$run/raw" --empty-placeholders
node "$r/tools/verify-film.mjs" "$run/older" "$run/raw-original" "$run/raw"
```

`--use-b` 仅复用相同构建下的候选画面。遇到需要补录的页面时会生成新的第二次记录。两组计时独立，不复用候选计时。`--empty-placeholders` 另做一次对照，保留最先得到的严格结果。

以下五组录制补充常规页面。先生成分段控件、转场和首屏独立页面，确保两版使用同一套交互。复测结果另存，不会覆盖本次证据。

```powershell
foreach ($fixture in @('tabs','transitions','first-glass')) {
    node $pair build "$run/current" "$run/old-$fixture" $fixture
    node $pair build "$run/final" "$run/new-$fixture" $fixture
}
node $pair tabs "$run/old-tabs" "$run/new-tabs" "$run/segmented" tabs tab-bar tabs-hybrid tab-bar-hybrid tabs-frosted
node $pair transitions "$run/old-transitions" "$run/new-transitions" "$run/effects" wave band gather warm
node $pair first-glass "$run/old-first-glass" "$run/new-first-glass" "$run/first" button select select40 select80
node $pair serve $b $c "$run/more-frames" "$r/tools/film.mjs" "$run/more-frames" "$run/raw-more" counter,thinking-orbs,tab-bar,swipe-list,sheet-open,sheet-drag,sheet-close --clock-idle
node $pair serve $b $c "$run/reentry" "$r/tools/film.mjs" "$run/reentry" "$run/raw-return" button,select,slider,tabs --reentry
node $pair serve $b $c "$run/routes" "$r/tools/film.mjs" "$run/routes" "$run/raw-routes" button,select,changelog,components,home --site-routes --clock-idle
node $pair serve "$run/old-tabs" "$run/new-tabs" "$run/tab-film" "$r/tools/film.mjs" "$run/tab-film" "$run/raw-tabs" tabs,tab-bar,tabs-hybrid,tab-bar-hybrid,tabs-frosted --tabs --clock-idle
node $pair serve "$run/old-transitions" "$run/new-transitions" "$run/effect-film" "$r/tools/film.mjs" "$run/effect-film" "$run/raw-effects" wave,band,gather --transitions --clock-idle
node "$r/tools/verify-film.mjs" "$run/more-frames" "$run/raw-more"
node "$r/tools/verify-film.mjs" "$run/reentry" "$run/raw-return"
node "$r/tools/verify-film.mjs" "$run/routes" "$run/raw-routes"
node "$r/tools/verify-film.mjs" "$run/tab-film" "$run/raw-tabs"
node "$r/tools/verify-film.mjs" "$run/effect-film" "$run/raw-effects"
```

原始对照会产生较多 PNG。复核差异时先保留录制目录，向 `verify-film.mjs` 同时传入报告及原始录制目录。只给报告目录时可离线核对归档的哈希和统计，但无法重新解码所有未保留的原始 PNG。

## 控件、安装包与稳定性

```powershell
node $pair build "$run/current" "$run/old-controls" controls
node $pair build "$run/final" "$run/new-controls" controls
node $pair controls "$run/old-controls" "$run/new-controls" "$run/controls" switch-1-all switch-8-all switch-10-all switch-24-all switch-30-all checkbox-1-all checkbox-8-all checkbox-24-all slider-1-all slider-8-all slider-24-all
node $pair gpu "$run/old-controls" "$run/new-controls" "$run/gpu" checkbox switch-10-all switch-30-all
node perf/kit/check-package.mjs "$run/final" "$run/pack" "$run/consumer"
node perf/kit/package-consumer/review.mjs --project "$run/final" --consumer "$run/consumer" --out "$run/hydration"
node perf/kit/package-consumer/peer.mjs "$run/consumer/thegw-liquidglass-vue-0.9.0.tgz" "$run/peer"
node "$r/tools/rebuild.mjs" "$run/final" "$run/rebuild.json"

node "$r/tools/versioned.mjs" $c "$run/versioned.json"
npm run build
node $pair serve $a $c "$run/checks" "$r/tools/check-release.mjs" "$run/checks"
node $pair serve $b $c "$run/returns" "$r/tools/return-check.mjs" "$run/returns"
node "$r/tools/return-check.mjs" "$run/returns" --check

node $pair serve $b $c "$run/duration" perf/kit/soak.mjs --base http://127.0.0.1:5222 --out "$run/endurance" --cycles 60 --seconds 3600
```

浏览器专项中，`check-release.mjs` 的独立夹具直接导入根目录的 `src` 并读取根目录构建的 `dist`。在运行该套件前也要在根目录执行一次 `npm run build`，确保二者与复原的最终版本相同。安装包测试只生成本地 tarball 并在临时位置安装。长期测试必须同时满足最少周期和最短时长。

## 独立诊断脚本

[附加探针源码](tools/probes.tar.gz)只包含诊断脚本、依赖清单和合成测试页。[文件清单](tools/probes.json)列出每个输入的 SHA-256，未打包个人浏览器数据或浏览器二进制。仅在干净的测试副本中解压至 `perf/out`。用于比较中间方案的脚本可能默认引用相应的试验树，需先按各章补丁准备对应的 `src`，或使用脚本提供的 `--src` 等选项。

```powershell
tar -xzf "$r/tools/probes.tar.gz" -C perf/out
node perf/out/p11-independent/check-frost-room.mjs --a "$run/current/src" --b "$run/final/src" --out "$run/room"
node perf/out/p11-independent/check-frost-alloc.mjs --a "$run/current/src" --b "$run/final/src" --out "$run/alloc"
node perf/out/p11-independent/check-mixer.mjs --a "$run/current/src" --b "$run/final/src" --out "$run/mixer"
node perf/out/p12-check/check-checkbox.mjs --a "$run/current/src" --b "$run/final/src" --out "$run/boxes"
node perf/out/p13-light/check.mjs --baseline "$run/current/src" --src "$run/final/src" --out "$run/light" --pulse
node perf/out/p13/inspect/check-panels.mjs --src "$run/final/src" --out "$run/dark" --screens --settled
node perf/out/p14-submenu-check/check.mjs --src "$run/final/src" --out "$run/submenu"
```

Playwright WebKit 是单独的补充检查。请在独立目录安装其锁定依赖和 WebKit，再用 `check-webkit2.mjs` 与 `site-popups.mjs` 测试最终构建。这一环境不能代表 Safari 及真机。

[返回总报告](README.md)
