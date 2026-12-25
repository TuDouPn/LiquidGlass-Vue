import type { ComponentSlug } from './catalog'

interface ComponentUpdate {
  component: ComponentSlug
  version: string
  date: string
  title: [chinese: string, english: string]
  description: [chinese: string, english: string]
}

// One record per affected component, shared by the component docs and the site changelog.
export const componentUpdates: readonly ComponentUpdate[] = [
  {
    component: 'tabs',
    version: '0.9.0',
    date: '2026-12-25',
    title: ['分段控件跟随背景渐变', 'Tab tracks follow background transitions'],
    description: [
      '磨砂或混合材质的 GlassTabs 支持开启 live。首页切换风景时，材质选择条跟随卡片同步变色。静态背景默认关闭实时采样。',
      'Enable live on frosted or hybrid GlassTabs to sample a moving backdrop. The homepage material selector now follows the card as scenes crossfade. Continuous sampling is off by default.',
    ],
  },
  {
    component: 'card',
    version: '0.9.0',
    date: '2026-12-25',
    title: ['减少首次绘制时的等待', 'Shorter waits on first draw'],
    description: [
      '普通液态卡片按需加载渲染程序，首次绘制时跳过反射画面的像素比较。玻璃就绪前保留卡片底色。背景未变化时减少重复复制。',
      'Liquid cards load their shader on demand and skip the reflection comparison on first paint. The card keeps its CSS background until the glass is drawn. Unchanged backdrops need fewer canvas copies.',
    ],
  },
  {
    component: 'tab-bar',
    version: '0.9.0',
    date: '2026-12-25',
    title: ['减轻导航首次加载的渲染开销', 'Less rendering work on first load'],
    description: [
      '导航与同页的独立玻璃面板共用精简的渲染程序。切换页面前无需为普通圆角编译复杂边框。',
      'Navigation and standalone glass panels share a smaller shader. Rounded bars skip the code for custom card frames.',
    ],
  },
  {
    component: 'tabs',
    version: '0.9.0',
    date: '2026-12-25',
    title: ['按需准备分段透镜', 'On-demand tab lenses'],
    description: [
      '磨砂轨道和滑动透镜可复用同一份着色器。支持并行编译的浏览器会在着色器准备好后再检查链接结果。',
      'The frosted track and moving lens can share a shader. Browsers with parallel compilation check the link result only when ready.',
    ],
  },
  {
    component: 'slide-to-confirm',
    version: '0.9.0',
    date: '2026-12-25',
    title: ['减少首次出现时的停顿', 'Less blocking on first appearance'],
    description: [
      '滑动确认的圆形滑块不再加载相邻按钮融合和复杂圆角的计算。玻璃准备期间仍可滑动确认。',
      'The thumb skips shader code for merging buttons and smoothed corners. You can slide to confirm while the glass loads.',
    ],
  },
  {
    component: 'slider',
    version: '0.9.0',
    date: '2026-12-25',
    title: ['首次绘制前保持滑杆可见', 'Visible slider during startup'],
    description: [
      '等待着色器时保留轨道和滑块，玻璃画面绘制后再切换显示。加载期间仍可调节数值。拖动时只上传轨道图像，省去空白前景。',
      'The CSS track and thumb remain visible and adjustable until the first glass frame is drawn. Dragging now uploads only the track image.',
    ],
  },
  {
    component: 'switch',
    version: '0.9.0',
    date: '2026-12-25',
    title: ['加载期间显示开关状态', 'Keep switch state visible during loading'],
    description: [
      '开关等到玻璃画面绘制后再隐藏备用样式，加载期间仍可切换。切换时不再逐帧上传空白前景。',
      'Switches keep their interactive fallback until the first glass frame is drawn. Toggle animations no longer upload a blank foreground every frame.',
    ],
  },
  {
    component: 'checkbox',
    version: '0.9.0',
    date: '2026-12-25',
    title: ['玻璃就绪前显示勾选状态', 'Show checked state while glass loads'],
    description: [
      '复选框会保留备用样式，直到玻璃画面绘制完成。等待期间可正常勾选和取消。勾选动画只上传勾选框和标记所在的图层。',
      'Checkboxes keep their fallback until the glass is drawn, so you can check and uncheck them during loading. The animation uploads only the box and checkmark layer.',
    ],
  },
  {
    component: 'radio',
    version: '0.9.0',
    date: '2026-12-25',
    title: ['首次绘制前保留选中标记', 'Keep the radio selection visible at startup'],
    description: [
      '单选框在准备玻璃效果时保留选中标记，切换选项后会显示当前选中值。选中动画不再重复上传空白前景。',
      'Radio buttons show the current selection while the glass loads, including changes made during startup. The selection animation skips empty foreground uploads.',
    ],
  },
  {
    component: 'card',
    version: '0.8.0',
    date: '2026-12-24',
    title: ['按背景调节明暗', 'Adaptive glass cards'],
    description: [
      '卡片默认使用液态玻璃，可选磨砂、混合或透明材质。混合卡片在深色背景上切换为液态玻璃。磨砂和透明卡片默认根据背景调整对比度。',
      'Cards default to liquid glass. You can also choose frosted, hybrid or clear glass. Hybrid cards switch to liquid glass on dark backgrounds. Frosted and clear cards adjust contrast to the background by default.',
    ],
  },
  {
    component: 'tab-bar',
    version: '0.8.0',
    date: '2026-12-24',
    title: ['栏外松手切换与弹性回拉', 'Drag beyond the bar to select a tab'],
    description: [
      '按住标签拖动，在导航栏外松手也会切换到高亮项。导航栏随手势拉伸和回弹，拖动时复用图标与文字。默认使用液态玻璃和液态透镜，混合与磨砂材质默认搭配磨砂透镜。',
      'Drag a tab and release outside the bar to select the highlighted destination. The bar stretches and springs back while reusing the icons and labels during a drag. The bar and lens default to liquid glass. Hybrid and frosted bars use a frosted lens by default.',
    ],
  },
  {
    component: 'select',
    version: '0.8.0',
    date: '2026-12-24',
    title: ['按分组或选项搜索', 'Search options and groups'],
    description: [
      '为选项设置 group，传入 search 开启搜索。触屏按下时先显示反馈。匹配文字会突出显示，切换材质时保留搜索内容。展开时，分组标题与组内第一项同时出现。',
      'Set group on options and pass search to filter by group or label. On touch, the trigger responds before the list mounts. Matches stand out and changing the surface preserves the search. Each heading appears with its first option.',
    ],
  },
  {
    component: 'button',
    version: '0.8.0',
    date: '2026-12-24',
    title: ['按钮分层与背景可读性', 'Isolated buttons and readable labels'],
    description: [
      '按钮默认使用液态玻璃。切换到混合玻璃后，边缘高光跟随指针。弹窗内的按钮不会再与背后的按钮融合。液态按钮在文字背景上增加遮盖。',
      'Buttons default to liquid glass. Choose hybrid for a highlight that follows the pointer. Buttons no longer merge across dialogs. Liquid buttons soften text behind their labels.',
    ],
  },
  {
    component: 'action-button',
    version: '0.8.0',
    date: '2026-12-24',
    title: ['防止重复提交', 'Prevent repeated form submissions'],
    description: [
      '提交按钮在等待和成功期间不会再次提交表单。可从包入口导入 GlassActionSweep 类型。',
      'Submit buttons ignore repeated submissions while pending or successful. Import GlassActionSweep from the package root.',
    ],
  },
  {
    component: 'switch',
    version: '0.8.0',
    date: '2026-12-24',
    title: ['禁用时中止拖动', 'Cancel drags on disable'],
    description: [
      '拖动途中禁用开关，标签同步变淡，松手时保留原值。重新启用后可以立即按空格切换。备用样式保留自定义颜色。',
      'Disabling a switch dims its label and preserves its value during a drag. Space works immediately after re-enabling it. The fallback keeps the chosen color.',
    ],
  },
  {
    component: 'slide-to-confirm',
    version: '0.8.0',
    date: '2026-12-24',
    title: ['原生滑块与键盘操作', 'Native range and keyboard control'],
    description: [
      '混合和磨砂滑块按住时变为透明透镜，确认后转为白色。支持原生滑块操作和禁用的 fieldset，Page Up 和 Page Down 每次调节 20%。',
      'Hybrid and frosted thumbs clear on press and turn white on confirmation. The native range supports assistive input and disabled fieldsets. Page Up and Page Down move in steps of 20%.',
    ],
  },
  {
    component: 'tabs',
    version: '0.8.0',
    date: '2026-12-24',
    title: ['分段切换材质', 'Segmented control surfaces'],
    description: [
      '磨砂轨道使用磨砂透镜，混合轨道使用透明透镜。单独使用 GlassLens 时也能继承全局材质。',
      'Frosted tracks use a frosted lens and hybrid tracks use a clear lens. A standalone GlassLens also inherits the nearest surface provider.',
    ],
  },
  {
    component: 'button-group',
    version: '0.8.0',
    date: '2026-12-24',
    title: ['工具栏玻璃材质', 'Toolbar surfaces'],
    description: [
      '带 bg-* 背景色的按钮组自动保留底色，其余按钮组默认使用液态玻璃。可从包入口导入 GlassButtonGroupSize 类型。',
      'Groups with a bg-* class keep their color. Other groups default to liquid glass. Import GlassButtonGroupSize from the package root.',
    ],
  },
  {
    component: 'dialog',
    version: '0.8.0',
    date: '2026-12-24',
    title: ['对话框边缘与键盘焦点', 'Dialog frames and keyboard focus'],
    description: [
      '对话框采用卡片的圆角高光，键盘操作时按钮焦点更清晰。',
      'Dialogs use the card rim and rounded corners, with clearer keyboard focus on actions.',
    ],
  },
  {
    component: 'toast',
    version: '0.8.0',
    date: '2026-12-24',
    title: ['通知边框与焦点', 'Toast frames and focus'],
    description: [
      '通知跟随全局材质，沿用卡片边缘光并保留自定义描边。键盘聚焦时可看清关闭按钮。',
      'Toasts inherit the global surface, share the card rim and retain custom borders. Keyboard focus stays visible on the close button.',
    ],
  },
  {
    component: 'menu',
    version: '0.8.0',
    date: '2026-12-24',
    title: ['菜单的玻璃边缘', 'Menu frames'],
    description: [
      '菜单展开时显示卡片边缘光，触发按钮可选择材质。开合时复用同一帧的面板位置。',
      'Open menus use the card rim. Choose a surface for the trigger. The trigger and menu share one position measurement per frame.',
    ],
  },
  {
    component: 'dropdown-menu',
    version: '0.8.0',
    date: '2026-12-24',
    title: ['下拉菜单材质', 'Dropdown surfaces'],
    description: [
      '下拉菜单按钮支持磨砂和混合玻璃。开合时复用选项列表，内容变化时更新。',
      'Dropdown triggers support frosted and hybrid glass. Opening and closing reuse the list of items until its contents change.',
    ],
  },
  {
    component: 'popover',
    version: '0.8.0',
    date: '2026-12-24',
    title: ['气泡浮层材质', 'Popover surfaces'],
    description: [
      '触发按钮可跟随全局材质，浮层使用卡片的圆角边缘。开合时减少重复测量。',
      'The trigger can inherit the global surface. The popover uses the rounded card frame and avoids repeated measurements as it opens and closes.',
    ],
  },
  {
    component: 'input',
    version: '0.8.0',
    date: '2026-12-24',
    title: ['输入框材质与焦点', 'Input surfaces and focus'],
    description: [
      '输入框可选磨砂或混合玻璃，清空按钮保留键盘焦点圈。',
      'Choose frosted or hybrid glass and see keyboard focus on the clear button.',
    ],
  },
  {
    component: 'search',
    version: '0.8.0',
    date: '2026-12-24',
    title: ['搜索框材质与焦点', 'Search surfaces and focus'],
    description: [
      '搜索框支持切换材质，键盘聚焦清空按钮时显示描边。可从包入口导入 GlassSearchItem 和 GlassSearchLayer 类型。',
      'Switch the search surface and see an outline when the clear button has keyboard focus. Import GlassSearchItem and GlassSearchLayer from the package root.',
    ],
  },
  {
    component: 'accordion',
    version: '0.8.0',
    date: '2026-12-24',
    title: ['键盘焦点更清晰', 'Visible keyboard focus'],
    description: [
      '用键盘浏览标题和内容时保留焦点描边。',
      'Keyboard focus remains visible on headings and panels.',
    ],
  },
  {
    component: 'slider',
    version: '0.8.0',
    date: '2026-12-24',
    title: ['滑杆边界与触摸取消', 'Slider bounds and touch cancellation'],
    description: [
      '备用样式保留颜色和尺寸，滑块在两端不会超出轨道。页面接管纵向滚动时恢复触摸前的值，禁用后停止拖动。',
      'The fallback keeps the chosen size and color and stays within the track. A vertical scroll cancels a tap. Disabling the slider ends the drag.',
    ],
  },
  {
    component: 'checkbox',
    version: '0.8.0',
    date: '2026-12-24',
    title: ['图形上下文丢失时保留勾选状态', 'Checkbox fallback after context loss'],
    description: [
      '图形上下文长时间不可用时，备用样式保留勾选状态和自定义颜色。禁用时标签同步变淡。',
      'The fallback keeps the checked state and custom color during extended context loss. Labels dim when disabled.',
    ],
  },
  {
    component: 'radio',
    version: '0.8.0',
    date: '2026-12-24',
    title: ['图形上下文丢失时保留选中项', 'Radio fallback after context loss'],
    description: [
      '图形上下文长时间不可用时，备用样式继续显示当前选项。深色主题下组名和说明文字更清晰。切换选项时复用相同尺寸和颜色的渐变。',
      'The fallback keeps the selected option visible. Group labels and descriptions are easier to read in dark mode. The ring reuses its gradient until its size or color changes.',
    ],
  },
  {
    component: 'thinking-orbs',
    version: '0.8.0',
    date: '2026-12-24',
    title: ['文字胶囊材质', 'Label capsule surfaces'],
    description: [
      '文字胶囊可切换玻璃材质。聆听状态下将同色粒子合并绘制，减少画布操作。',
      'Change the glass on the label capsule. In the listening state, dots of the same color draw together in a single pass.',
    ],
  },
  {
    component: 'carousel',
    version: '0.8.0',
    date: '2026-12-24',
    title: ['轮播控件材质', 'Carousel control surfaces'],
    description: [
      '轮播箭头和分页控件可跟随 GlassSurfaceProvider 切换材质。',
      'Carousel arrows and pagination controls inherit GlassSurfaceProvider.',
    ],
  },
  {
    component: 'sheet',
    version: '0.8.0',
    date: '2026-12-24',
    title: ['抽屉材质与开合速度', 'Sheet surface and speed'],
    description: [
      '抽屉面板继承全局材质。拖动时，内部控件共享同一帧的布局测量。复制示例时保留材质和快速开合设置。',
      'The sheet inherits the glass surface. During a drag, nested controls share layout measurements within a frame. Copied examples preserve the surface and Quick settings.',
    ],
  },
  {
    component: 'swipe-list',
    version: '0.8.0',
    date: '2026-12-24',
    title: ['可复制的动态背景示例', 'Moving background example'],
    description: [
      '列表卡片支持全局材质。滑动时复用可见控件的位置，拖到边界后停止重复移动。复制示例时保留图标和动态背景设置。',
      'List cards inherit the glass surface. Swipes skip offscreen controls and stop updating the row at the edge. Copied examples include the icons and moving background settings.',
    ],
  },
  {
    component: 'date-reel',
    version: '0.8.0',
    date: '2026-12-24',
    title: ['定时发送示例从当前时间开始', 'Scheduled sending starts at the current time'],
    description: [
      '示例按本地时间初始化，分钟取最近的五分钟。',
      'The examples start at local time rounded to the nearest five minutes.',
    ],
  },
  {
    component: 'sweep',
    version: '0.8.0',
    date: '2026-12-24',
    title: ['连续扫幕复用纹理', 'Reuse textures on consecutive sweeps'],
    description: [
      '小屏连续转场可复用同尺寸纹理，动画结束后立即释放画布。大画面仍立即释放纹理。视频、画布或页面内容发生变化时，首次拖动重新取样。',
      'Quick successive sweeps on small screens reuse matching textures. Canvases and large textures are released immediately after the animation. The first drag captures a fresh picture for video, canvas or changed content.',
    ],
  },
  {
    component: 'tab-bar',
    version: '0.7.4',
    date: '2026-12-23',
    title: ['移出导航栏时保持拖动预览', 'Keep the tab preview active outside the bar'],
    description: [
      '按住标签后，鼠标或手指移到导航栏上方或下方时仍可左右拖动预览。拖过两端时，透镜停在最近的可用标签上。移回栏内松开可切换页面，在栏外松开可取消。',
      'Keep dragging left or right to preview tabs above or below the bar. Beyond either end, the lens stays on the nearest enabled tab. Release over a tab to switch pages or outside the bar to cancel.',
    ],
  },
  {
    component: 'tab-bar',
    version: '0.7.3',
    date: '2026-12-22',
    title: ['底部导航栏采用分段切换的无描边轮廓', 'Tab Bar now matches the borderless edges of Tabs'],
    description: [
      '移除导航栏和搜索按钮外圈的白色描边与阴影。拖动选项时仍会浮起玻璃透镜。',
      'The bar and search button no longer have a white outline or drop shadow. The glass lens still lifts as you drag between tabs.',
    ],
  },
  {
    component: 'radio',
    version: '0.7.2',
    date: '2026-12-22',
    title: ['新增玻璃单选框', 'New Radio component'],
    description: [
      '新增 GlassRadio 和 GlassRadioGroup，用于从一组选项中选择一项。感谢十万（@zhl2360074342）贡献此组件。',
      'Use the new GlassRadio and GlassRadioGroup to choose one option from a group. Thanks to @zhl2360074342 for contributing this component.',
    ],
  },
  {
    component: 'sheet',
    version: '0.7.1',
    date: '2026-12-19',
    title: ['可隐藏右上角的关闭按钮', 'Optional close button'],
    description: [
      'GlassSheet 新增 showClose 属性，默认显示关闭按钮。通知中心示例通过 :show-close="false" 隐藏按钮，仍可点击遮罩、下拉把手或按 Esc 关闭。',
      'GlassSheet now accepts showClose, which defaults to true. The notification example uses :show-close="false" to hide the button. Tap the backdrop, pull the handle down or press Escape to dismiss it.',
    ],
  },
  {
    component: 'sheet',
    version: '0.7.0',
    date: '2026-12-19',
    title: ['新增底部抽屉', 'New Sheet'],
    description: [
      '点击或拖动把手切换高度，每一档都能独立滚动。打开和拖动时复用背景，保留玻璃折射和边缘反光。关闭时底栏随面板滑出，也能中途重新打开。音乐通知示例搭配 GlassSwipeList，左滑可切换已读状态或删除通知。在抽屉外选择通知退场动画、调节开合速度和透明度。',
      'Tap or drag the handle to resize the sheet. Content scrolls at every height. Opening and dragging reuse the backdrop while preserving refraction and rim reflections. The footer slides out with the sheet, which can reopen mid-exit. The music example uses GlassSwipeList to mark notifications as read or unread and delete them with a swipe. Choose the notification exit animation and adjust speed and transparency outside the sheet.',
    ],
  },
  {
    component: 'swipe-list',
    version: '0.7.0',
    date: '2026-12-19',
    title: ['新增五种退场动画，修复操作按钮阴影截断', 'Five exit animations and smoother swipe action shadows'],
    description: [
      '通过 exitAnimation 选择光感粒子、惯性滑出、缩放淡出、折叠收起或液态溶解。移除一行时，后面的行平滑补位。开启「减少动态效果」时立即移除。左滑操作按钮的阴影不再被截断，窄屏上用键盘切换操作时会自动滚动到当前按钮。',
      'Set exitAnimation to choose particles, slide, scale, fold or liquid. The remaining rows move up as the row leaves. Reduced motion skips the animation. Swipe action shadows no longer clip, and keyboard focus scrolls the active button into view on narrow screens.',
    ],
  },
  {
    component: 'button',
    version: '0.7.0',
    date: '2026-12-19',
    title: ['玻璃按钮保留键盘焦点圈', 'Visible keyboard focus on glass buttons'],
    description: [
      '按 Tab 聚焦按钮时，玻璃渲染完成后仍会显示蓝色描边。',
      'Buttons keep a visible blue outline when focused with Tab, even after the glass renders.',
    ],
  },
  {
    component: 'action-button',
    version: '0.7.0',
    date: '2026-12-19',
    title: ['动作按钮的键盘焦点更清晰', 'Visible keyboard focus on action buttons'],
    description: [
      '按 Tab 聚焦动作按钮时，玻璃效果不再遮掉焦点圈。',
      'Tabbing to an action button now shows a focus outline that stays visible when the glass renders.',
    ],
  },
  {
    component: 'select',
    version: '0.7.0',
    date: '2026-12-19',
    title: ['选择器焦点圈与玻璃对齐修复', 'Select focus and alignment fixes'],
    description: [
      '用 Tab 聚焦时会显示描边。在缩放入场的对话框内，选择器的玻璃背景与文字、箭头保持对齐。',
      'The trigger shows a keyboard focus outline. Its glass stays aligned with the label and arrow when a dialog scales into view.',
    ],
  },
  {
    component: 'dropdown-menu',
    version: '0.7.0',
    date: '2026-12-19',
    title: ['下拉菜单按钮在弹窗中正确对齐', 'Dropdown trigger alignment and focus'],
    description: [
      '修复对话框入场后按钮玻璃偏小、偏左的问题。用 Tab 聚焦时，按钮保留可见的焦点圈。',
      'The trigger glass no longer stays undersized and off-centre after a dialog opens. Tab focus remains visible.',
    ],
  },
  {
    component: 'menu',
    version: '0.7.0',
    date: '2026-12-19',
    title: ['操作菜单触发器焦点与位置修复', 'Menu trigger focus and alignment'],
    description: [
      '默认按钮和 GlassMenuTrigger 都会显示键盘焦点圈。外层面板缩放后，玻璃背景仍与按钮对齐。',
      'Both the default button and GlassMenuTrigger show a keyboard focus outline. The glass stays centred when a parent panel scales.',
    ],
  },
  {
    component: 'popover',
    version: '0.7.0',
    date: '2026-12-19',
    title: ['气泡浮层触发按钮保留焦点圈', 'Popover trigger focus and alignment'],
    description: [
      '按 Tab 聚焦触发按钮时会显示描边。对话框缩放入场后，按钮的玻璃背景不再偏向左上角。',
      'Tab focus is now visible on the trigger. Its glass no longer shifts towards the top left when a dialog scales into view.',
    ],
  },
  {
    component: 'search',
    version: '0.7.0',
    date: '2026-12-19',
    title: ['清空搜索时分隔线同步淡出', 'Search divider fades as results close'],
    description: [
      '删除最后一个字符并收起结果时，分隔线在 200 毫秒内淡出。重新输入时会恢复，开启「减少动态效果」时直接隐藏。',
      'When clearing the last character closes results, the divider fades out over 200 ms. Typing again brings it back. Reduced motion hides it immediately.',
    ],
  },
  {
    component: 'accordion',
    version: '0.6.1',
    date: '2026-12-17',
    title: ['手风琴长标题自动换行', 'Long accordion titles wrap within their column'],
    description: [
      '胶囊标题会根据可用宽度换行，并为展开后的操作按钮留出空间。示例在窄屏下改为上下排列，避免标题遮挡相邻卡片。',
      'Pill titles wrap to fit the available width and leave room for the controls when an item opens. The examples stack on narrow screens so titles stay clear of adjacent cards.',
    ],
  },
  {
    component: 'tab-bar',
    version: '0.6.0',
    date: '2026-12-17',
    title: ['新增底部导航栏', 'New Tab Bar'],
    description: [
      '用 mode 分别设置导航栏展开和滚动收起时的显示方式，可选图文、仅图标或仅文字。按下时透镜浮起，横拖预览，移出取消，松手切换页面并移动键盘焦点。空间不足时搜索按钮自动并入主栏。无 WebGL 时也能调节透明度。',
      'Use mode to choose icons, labels, or both for the expanded and collapsed bar. Press to lift the lens, drag to preview a destination, or move outside to cancel. Release to navigate and move keyboard focus. Search joins the bar when space is tight. Transparency also works without WebGL.',
    ],
  },
  {
    component: 'slide-to-confirm',
    version: '0.5.3',
    date: '2026-12-15',
    title: ['禁用滑动确认时取消未完成的手势', 'Disabling Slide to Confirm cancels an unfinished gesture'],
    description: [
      '拖动滑块或按住回车、空格时，如果组件被禁用，滑块会回到起点，松手也不会触发确认。已经提交的操作仍会正常完成。',
      'If you disable the control during a drag or while holding Enter or Space, the thumb returns to the start without confirming. Actions already submitted can still finish.',
    ],
  },
  {
    component: 'action-button',
    version: '0.5.3',
    date: '2026-12-15',
    title: ['动作按钮重置后忽略旧请求的结果', 'Action Button ignores late results after a reset'],
    description: [
      '调用 reset() 或改变 resetKey 后，无需等旧请求结束就能再次提交。即使启用了扫幕转场，旧请求的结果也不会触发页面切换或错误回调。',
      'After you call reset() or change resetKey, you can submit again without waiting for the previous request. Even with a sweep enabled, late results no longer trigger a page change or error callback.',
    ],
  },
  {
    component: 'search',
    version: '0.5.3',
    date: '2026-12-15',
    title: ['搜索框保留新输入的关键词', 'Search keeps your new query'],
    description: [
      '选中结果后，如果你在异步操作完成前输入了新关键词或切换了搜索分类，之前的操作完成时会保留当前输入。',
      'If you type a new query or switch categories while a selected result is loading, the earlier action leaves your current input intact.',
    ],
  },
  {
    component: 'slider',
    version: '0.5.3',
    date: '2026-12-15',
    title: ['范围滑杆按最小值对齐步长，保留小数读数', 'Slider steps start at the minimum and preserve decimals'],
    description: [
      '拖动和键盘调节使用相同的刻度。例如最小值为 1、步长为 2 时，可选值为 1、3、5 等。步长为 0.1 时，读数、绑定值和表单提交值都能准确表示 0.3。',
      'Dragging and keyboard input now use the same steps. With a minimum of 1 and a step of 2, the values are 1, 3, 5 and so on. With a step of 0.1, the readout, model and form all report 0.3 correctly.',
    ],
  },
  {
    component: 'date-reel',
    version: '0.5.3',
    date: '2026-12-15',
    title: ['开启减少动态效果后仍可滚动选择日期和时间', 'Date Reel responds to scrolling with reduced motion'],
    description: [
      '系统开启“减少动态效果”时，鼠标滚轮和触控板仍可调整日期或时间。连续的小幅滚动会累积，停止后保留选中的值。',
      'With reduced motion enabled, you can change the date or time with a mouse wheel or trackpad. Small scrolls add up and the selected value stays in place when you stop.',
    ],
  },
  {
    component: 'swipe-list',
    version: '0.5.3',
    date: '2026-12-15',
    title: ['修复滑动操作列表松手后回弹的问题', 'Swipe list rows now stay open after a short drag'],
    description: [
      '在 GlassSwipeList 上向左轻滑即可展开操作，向右轻滑即可收起，无需拖到指定位置。修复了在桌面版 Chrome 中按住鼠标拖动后，松手时列表行意外弹回的问题。',
      'In GlassSwipeList, a short swipe left reveals the actions and a short swipe right hides them. Fixed an issue in desktop Chrome where a row could snap back when you released the mouse button.',
    ],
  },
]
