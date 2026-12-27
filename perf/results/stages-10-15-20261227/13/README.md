# 第十三阶段 · 深色面板与降级恢复

从最初移植的 [476bd84](https://github.com/bilalgursen/liquid-glass/commit/476bd84cf60d344ce76c76625bfde2ece43bfe4b) 到 React 4.0.4 的性能差异见[第九阶段](../../overall-vue-090-react-404-20261226/README.md)。视觉参照使用已经合入的 [4.0.5 PR #188](https://github.com/bilalgursen/liquid-glass/pull/188) 和 [2107a38](https://github.com/bilalgursen/liquid-glass/commit/2107a389cc0afecacc98e94c3ebb935123eea4d9)，不把未合并的提案算作该版本行为。

## 外观范围

| 场景 | 默认表现 |
| --- | --- |
| 深色 Hybrid、Frosted | 面板采用 `#333333`，tint 为 70% |
| 深色 Liquid | 沿用原有面板和 CSS 后备色，组件库默认仍是 Liquid |
| 浅色页面 | 保留原有材质及默认色 |
| 局部材质与子菜单 | 按所在组件和当前 Provider 求值，切换后更新 |
| 显式配置 | 保留 tint 为 0 的情况、颜色、边框、optics.dark 和局部选项 |

覆盖 Menu、DropdownMenu、Popover、Select、Dialog、Toast、Accordion。没有给普通按钮、全站背景或所有玻璃卡片统一加灰。Vue 侧也处理了嵌套菜单、异步提示、SSR 及无 WebGL 后备，以免在打开过程中或恢复后切回错误的文字颜色。

## 从试验中发现的问题

- **WebGL 丢失后的菜单交互。** 在没有恢复上下文、打开前丢失或打开中丢失时，菜单或下拉列表有可能在 DOM 中存在却看不到。让触发器与弹出层切换到同一个可用引擎，使用后备样式保证可操作。[明暗两组受控复现](recovery/summary.json)中第八阶段通过 6/18，修复后通过 18/18。[叠加引擎清理后](lifetime-recovery/summary.json)通过 18/18。[Popover](popover/summary.json)的 10 个独立场景全部通过。
- **显式白色 tint 的文字可读性。** 首版 [CSS 面板检查](contrast/original/report.json)有 40/60 项未通过。调整后，[支持 contrast-color 的浏览器](contrast/next/report.json)和[仅相对颜色的分支](contrast/next-relative/report.json)都满足 60/60 项面板断言。这里根据测试背景、前景和合成色计算对比度，不代表对任意背景的无障碍认证。三个早期报告内另有一个独立的分组搜索错误，单列在[第十阶段](../10/README.md)。
- **多处传入颜色和强度。** 中间版[显式参数矩阵](contrast-explicit/panels.json)通过 104 项，[服务端渲染与水合](contrast-ssr/results.json)通过 10 组。随后增加了[浅色页面保护](custom.patch)，用于检查浅色页面中仅指定暗色参数的情况。
- **原版比图的预期值。** 首次[旧版参数检查](settled-a/panels.json)有 7 项把深色 Hybrid/Frosted 的 Toast 和 Accordion 当作 Liquid 检查。原版 GlassLayer 实际使用非 Liquid 的 face 分支，额外玻璃 tint 为 0。已将旧版断言改为同时验证材质分支和强度。保留首次失败记录与复录，不对候选版调低要求。

## 浅色、Liquid 与自定义参数

第八阶段和初次集成版相比，[48 项小样](light-before/report.json)有 10 项不同。主要是浅色页显式使用黑色色罩时，边框或磨砂参数跟着深色面板一起变了。修改后继续在 Dialog、Alert、Toast 和两种 Accordion 上检查浅色的三种材质、深色 Liquid 和不指定 Provider 的情形。

[初次大矩阵](light-after/report.json)原定 450 项。实际记录到 60 项有效对照，均吻合。另外 390 项缺少可用对照，不能用来判断视觉。连续修改仅在深色下才生效的参数时，新版能略过输入不变的绘制，但测试要求每一次变更后必须捕获新画布。后续测试在每两项之间先提交另一种颜色，仍要求两版都提交新的目标画布。

当调用方传入 `tint=0`，又在 `optics.dark` 中保留一个值为 `undefined` 的 `tint` 键，早期实现会回到默认的 70%。[修正](optional.patch)使未定义的属性沿用上层配置，显式零值仍然有效。[48 组表达式检查](optional.json)只有 18 组空值配置的结果改变。这里核对的是中间参数，实际合成另验。

### 外部传入可选参数和丢失上下文

[未修正的早期整合版](optional-inputs/unpatched/report.json)在服务端渲染、客户端挂载与原地切换的 67 个检查点中只通过 40 个。将 16 组参数分别独立渲染后，[修正可选参数的临时版本](optional-inputs/overlay/report.json)和[整合版本](optional-inputs/integrated/report.json)都通过 48 项 SSR、64 项客户端检查。这部分把每种配置作为初始状态，原地切换另验。

随后强制 WebGL 上下文丢失，切换深色默认面板至浅色，再另测显式白色色罩至 Liquid 默认。Accordion 两种样式、Dialog 和 Toast 各测试两次。初版会沿用失效前的文字颜色，[8 项均未通过](optional-inputs/overlay/post-loss.json)。[清理过期标记](tone-loss.patch)后，[8 项均通过](optional-inputs/integrated/post-loss.json)。前四项文字变为深灰，后四项为白色。

### 确认第八阶段的实际颜色

[第一份基线检查](settled-a/panels.json)中有 7 个参数断言失败，均为 Accordion 与 Toast。初始判断把深色面板都当成 Liquid 的黑色色罩。查看第八阶段的 GlassLayer 后发现，这两个组件的非 Liquid 材质走另一条路径，WebGL 采用面层颜色，显式 tint 为零。调整基线的预期值后重新录制，未修改第八阶段的组件。

[复核后的基线](settled-original/panels.json)共 100 项，99 项在 2.5 秒内取得结果。WebGL 子菜单一项等待 15.94 秒后才取得画面，最终参数符合原实现。候选另加 30 项显式参数测试。[中间版](settled-b/panels.json)的 130 项都在时限内完成。[两组各 60 张截图的比较](pilot2.json)中，预期维持原样的 28 组浅色与 Liquid 场景都符合要求。采集画面时允许追加等待，等待时间不能代替正式性能对照。

### 早期浅色页面录制

[首录](frames/strict.json)在七个页面的 1,415 帧中发现三个差异帧。另对 Accordion、Menu 和 Toast [复录 619 帧](frames-repeat/strict.json)，已绘制画布哈希全部对齐。Toast 有一帧截图的 364 个像素相差一个色阶。与两次基线比较时，[第一次候选](frames-repeat/multi.json)只有 Menu 的一帧不同，[第二次候选](frames-repeat/again.json)只有 Toast 的一帧不同。[基线内部](frames-repeat/aa.json)和[候选内部](frames-repeat/bb.json)各有四帧差异。保留这些记录，不将不同录制拼成一次完全一致的结果。

## 合并后的补测

- [WebGL](contrast/glow02/gl.json)共 45 个检查点。[CSS](contrast/css02/report.json)和[相对颜色](contrast/css02-relative/report.json)各有 60 个颜色检查点和 7 个列表状态检查点。两种后备模式都在清除查询后再次检查外部选中值。
- [Select、Menu、DropdownMenu 的上下文丢失测试](next-loss/summary.json)覆盖两种主题和三个中断位置。18 组均完成了预期的关闭、重开或再选择操作。

## 正式构建中的弹层操作

[Select、Menu、DropdownMenu](final-loss/summary.json)的两种主题和三种中断位置共 18 组、132 个状态检查通过。[Popover](final-popover/summary.json)共 10 组、86 个采集点。两次操作后共 20 次都回到触发器，重新打开、Escape 关闭及后续交互正常。

[最终面板矩阵](final/panels.json)的 130 项测试都在原定时限内通过。第八阶段的对照里，`gl-menu-submenu` 一次未赶上原定采集点，最终稳定后再取样。[60 对截图](compare.html)中有 32 对按设计改变、28 对应保持且逐像素一致，未发现预期之外的变化。[逐对明细](compare.json)保留尺寸、差异区域和两侧检查时间。

[亮色和自定义颜色](light-final/report.json)的 450 个配对状态全部命中第八阶段对照。另有[显式参数检查](explicit-final/panels.json) 104 项和[服务端渲染与水合](ssr-final/results.json) 10 组通过。

[返回总报告](../README.md)
