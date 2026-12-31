import type { ComponentSlug } from './catalog'

interface ComponentUpdate {
  component: ComponentSlug
  version: string
  date: string
  title: [chinese: string, english: string]
  description: [chinese: string, english: string]
}

// A component may have several changes on the same day in one release.
export function componentUpdateKey(update: ComponentUpdate) {
  return [update.component, update.version, update.date, update.title[0]].join('/')
}

// One record per component change, shared by the component docs and the site changelog.
export const componentUpdates: readonly ComponentUpdate[] = [
  {
    component: 'slider',
    version: 'unreleased',
    date: '2026-12-31',
    title: ['滑块显示和提交同一个有效值', 'Use the same slider value for display and submission'],
    description: [
      '范围或步长变化时，读数、滑块位置和表单值一起对齐到可选刻度。禁用外层 fieldset 会中止拖动。轨道填充支持 CSS 变量。',
      'The readout, thumb and submitted value follow the same reachable step when the range changes. Disabling a fieldset stops the drag. Track colors accept CSS variables.',
    ],
  },
  {
    component: 'slide-to-confirm',
    version: 'unreleased',
    date: '2026-12-31',
    title: ['减弱动效时保留长按确认', 'Keep the hold requirement with reduced motion'],
    description: [
      '从起点按住空格或 Enter 约 0.9 秒才会确认。开启减弱动效后，短按、失焦或中途禁用都会取消未完成的长按。',
      'Hold Space or Enter for about 0.9 seconds to confirm from the start. With reduced motion, releasing early, losing focus or disabling the control cancels an unfinished hold.',
    ],
  },
  {
    component: 'search',
    version: 'unreleased',
    date: '2026-12-31',
    title: ['切换查询时清除旧的异步选项', 'Clear stale results when the search changes'],
    description: [
      '更换关键词或搜索分层后，等待新结果时按回车或点击列表不会再选中上一次查询的异步结果。',
      'When the query or layer changes, pressing Enter or clicking a result while waiting for a response can no longer select a previous remote match.',
    ],
  },
  {
    component: 'dialog',
    version: 'unreleased',
    date: '2026-12-31',
    title: ['长消息弹窗保留操作按钮', 'Keep dialog actions visible with long messages'],
    description: [
      '在横屏或较矮的窗口中，普通弹窗和警告框的长描述可以单独滚动，确认和取消按钮保持可见。',
      'Long descriptions scroll inside dialogs and alerts so the confirm and cancel buttons stay visible in landscape and short windows.',
    ],
  },
  {
    component: 'switch',
    version: 'unreleased',
    date: '2026-12-31',
    title: ['开关遵循表单禁用状态和主题色', 'Switches respect disabled fieldsets and theme colors'],
    description: [
      '禁用外层 fieldset 会阻止切换并取消当前拖动。重新启用后松手不会误切换。开启颜色支持 CSS 变量。',
      'Disabling a fieldset cancels the current drag. Re-enabling it before release no longer toggles the switch. Active colors accept CSS variables.',
    ],
  },
  {
    component: 'carousel',
    version: 'unreleased',
    date: '2026-12-31',
    title: ['开启减弱动效时暂停轮播', 'Pause rotation when reduced motion is enabled'],
    description: [
      '页面打开后再开启减弱动效，轮播也会暂停。此时打开 autoplay 不会自动翻页，仍可手动播放。',
      'Turning on reduced motion pauses an active carousel and prevents later autoplay requests. You can still start playback manually.',
    ],
  },
  {
    component: 'checkbox',
    version: 'unreleased',
    date: '2026-12-31',
    title: ['提前显示复选框按压反馈，支持主题色变量', 'Show checkbox press feedback earlier and support CSS variables'],
    description: [
      '仅有一个画布控件可见且处于静止状态时，复选框按下即可开始绘制反馈，点击完成后才切换选中状态。选中颜色支持 CSS 变量。',
      'A single visible, idle checkbox can draw its press feedback on pointer down. The checked state still changes on click. Checked colors accept CSS variables.',
    ],
  },
  {
    component: 'radio',
    version: 'unreleased',
    date: '2026-12-31',
    title: ['单选框随主题变量更新', 'Refresh radio colors when theme variables change'],
    description: [
      '外层主题色发生变化时，已选中的单选框无需再次点击就会更新颜色。',
      'A selected radio updates when the inherited theme color changes, without waiting for another click.',
    ],
  },
  {
    component: 'switch',
    version: 'unreleased',
    date: '2026-12-31',
    title: ['修复拖出开关后首次操作失效的问题', 'Fix the first activation after dragging outside the switch'],
    description: [
      '拖动开关并在控件外松手后，点击标签、按空格键或调用 click() 都能在第一次操作时切换状态。',
      'After you drag the switch and release outside it, the next label click, Space press or call to click() toggles it on the first try.',
    ],
  },
  {
    component: 'slider',
    version: '0.11.0',
    date: '2026-12-30',
    title: ['提前绘制触摸拖动的滑块', 'Paint touch drags earlier'],
    description: [
      '浏览器提供提前触摸采样时，单独可见的滑块可在绑定值更新后提前绘制。屏幕外的控件不再阻止这次更新。',
      'When early touch samples are available, a slider can paint after its bound value updates, even with other controls mounted offscreen.',
    ],
  },
  {
    component: 'select',
    version: '0.11.0',
    date: '2026-12-30',
    title: ['减少选择框加载时的背景读取', 'Reduce background readbacks while loading selects'],
    description: [
      '首次检查背景图片和画布能否用于玻璃效果时，复用小画布检查来源，避免读取实际背景像素。跨域内容仍会逐项检查。',
      'The first check for background images and canvases uses a shared probe without reading their pixels back. Cross-origin sources are still checked individually.',
    ],
  },
  {
    component: 'select',
    version: '0.11.0',
    date: '2026-12-30',
    title: ['让无标签选择框与工具栏对齐', 'Align unlabeled selects with toolbar controls'],
    description: [
      '空标签和纯空格不再占用一行。没有标签时，触发器使用 aria-label 或 placeholder 保留名称。可用 size 调整触发器、搜索栏和选项。',
      'Empty and whitespace-only labels no longer occupy a row. An aria-label or placeholder keeps the trigger named after selection. The size prop scales the trigger, filter and rows.',
    ],
  },
  {
    component: 'search',
    version: '0.11.0',
    date: '2026-12-30',
    title: ['同步调整搜索栏与分层按钮大小', 'Resize the search field and layer buttons together'],
    description: [
      'size 支持 sm、md 和 lg，搜索栏分别高 36、48 和 56 px。展开和收起时，结果行、标签与分层按钮使用同一档尺寸。',
      'Choose sm, md or lg for a 36, 48 or 56 px field. Result rows, chips and layer buttons follow the selected size during expansion and collapse.',
    ],
  },
  {
    component: 'input',
    version: '0.11.0',
    date: '2026-12-30',
    title: ['让自动填充高亮贴合输入框', 'Fit the autofill highlight to the field'],
    description: [
      '支持的浏览器会将高亮延伸到圆角和图标区域，并避开分离的清空按钮。无效输入不会显示这层高亮，强制颜色模式保留浏览器样式。',
      'Supported browsers highlight the rounded field and its icons while excluding the detached clear button. Invalid values skip the overlay and forced colors retain native styling.',
    ],
  },
  {
    component: 'select',
    version: '0.11.0',
    date: '2026-12-29',
    title: ['提前准备可见选择框', 'Prepare visible selects ahead of time'],
    description: [
      '浏览器空闲时分批准备最多 96 项的普通列表，开始操作时补齐选项。支持并行编译时，触发器首次绘制后会准备面板着色器。',
      'Visible plain lists of up to 96 options prepare in small idle batches. Interaction makes all rows available. Parallel compilation starts for the panel after the trigger paints.',
    ],
  },
  {
    component: 'tabs',
    version: '0.11.0',
    date: '2026-12-29',
    title: ['减少轨道的重复绘制', 'Reduce repeated track redraws'],
    description: [
      '触屏切换分段时，静态轨道直接采用新倒影，保留滑动透镜的弹性动画。',
      'On touch screens, the static track updates its reflection directly while the lens keeps its spring motion.',
    ],
  },
  {
    component: 'tab-bar',
    version: '0.11.0',
    date: '2026-12-29',
    title: ['复用底部导航的背景', 'Reuse the navigation backdrop'],
    description: [
      '拖动时，导航栏与背景共用相同的拉伸精度，拉伸停止变化后不再重复请求相同的背景。',
      'The bar and its backdrop use the same scale precision. A settled stretch stops requesting identical background updates.',
    ],
  },
  {
    component: 'button',
    version: '0.11.0',
    date: '2026-12-29',
    title: ['提前准备按钮折射', 'Start button refraction earlier'],
    description: [
      '支持并行编译时，独立按钮可在挂载期间开始链接玻璃着色器。等待期间仍可点击。',
      'A standalone button starts linking its glass shader during mount when parallel compilation is available. It remains clickable while waiting.',
    ],
  },
  {
    component: 'checkbox',
    version: '0.11.0',
    date: '2026-12-29',
    title: ['提前加载复选框渲染器', 'Load the checkbox renderer earlier'],
    description: [
      '在客户端挂载前启动共享渲染器的加载，减少首次可见时的重复刷新。',
      'The client starts loading the shared renderer before mounting and skips duplicate visibility updates.',
    ],
  },
  {
    component: 'slider',
    version: '0.11.0',
    date: '2026-12-29',
    title: ['复用同一次触摸的位置测量', 'Reuse geometry for matching touch samples'],
    description: [
      '拖动时提前读取滑块画布位置，同一帧内对应的常规移动事件可复用测量结果。',
      'During a drag, an early touch sample measures the slider canvas so its matching pointer move can reuse that geometry within the frame.',
    ],
  },
  {
    component: 'card',
    version: '0.11.0',
    date: '2026-12-29',
    title: ['轻量折射和停滚后恢复', 'Lightweight refraction and scroll recovery'],
    description: [
      '轻量模式下，触屏滚动期间静态卡片保留上帧或 CSS 外观，停滚后逐帧恢复。实时卡片继续刷新。',
      'In light mode, static cards retain their last frame or CSS appearance while the page scrolls on touch screens. They resume in stages. Live cards keep refreshing.',
    ],
  },
  {
    component: 'select',
    version: '0.10.0',
    date: '2026-12-28',
    title: ['保留选择框的实例类型', 'Keep Select instance types compatible'],
    description: [
      '选项插槽可以推断自定义字段，已有项目仍可用 InstanceType<typeof GlassSelect> 获取实例类型。',
      'Option slots infer custom fields. Existing projects can still use InstanceType<typeof GlassSelect> for template refs.',
    ],
  },
  {
    component: 'slider',
    version: '0.10.0',
    date: '2026-12-28',
    title: ['优先更新正在拖动的滑块', 'Update the dragged slider first'],
    description: [
      '拖动联动组里的任意滑块时，优先绘制手指下的滑块。其他滑块可共用采样坐标，减少重复的画面复制并保留各自的高光。',
      'When linked sliders move together, the one under your finger draws first. The others can share sampling coordinates to avoid extra copies while keeping their individual highlights.',
    ],
  },
  {
    component: 'slider',
    version: '0.10.0',
    date: '2026-12-28',
    title: ['减少拖动和多滑块联动时的重复绘制', 'Reduce work while dragging linked sliders'],
    description: [
      '滑块直接同步原生范围输入和表单值。多个滑块一起移动时，可将不同光照下变化的区域合并复制，保留各自的高光和阴影。',
      'Sliders sync the native range and form value directly. Linked sliders can copy changed areas together while keeping their individual highlights and shadows.',
    ],
  },
  {
    component: 'checkbox',
    version: '0.10.0',
    date: '2026-12-28',
    title: ['减少复选框联动时的绘制工作', 'Less rendering work for linked checkboxes'],
    description: [
      '勾选动画只生成当前尺寸和像素密度需要的纹理层级。多个复选框同时切换时，仍可共用相同的背景。',
      'Checkbox animations generate only the texture levels needed for their size and pixel density. Linked checkboxes can still share matching backgrounds.',
    ],
  },
  {
    component: 'slider',
    version: '0.10.0',
    date: '2026-12-28',
    title: ['简化滑块按压判断', 'Simpler hit testing for resting sliders'],
    description: [
      '按下静止的滑块时，直接按滑块的范围判断是否开始拖动。回弹途中再次按下时，仍跟随移动中的玻璃位置。',
      'A resting slider uses its thumb bounds to start a drag. Pressing again during a rebound still follows the moving glass.',
    ],
  },
  {
    component: 'badge',
    version: '0.10.0',
    date: '2026-12-28',
    title: ['滚动徽章复用背景画布', 'Reuse the scrolling badge backdrop'],
    description: [
      '尺寸不变时，徽章刷新背景会复用原有画布。长时间离屏后仍会释放缩略图，回到屏幕时重新绘制。',
      'A badge reuses its backdrop canvas while its size stays the same. After a long absence it releases the thumbnail and draws a new one on return.',
    ],
  },
  {
    component: 'slider',
    version: '0.10.0',
    date: '2026-12-27',
    title: ['提前显示滑块按压反馈', 'Show slider press feedback sooner'],
    description: [
      '共享渲染器中只有一个控件且玻璃已静止时，按住滑块即可绘制第一帧。多控件、轨道跳转和减少动态效果模式仍按原有方式处理。',
      'A stationary thumb draws its first response immediately when it is the only control in the shared renderer. Groups, track jumps and reduced motion retain their existing behavior.',
    ],
  },
  {
    component: 'switch',
    version: '0.10.0',
    date: '2026-12-27',
    title: ['优化开关动画的画布复制', 'Optimize canvas copies during switch animations'],
    description: [
      '在支持的浏览器中，开关可以从独立的离屏位图复制当前画面，其他开关可继续复用相同的绘制结果。',
      'On supported browsers, switches can copy the current frame from an offscreen bitmap and share matching results with other switches.',
    ],
  },
  {
    component: 'checkbox',
    version: '0.10.0',
    date: '2026-12-27',
    title: ['优化勾选动画的画面传递', 'Optimize frame transfers during checkbox animations'],
    description: [
      '在支持的浏览器中，复选框通过离屏位图传递动画画面，保留每一帧的填充和勾选动画。',
      'Where supported, checkboxes can transfer frames through offscreen bitmaps while preserving each step of the fill and check animations.',
    ],
  },
  {
    component: 'radio',
    version: '0.10.0',
    date: '2026-12-27',
    title: ['单选框适配离屏位图', 'Support offscreen bitmaps for radio buttons'],
    description: [
      '单选框可从独立位图更新画面，不支持离屏绘制时继续使用普通画布。',
      'Radio buttons can update from individual bitmaps and continue to use regular canvases when offscreen rendering is unavailable.',
    ],
  },
  {
    component: 'slider',
    version: '0.10.0',
    date: '2026-12-27',
    title: ['减少批量挂载滑块时的布局工作', 'Reduce layout work when mounting sliders together'],
    description: [
      '轨道宽度由画布独立跟踪，显示玻璃时只移除占位内容。保留键盘调节、触摸拖动和表单提交。',
      'The canvas tracks the measured rail width independently. Showing the glass removes only the placeholder, preserving keyboard, touch and form behavior.',
    ],
  },
  {
    component: 'switch',
    version: '0.10.0',
    date: '2026-12-27',
    title: ['缩小开关动画的画布复制范围', 'Copy a smaller region during switch animations'],
    description: [
      '开关按圆钮和阴影的实际边界更新画布。仅光照改变时，保留已经绘制的阴影。',
      'Switches update the canvas within the thumb and shadow bounds. Light-only changes keep the existing shadow.',
    ],
  },
  {
    component: 'checkbox',
    version: '0.10.0',
    date: '2026-12-27',
    title: ['复选框填充动画复用静止阴影', 'Keep stationary shadows during checkbox fills'],
    description: [
      '填充和勾选标记变化时，形状未变的玻璃透镜无需重复复制外围阴影。按压和缩放仍更新完整阴影范围。',
      'When only the fill and check mark change, the canvas retains the outer shadow. Presses and size changes still update its full extent.',
    ],
  },
  {
    component: 'slider',
    version: '0.10.0',
    date: '2026-12-27',
    title: ['联动滑块共用轨道纹理', 'Share track textures across linked sliders'],
    description: [
      '多个滑块同时更新时，相同轨道共用本帧的纹理。每个滑块仍按各自的按压和光照绘制，单独拖动时独立更新。',
      'Linked sliders reuse matching track textures within a frame. Each thumb retains its own lighting and press response, and can move independently.',
    ],
  },
  {
    component: 'switch',
    version: '0.10.0',
    date: '2026-12-27',
    title: ['多个开关复用首次绘制结果', 'Reuse the first render of matching switches'],
    description: [
      '同一帧内外观相同的开关可共用首次绘制结果。切换状态、尺寸或颜色后，各开关按自己的参数更新。',
      'Switches that look identical in the same frame can share their initial render. Each switch responds to its own state, size and color changes.',
    ],
  },
  {
    component: 'checkbox',
    version: '0.10.0',
    date: '2026-12-27',
    title: ['减少成组复选框的重复绘制', 'Reduce repeated drawing in checkbox groups'],
    description: [
      '同时挂载或联动更新时，相同的底色、填充和勾选标记只需绘制一次。焦点和按压反馈仍然独立。',
      'When checkboxes mount or change together, matching backgrounds, fills and check marks can be drawn once. Each checkbox keeps its own focus and press feedback.',
    ],
  },
  {
    component: 'slider',
    version: '0.10.0',
    date: '2026-12-27',
    title: ['减少拖动滑块时的布局和绘制开销', 'Reduce layout and drawing work during slider drags'],
    description: [
      '拖动时提前读取指针光照位置，根据滑块的实际模糊程度生成轨道纹理，并缩小画布复制区域。保留键盘、触屏和自定义光学参数。',
      'Dragging samples the pointer light before the value update. The slider builds texture levels for the current blur and copies a smaller canvas region, preserving keyboard, touch and custom optics.',
    ],
  },
  {
    component: 'select',
    version: '0.10.0',
    date: '2026-12-27',
    title: ['减少下拉列表展开后的滚动等待', 'Scroll sooner after opening a list'],
    description: [
      '纯文本选项减少了挂载工作。低帧率下，默认模式的展开和选项淡入会跟随实际经过的时间，最后一项淡入后即可滚动。',
      'Plain text options take less work to mount. At low frame rates the default opening motion and option fade advance together so scrolling can start as the last row settles.',
    ],
  },
  {
    component: 'menu',
    version: '0.10.0',
    date: '2026-12-27',
    title: ['长菜单适应可用高度，保留每项的点击区域', 'Keep long menus within the available space'],
    description: [
      '主菜单根据展开方向和可用空间限制列表高度，超出时可在菜单内滚动。默认展开方式下，预计超过一屏的数据菜单会提前准备面板玻璃。',
      'The main menu scrolls within the available space without shrinking rows. In grow mode, data menus expected to exceed the viewport height prepare the panel shader early.',
    ],
  },
  {
    component: 'input',
    version: '0.10.0',
    date: '2026-12-27',
    title: ['输入框可按校验类型显示错误并设置停留时间', 'Match input errors and set how long they stay visible'],
    description: [
      '可为必填、邮箱格式等错误分别设置文案，设为常驻或定时隐藏，并监听提示显隐。提示隐藏后，读屏软件仍能读取当前错误。',
      'Set separate messages for missing values and invalid formats, keep the pill visible or set a timeout, and listen for visibility changes. Screen readers retain the current error after the pill disappears.',
    ],
  },
  {
    component: 'carousel',
    version: '0.10.0',
    date: '2026-12-27',
    title: ['轮播两端支持可调的玻璃折射与色散', 'Adjust refraction and color separation at carousel edges'],
    description: [
      '横向和纵向轮播开启 bend 后可以调节边缘推移、放大和色散。fade 可独立设置淡出宽度和模糊。无法使用 WebGL2 时保留 SVG 效果。',
      'Use bend to tune displacement, magnification and color separation on horizontal or vertical carousels. Set fade width and blur separately. SVG remains the fallback without WebGL2.',
    ],
  },
  {
    component: 'accordion',
    version: '0.10.0',
    date: '2026-12-27',
    title: ['手风琴支持本地化按钮名称和键盘导航', 'Localized accordion controls and keyboard navigation'],
    description: [
      '可翻译上一项、下一项和关闭按钮的名称。上下方向键、Home 和 End 会跳过禁用项。关闭胶囊回答后，焦点回到对应标题。',
      'Localize the previous, next and close controls. Arrow keys, Home and End skip disabled items. Closing a pill returns focus to its heading.',
    ],
  },
  {
    component: 'toast',
    version: '0.10.0',
    date: '2026-12-27',
    title: ['通知区域支持本地化名称、等待播报和快捷键', 'Localize toast regions and pending announcements'],
    description: [
      '可设置通知区域与关闭按钮的名称，为不同队列指定快捷键。收起后隐藏的通知不再参与键盘导航，清空时焦点可回到原处。',
      'Name the region and dismiss button and set a shortcut per queue. Hidden toasts leave the tab order, and clearing the stack can return focus to the previous control.',
    ],
  },
  {
    component: 'dialog',
    version: '0.10.0',
    date: '2026-12-27',
    title: ['弹窗可等待异步操作，失败后原地重试', 'Wait for dialog actions and retry on failure'],
    description: [
      'GlassDialog 的确认操作可以返回 Promise。等待时阻止重复提交，失败时保留已填内容并显示自定义提示。长按钮放不下时自动纵排。',
      'Return a Promise from the confirm action to prevent duplicate submissions. On failure, keep the form and show a custom message. Long actions stack when space is tight.',
    ],
  },
  {
    component: 'dialog',
    version: '0.10.0',
    date: '2026-12-27',
    title: ['GlassDialogFooter 支持自适应多按钮布局', 'Adaptive action layouts with GlassDialogFooter'],
    description: [
      '在 actions 插槽中组合按钮。两个短按钮等宽并排，三个按钮自动纵排，也可以手动指定布局。',
      'Compose buttons in the actions slot. Two short labels share a row, three actions stack, and stack can override the layout.',
    ],
  },
  {
    component: 'dialog',
    version: '0.10.0',
    date: '2026-12-27',
    title: ['GlassDialogClose 支持独立操作和危险操作样式', 'Custom and destructive actions with GlassDialogClose'],
    description: [
      '为普通弹窗和警告弹窗中的按钮分别设置动作、等待文案和样式，区分取消、丢弃和保留。',
      'Set a handler, pending label and appearance on each button in a dialog or alert to distinguish cancel, discard and keep.',
    ],
  },
  {
    component: 'select',
    version: '0.10.0',
    date: '2026-12-27',
    title: ['选择框支持默认值和富内容搜索', 'Default selections and rich option search'],
    description: [
      '省略 v-model 时，GlassSelect 可自行管理选择，表单重置时恢复 defaultValue。搜索能匹配自定义选项的副标题，也可用 keywords 添加拼音和别名。',
      'GlassSelect can manage its selection without v-model and restore defaultValue on form reset. Search matches subtitles in custom options and aliases supplied in keywords.',
    ],
  },
  {
    component: 'input',
    version: '0.10.0',
    date: '2026-12-27',
    title: ['输入框支持原生属性和事件', 'Native attributes and events for GlassInput'],
    description: [
      '可直接设置自动填充、输入键盘、长度限制和无障碍名称，并监听输入、聚焦和键盘事件。玻璃外层仍用 class 设置样式。',
      'Set autocomplete, input mode, length limits and accessible names directly on GlassInput. Input, focus and keyboard listeners now receive native events. The class attribute still styles the glass.',
    ],
  },
  {
    component: 'tab-bar',
    version: '0.10.0',
    date: '2026-12-27',
    title: ['底部导航栏可以自行管理选中项', 'Let the tab bar manage its selection'],
    description: [
      '省略 v-model 时，GlassTabBar 从 defaultValue 或首个可用项开始。也可以继续由父组件或路由决定当前页。',
      'Without v-model, GlassTabBar starts at defaultValue or the first enabled item. A parent component or router can still control the current page.',
    ],
  },
  {
    component: 'tab-bar',
    version: '0.10.0',
    date: '2026-12-27',
    title: ['GlassTabBarPanel 保留每页的输入和滚动位置', 'GlassTabBarPanel preserves inputs and scroll positions'],
    description: [
      '在导航栏中为每项添加同值面板。拖动时原内容保持可见，松手后切换。需要重置内容的面板可将 keepMounted 设为 false。',
      'Add a panel with a matching value for each item. The current panel stays visible during a drag and switches on release. Set keepMounted to false to reset a panel on exit.',
    ],
  },
  {
    component: 'button',
    version: '0.10.0',
    date: '2026-12-27',
    title: ['单独显示的按钮可复用现有着色器', 'Reuse an existing shader for a standalone button'],
    description: [
      '页面上只有一个可融合的按钮时，按钮可以复用已有的玻璃着色器，减少首次显示前的编译。多个按钮靠近时仍会绘制融合效果。',
      'When only one button can participate in the melting effect, it can reuse a compatible glass shader to reduce startup work. Nearby buttons still blend together.',
    ],
  },
  {
    component: 'slide-to-confirm',
    version: '0.10.0',
    date: '2026-12-27',
    title: ['滑动确认按需加载玻璃着色器', 'Load the confirmation slider shader on demand'],
    description: [
      '滑动确认可与同页控件共用兼容的玻璃着色器，保留轨道局部更新，省去初始化时多余的编译。',
      'Slide to Confirm can share a compatible glass shader with other controls on the page, keeping partial track updates while avoiding an extra compilation at startup.',
    ],
  },
  {
    component: 'checkbox',
    version: '0.10.0',
    date: '2026-12-27',
    title: ['同步勾选时共享玻璃绘制结果', 'Share glass rendering for synchronized checkboxes'],
    description: [
      '同时勾选多个复选框时，外观和动画进度一致的复选框可以共用一次玻璃绘制。按压中的复选框仍独立响应。',
      'Checkboxes with matching appearance and animation progress can share a glass draw when toggled together. Pressed controls still respond independently.',
    ],
  },
  {
    component: 'slider',
    version: '0.10.0',
    date: '2026-12-27',
    title: ['减少联动滑块的重复绘制', 'Reduce repeated rendering for linked sliders'],
    description: [
      '多个滑块同步移动时，轨道和透镜一致的滑块可共用一帧的绘制结果。单独拖动时会更新各自的轨道。',
      'Linked sliders with matching tracks and lenses can share a draw within a frame. Each track updates independently when dragged separately.',
    ],
  },
  {
    component: 'switch',
    version: '0.10.0',
    date: '2026-12-27',
    title: ['分组绘制联动开关', 'Group synchronized switches for rendering'],
    description: [
      '同时切换多个开关时，即使中间穿插了其他样式的开关，外观一致的开关也可以成组绘制。',
      'Matching switches can render together when toggled in sync, even when switches with other styles appear between them.',
    ],
  },
  {
    component: 'select',
    version: '0.10.0',
    date: '2026-12-27',
    title: ['减少选择器动画中的背景处理', 'Reduce background work during Select animations'],
    description: [
      '选择器展开和收起时，背景未变化的画面可直接复用已有纹理，减少临时画布清空和重复的样式读取。',
      'Select reuses the existing texture when the background stays unchanged during opening and closing, reducing canvas clears and repeated style reads.',
    ],
  },
  {
    component: 'menu',
    version: '0.10.0',
    date: '2026-12-27',
    title: ['复用菜单背景和边缘反射的布局信息', 'Share layout measurements for Menu backgrounds and reflections'],
    description: [
      '菜单在同一次绘制中为背景和边缘反射共用布局测量结果。滚动或背景更新时仍会重新检查采样区域。',
      'Menu shares layout measurements between its background and rim reflection in the same draw. Scrolling or background updates still trigger a check of the sampled region.',
    ],
  },
  {
    component: 'card',
    version: '0.10.0',
    date: '2026-12-27',
    title: ['多张玻璃卡片复用磨砂效果', 'Reuse frosted backgrounds across card interactions'],
    description: [
      '交替按下多张卡片时，背景稳定的卡片可以各自保留磨砂效果。只有高光变化时可跳过重复计算，背景或尺寸改变后会重新绘制。卡片持续离屏后释放额外缓存。',
      'When you press different cards in turn, each can keep its own frosted background. Changes to the highlight alone can reuse it. The card redraws when its background or size changes and releases its extra cache after it stays offscreen.',
    ],
  },
  {
    component: 'select',
    version: '0.10.0',
    date: '2026-12-27',
    title: ['自定义选项和搜索无结果提示', 'Customize options and empty search results'],
    description: [
      '用 #option 在选项中展示头像、图标或副标题，用 #empty 自定义搜索无结果时的提示。搜索和默认触发器仍使用选项的 label。',
      'Use #option to show avatars, icons or subtitles in the list and #empty to customize the no-results message. Search and the default trigger still use each option’s label.',
    ],
  },
  {
    component: 'slider',
    version: '0.10.0',
    date: '2026-12-27',
    title: ['按滑块的模糊范围生成纹理', 'Limit slider textures to the blur range'],
    description: [
      '轨道根据透镜的模糊强度限制纹理层数，减少拖动时的重复计算。提高模糊强度或显示分辨率后会补齐所需层级。',
      'The track limits texture levels based on lens blur to reduce repeated work while dragging. Stronger blur or a higher display resolution can expand the range.',
    ],
  },
  {
    component: 'menu',
    version: '0.10.0',
    date: '2026-12-27',
    title: ['在窄屏上查看子菜单', 'Keep nested menus within narrow screens'],
    description: [
      '父菜单两侧都放不下完整子菜单时，子菜单向屏内移动，方便阅读和选择。空间充足时沿用原有方向。',
      'When neither side of a menu has enough room for a submenu, its options move into view. The usual placement is kept when space permits.',
    ],
  },
  {
    component: 'dropdown-menu',
    version: '0.10.0',
    date: '2026-12-27',
    title: ['避免下拉子菜单被屏幕边缘截断', 'Keep dropdown submenus in view'],
    description: [
      '下拉菜单中的嵌套选项会根据屏幕剩余空间调整位置。在手机上也能看清选项开头的文字。',
      'Nested dropdown options adjust to the available space so the start of each label stays readable on narrow screens.',
    ],
  },
  {
    component: 'search',
    version: '0.10.0',
    date: '2026-12-27',
    title: ['同步搜索结果的展开状态', 'Announce when search results are open'],
    description: [
      '搜索框使用结果列表的实际展开状态。清空查询并关闭列表后，辅助技术能读到已收起。窄屏示例也不再撑宽页面。',
      'The search input now reports whether its results are open. Assistive technology can detect when clearing the query closes the list. The example also fits narrow screens.',
    ],
  },
  {
    component: 'card',
    version: '0.10.0',
    date: '2026-12-27',
    title: ['释放反射纹理，保留磨砂后备绘制', 'Release reflections and keep the fallback for frosted cards'],
    description: [
      '卡片释放反射画面时，同时解除共享缓冲对该纹理的引用。无法建立磨砂预处理缓冲时，继续用主着色器绘制。',
      'When a card releases its reflections, the shared framebuffer also drops its texture reference. The main shader still draws the card if the frost prepass buffer cannot be created.',
    ],
  },
  {
    component: 'select',
    version: '0.10.0',
    date: '2026-12-27',
    title: ['按分组搜索紧凑型列表', 'Filter compact lists by group'],
    description: [
      '搜索组名后，紧凑型选择框只显示匹配的选项。即使不同组中有同名选项，键盘和触摸操作也会选中对应的值。',
      'Searching by group in a compact select shows only matching options. Keyboard and touch selection use the matching value even when two groups contain the same label.',
    ],
  },
  {
    component: 'checkbox',
    version: '0.10.0',
    date: '2026-12-27',
    title: ['缩小复选框动画的重绘范围', 'Redraw less of each checkbox during animation'],
    description: [
      '勾选或取消时，尽量只重绘发生变化的区域及其阴影。首次显示或尺寸变化时仍会完整刷新。',
      'Checking or clearing a box can redraw just the changing area and its shadows. The first paint and size changes still trigger a full refresh.',
    ],
  },
  {
    component: 'tabs',
    version: '0.10.0',
    date: '2026-12-27',
    title: ['清理标签图标的加载回调', 'Release tab icon callbacks after loading'],
    description: [
      '图标加载结束后及时释放旧的绘制回调。重复切换材质时，图标仍会跟随文字颜色变化。',
      'Tab icons release their drawing callbacks after loading and continue to follow the text color as you switch materials.',
    ],
  },
  {
    component: 'tab-bar',
    version: '0.10.0',
    date: '2026-12-27',
    title: ['释放导航图标的旧绘制回调', 'Release completed navigation icon callbacks'],
    description: [
      '导航图标加载完成或失败后会释放绘制回调，切换主题时继续复用已加载的图标。',
      'Navigation icons release callbacks after loading or failing. The tab bar keeps reusing loaded icons across theme changes.',
    ],
  },
  {
    component: 'select',
    version: '0.10.0',
    date: '2026-12-27',
    title: ['同步选项改名，恢复下拉列表操作', 'Keep selection labels current and lists usable'],
    description: [
      '选中项改名后，收起的选择框会显示新文字，并保留自定义标签格式。展开长列表时减少样式计算。即使 WebGL 在展开前中断，仍能选择选项并再次打开列表。',
      'The closed trigger reflects renamed options and respects custom label formatting. Opening a long list requires fewer style calculations. Options remain selectable and the list can reopen if WebGL is lost before opening.',
    ],
  },
  {
    component: 'switch',
    version: '0.10.0',
    date: '2026-12-27',
    title: ['减少多个开关同步变化时的重复绘制', 'Reuse identical draws when switches change together'],
    description: [
      '同一帧里相邻开关的大小、颜色、光照和动画进度一致时，可以复用刚绘制的画面。单独按下、改变颜色或切换一个开关时，其他开关仍保持自己的状态。',
      'Consecutive switches with matching size, color, lighting and animation state can reuse a draw within the same frame. Pressing, recoloring or toggling one switch keeps the others independent.',
    ],
  },
  {
    component: 'card',
    version: '0.10.0',
    date: '2026-12-27',
    title: ['复用静态背景和磨砂结果', 'Reuse static backdrops and frost passes'],
    description: [
      '重复采样得到相同的简单背景时，卡片可以跳过纹理上传。只有光照变化时也可复用上一次磨砂结果。动态背景仍按 live 设置刷新。',
      'Cards can skip texture uploads when repeated sampling yields the same simple background. Light changes alone can reuse the last frost pass. Live backgrounds still follow the live setting.',
    ],
  },
  {
    component: 'menu',
    version: '0.10.0',
    date: '2026-12-27',
    title: ['图形上下文中断后仍能操作菜单', 'Keep menus usable after a graphics context loss'],
    description: [
      '渲染中断时，菜单文字和选项仍可显示和操作。再次打开时，菜单和触发器会一起尝试恢复玻璃效果。',
      'Menu text and actions remain available after a rendering interruption. The menu and trigger try to restore their glass together on reopening.',
    ],
  },
  {
    component: 'dropdown-menu',
    version: '0.10.0',
    date: '2026-12-27',
    title: ['恢复下拉菜单的选项和焦点', 'Preserve dropdown actions and focus'],
    description: [
      'WebGL 中断后，仍可展开下拉菜单、执行操作，并在关闭时回到触发按钮。',
      'If WebGL is lost, you can still open the dropdown, choose an action and return focus to the trigger on close.',
    ],
  },
  {
    component: 'popover',
    version: '0.10.0',
    date: '2026-12-27',
    title: ['保留气泡内的操作', 'Keep popover actions available'],
    description: [
      '图形上下文中断后，气泡可以使用后备样式显示内容，内部按钮仍可点击。',
      'Popovers can show fallback styling after a graphics context loss so actions inside the panel stay available.',
    ],
  },
  {
    component: 'menu',
    version: '0.10.0',
    date: '2026-12-27',
    title: ['主菜单和子菜单沿用同一深色底色', 'Match dark menu and submenu panels'],
    description: [
      '深色背景下，hybrid 和 frosted 菜单面板默认使用 #333333，色罩强度为 70%。子菜单跟随主菜单的 surface，可在 GlassMenu 上指定 liquid 保留原来的黑色底色。',
      'On dark backgrounds, hybrid and frosted menus use a 70% #333333 tint. Submenus follow the parent menu. Set surface="liquid" on GlassMenu to keep the original black tint.',
    ],
  },
  {
    component: 'select',
    version: '0.10.0',
    date: '2026-12-27',
    title: ['下拉面板按材质选用深色底色', 'Use the selected surface for dark dropdown panels'],
    description: [
      '选择框使用 hybrid 或 frosted 时，深色背景上的选项面板采用 70% 的 #333333 色罩。GlassSelect 的 surface 优先于父级设置，默认的 liquid 保持原样。',
      'On dark backgrounds, the option panel uses a 70% #333333 tint for hybrid and frosted surfaces. The surface on GlassSelect overrides its provider. The liquid default is unchanged.',
    ],
  },
  {
    component: 'dialog',
    version: '0.10.0',
    date: '2026-12-27',
    title: ['对话框读取父级材质的深色底色', 'Use the provider surface for dark dialogs'],
    description: [
      '父级 GlassSurfaceProvider 选用 hybrid 或 frosted 时，深色对话框和警告框默认使用 70% 的 #333333 色罩。仍可用 tint 和 optics.dark 自定义面板。liquid 和浅色外观不变。',
      'With a hybrid or frosted GlassSurfaceProvider, dark dialogs and alerts default to a 70% #333333 tint. You can override it with tint and optics.dark. Liquid and light panels are unchanged.',
    ],
  },
  {
    component: 'dropdown-menu',
    version: '0.10.0',
    date: '2026-12-27',
    title: ['下拉菜单支持深灰色面板', 'Use dark gray dropdown menu panels'],
    description: [
      '深色背景下，hybrid 和 frosted 下拉菜单使用 70% 的 #333333 色罩。可以在 GlassDropdownMenu 上单独指定 surface="liquid"，保留黑色底色。',
      'On dark backgrounds, hybrid and frosted dropdown menus use a 70% #333333 tint. Set surface="liquid" on GlassDropdownMenu to keep the black tint for that menu.',
    ],
  },
  {
    component: 'popover',
    version: '0.10.0',
    date: '2026-12-27',
    title: ['气泡面板跟随材质切换深色底色', 'Match the dark popover tint to its surface'],
    description: [
      '气泡使用 hybrid 或 frosted 时，深色面板采用 70% 的 #333333 色罩。可通过 GlassPopover 的 surface 覆盖父级材质。默认 liquid 和浅色面板保持原样。',
      'Hybrid and frosted popovers use a 70% #333333 tint on dark backgrounds. Set surface on GlassPopover to override the provider. The default liquid surface and light panels are unchanged.',
    ],
  },
  {
    component: 'toast',
    version: '0.10.0',
    date: '2026-12-27',
    title: ['按通知区域设置深色卡片底色', 'Set the dark tint for a toast region'],
    description: [
      '将 GlassToaster 放在 hybrid 或 frosted 的 GlassSurfaceProvider 内，深色通知卡片默认使用 70% 的 #333333 色罩。仍可在 GlassToaster 上指定 tint 和 optics.dark。默认 liquid 不变。',
      'Wrap GlassToaster in a hybrid or frosted GlassSurfaceProvider to give dark toasts a 70% #333333 tint. You can still set tint and optics.dark on GlassToaster. The liquid default is unchanged.',
    ],
  },
  {
    component: 'accordion',
    version: '0.10.0',
    date: '2026-12-27',
    title: ['手风琴面板沿用父级的深色配色', 'Use the provider surface for dark accordion panels'],
    description: [
      'GlassSurfaceProvider 选用 hybrid 或 frosted 时，深色手风琴面板默认使用 70% 的 #333333 色罩。可用 tint 和 optics.dark 覆盖默认值，liquid 和浅色面板不变。',
      'With a hybrid or frosted GlassSurfaceProvider, dark accordion panels default to a 70% #333333 tint. Set tint and optics.dark to override it. Liquid and light panels are unchanged.',
    ],
  },
  {
    component: 'card',
    version: '0.10.0',
    date: '2026-12-27',
    title: ['单独跳过无法采样的背景', 'Skip unreadable sources in card backdrops'],
    description: [
      '跨域图片、视频或画布无法读取时，卡片仍可采样其他背景内容。动态画布和视频恢复可读后，下次采样会重新纳入画面。',
      'If the browser blocks access to an image, video or canvas, the card can still sample other sources. A video or canvas that becomes readable again can appear in the next snapshot.',
    ],
  },
  {
    component: 'action-button',
    version: '0.10.0',
    date: '2026-12-27',
    title: ['快速滚动后恢复操作按钮的玻璃', 'Resume action button rendering after fast scrolling'],
    description: [
      '同一批通知中按钮先离开再进入视口时，玻璃按最后一次可见状态绘制。',
      'When an action button leaves and reenters the viewport in one batch of notifications, its glass follows the last reported state.',
    ],
  },
  {
    component: 'button-group',
    version: '0.10.0',
    date: '2026-12-27',
    title: ['回收离屏工具栏的背景', 'Release offscreen toolbar backdrops'],
    description: [
      '按钮组持续离屏约两秒后可释放背景快照。快速滚回时仍可复用原有缓存。',
      'A button group can release its snapshot after about two seconds offscreen. Scrolling back sooner lets it reuse the cached backdrop.',
    ],
  },
  {
    component: 'swipe-list',
    version: '0.10.0',
    date: '2026-12-27',
    title: ['回收长列表中离屏卡片的快照', 'Release offscreen snapshots in swipe lists'],
    description: [
      '仍挂载的列表卡片持续离屏后会释放背景快照。返回视口时保留上次画面，直到新背景就绪。',
      'Mounted list cards release their snapshots after staying offscreen. On return, the last frame stays visible until the new backdrop is ready.',
    ],
  },
  {
    component: 'input',
    version: '0.10.0',
    date: '2026-12-27',
    title: ['快速滚动后恢复输入框玻璃', 'Restore input glass after fast scrolling'],
    description: [
      '输入框短时间内反复进出视口时，按最新的可见状态恢复绘制，输入值保持不变。',
      'When a field moves in and out of view quickly, the glass follows its latest visibility and the input keeps its value.',
    ],
  },
  {
    component: 'search',
    version: '0.10.0',
    date: '2026-12-27',
    title: ['搜索框返回视口后重新采样背景', 'Refresh search backdrops on return'],
    description: [
      '搜索框持续离屏后可释放玻璃纹理，返回时重新采样背景，保留当前关键词。',
      'Search fields can release glass textures while offscreen and sample the backdrop again on return while keeping the query.',
    ],
  },
  {
    component: 'sheet',
    version: '0.10.0',
    date: '2026-12-27',
    title: ['底部抽屉跳过无法读取的媒体', 'Skip unreadable media behind a sheet'],
    description: [
      '抽屉采样页面背景时，浏览器禁止读取的图片、视频或画布不会中断其他背景内容的绘制。',
      'When a sheet samples the page, a browser restriction on one image, video or canvas no longer interrupts rendering of the rest of the backdrop.',
    ],
  },
  {
    component: 'radio',
    version: '0.10.0',
    date: '2026-12-26',
    title: ['稳定缩放后的单选框边缘', 'Keep radio edges stable after resizing'],
    description: [
      '修复分数像素比下，同页其他控件变大后重新挂载单选框时，玻璃边缘的抗锯齿可能变化的问题。',
      'Radio buttons retain the same edge smoothing when remounted after another control grows at a fractional pixel ratio.',
    ],
  },
  {
    component: 'switch',
    version: '0.10.0',
    date: '2026-12-26',
    title: ['固定开关的绘制原点', 'Keep the switch drawing origin stable'],
    description: [
      '开关与不同尺寸的控件共用画布时，其他控件调整大小不会移动开关的绘制原点。',
      'Resizing another control on the shared canvas keeps the switch rendering origin fixed.',
    ],
  },
  {
    component: 'checkbox',
    version: '0.10.0',
    date: '2026-12-26',
    title: ['稳定复选框的绘制原点', 'Keep checkbox redraws aligned'],
    description: [
      '复选框局部上传填充和勾号的变化。其他控件改变尺寸时，复选框的绘制原点保持不变。',
      'Checkboxes upload changes to the fill and checkmark. The rendering origin stays fixed when another control changes size.',
    ],
  },
  {
    component: 'select',
    version: '0.10.0',
    date: '2026-12-26',
    title: ['减少下拉面板展开时的重复绘制', 'Reduce redundant drawing while opening Select'],
    description: [
      '面板和选择框共享同一帧的颜色与位置读取，着色器编译期间减少样式查询，背景不变时直接复用已有纹理。',
      'The dropdown and trigger share colour and layout reads within each frame. Select avoids repeated style checks during shader compilation and reuses unchanged backdrop textures.',
    ],
  },
  {
    component: 'slider',
    version: '0.10.0',
    date: '2026-12-26',
    title: ['减少拖动时的重复计算', 'Reduce work during slider drags'],
    description: [
      '拖动时复用轨道尺寸和透镜参数，同页静止的滑块可跳过弹簧计算。保留原有拖动曲线和键盘步进。',
      'Dragging reuses track geometry and lens settings. Settled sliders skip spring calculations while preserving the drag curve and keyboard steps.',
    ],
  },
  {
    component: 'button',
    version: '0.10.0',
    date: '2026-12-26',
    title: ['按钮离屏后释放背景快照', 'Release offscreen button snapshots'],
    description: [
      '按钮持续离屏后会释放背景和反射纹理。快速滚回时可复用缓存，长时间离开后保留最后一帧直到新画面就绪。',
      'Buttons release backdrop and reflection textures after staying offscreen. A quick return reuses the cache, and the last frame stays visible until the next draw.',
    ],
  },
  {
    component: 'select',
    version: '0.10.0',
    date: '2026-12-26',
    title: ['释放隐藏的下拉面板快照', 'Release hidden select snapshots'],
    description: [
      '下拉面板收起后可回收隐藏图层，选择框和面板分别管理背景，保留收起动画。',
      'The trigger and panel manage their own backdrops. Hidden layers can be released after the closing animation.',
    ],
  },
  {
    component: 'menu',
    version: '0.10.0',
    date: '2026-12-26',
    title: ['收起后回收菜单背景', 'Release hidden menu backdrops'],
    description: [
      '菜单首次绘制时按需创建背景，关闭动画结束后可释放隐藏的快照。',
      'The menu creates its backdrop on first draw and can release hidden snapshots after the exit animation.',
    ],
  },
  {
    component: 'dropdown-menu',
    version: '0.10.0',
    date: '2026-12-26',
    title: ['按需分配下拉菜单画布', 'Allocate dropdown canvases on demand'],
    description: [
      '尚未绘制的下拉菜单不占用默认画布尺寸。持续隐藏后，下次打开会重新采集背景。',
      'The dropdown starts with an empty canvas and refreshes its backdrop when reopened after a prolonged absence.',
    ],
  },
  {
    component: 'popover',
    version: '0.10.0',
    date: '2026-12-26',
    title: ['回收隐藏的气泡背景', 'Release hidden popover backgrounds'],
    description: [
      '气泡隐藏后可释放背景纹理，触发按钮仍保留自己的画面。',
      'Hidden popovers can release their textures while the trigger retains its own frame.',
    ],
  },
  {
    component: 'slider',
    version: '0.10.0',
    date: '2026-12-26',
    title: ['释放离屏滑块的轨道缓存', 'Release offscreen slider track caches'],
    description: [
      '滑块长时间离屏后会释放轨道画布和纹理，返回时根据当前值重新绘制。',
      'After a slider stays offscreen, the track canvas and texture are released and rebuilt from the current value on return.',
    ],
  },
  {
    component: 'switch',
    version: '0.10.0',
    date: '2026-12-26',
    title: ['回收离屏开关的背景纹理', 'Release offscreen switch textures'],
    description: [
      '开关持续离屏后释放私有背景，返回时按当前开关状态重建。',
      'A switch can release its private backdrop offscreen and rebuild it from the current state on return.',
    ],
  },
  {
    component: 'checkbox',
    version: '0.10.0',
    date: '2026-12-26',
    title: ['回收离屏复选框的绘制缓存', 'Release offscreen checkbox caches'],
    description: [
      '持续离屏的复选框会释放填充和勾号缓存，保留选中状态。',
      'Checkboxes release cached fill and checkmark layers while offscreen and keep their checked state.',
    ],
  },
  {
    component: 'radio',
    version: '0.10.0',
    date: '2026-12-26',
    title: ['回收离屏单选框的绘制缓存', 'Release offscreen radio caches'],
    description: [
      '单选框持续离屏后释放私有画布和纹理，不改变选中项。',
      'Radio controls release private canvases and textures after staying offscreen and retain their selection.',
    ],
  },
  {
    component: 'tabs',
    version: '0.10.0',
    date: '2026-12-26',
    title: ['释放离屏标签透镜的快照', 'Release offscreen tab lens snapshots'],
    description: [
      '标签持续离屏后回收透镜背景，返回后再次切换会读取当前内容。',
      'The lens discards its backdrop after the tabs stay offscreen and reads current content on the next switch.',
    ],
  },
  {
    component: 'tab-bar',
    version: '0.10.0',
    date: '2026-12-26',
    title: ['回收离屏导航栏的图层', 'Release offscreen navigation layers'],
    description: [
      '导航栏离开视口一段时间后，透镜可以释放背景和文字图层。',
      'The navigation lens can discard its backdrop and label layers after the bar stays offscreen.',
    ],
  },
  {
    component: 'badge',
    version: '0.10.0',
    date: '2026-12-26',
    title: ['释放离屏徽标的背景缓存', 'Release offscreen badge backdrops'],
    description: [
      '徽标长时间离屏后释放背景快照，再次显示时重新采集。',
      'Badges release their background snapshots after staying offscreen and refresh them on return.',
    ],
  },
  {
    component: 'slide-to-confirm',
    version: '0.10.0',
    date: '2026-12-26',
    title: ['释放离屏滑动确认的高光缓存', 'Release offscreen confirmation highlights'],
    description: [
      '滑动确认持续离屏后释放文字高光缓存，保留确认状态。',
      'The slider releases cached label highlights offscreen and preserves the confirmation state.',
    ],
  },
  {
    component: 'button',
    version: '0.10.0',
    date: '2026-12-26',
    title: ['快速滚动后正常显示玻璃', 'Show glass after fast scrolling'],
    description: [
      '按钮按最后一次可见状态绘制。背景画布变为跨域不可读时会跳过该画布，其他玻璃仍能更新。',
      'Buttons draw using their latest visibility. If a background canvas becomes unreadable, other glass can keep updating.',
    ],
  },
  {
    component: 'select',
    version: '0.10.0',
    date: '2026-12-26',
    title: ['滚动后恢复选择框玻璃', 'Restore select glass after scrolling'],
    description: [
      '选择框和选项重新进入视口时，按最终可见状态更新玻璃。',
      'The trigger and options use their final visibility when returning to the viewport.',
    ],
  },
  {
    component: 'menu',
    version: '0.10.0',
    date: '2026-12-26',
    title: ['恢复菜单玻璃绘制', 'Resume menu rendering'],
    description: [
      '快速滚动后，菜单按最新的可见状态绘制。',
      'The menu uses the latest visibility after rapid scrolling.',
    ],
  },
  {
    component: 'dropdown-menu',
    version: '0.10.0',
    date: '2026-12-26',
    title: ['恢复下拉菜单玻璃绘制', 'Resume dropdown rendering'],
    description: [
      '菜单在同一帧内离开并返回视口时仍可显示玻璃。',
      'Dropdown glass can render after leaving and returning to the viewport within a frame.',
    ],
  },
  {
    component: 'popover',
    version: '0.10.0',
    date: '2026-12-26',
    title: ['恢复气泡玻璃绘制', 'Resume popover rendering'],
    description: [
      '触发器快速移出再移入视口后，气泡按最新可见状态绘制。',
      'Popovers follow the latest visibility when the trigger quickly leaves and reenters the viewport.',
    ],
  },
  {
    component: 'tabs',
    version: '0.10.0',
    date: '2026-12-26',
    title: ['滚动后恢复标签透镜', 'Restore the tab lens after scrolling'],
    description: [
      '快速滚动后，标签透镜按最终可见状态响应切换。',
      'The lens uses the final visibility when switching tabs after a fast scroll.',
    ],
  },
  {
    component: 'tab-bar',
    version: '0.10.0',
    date: '2026-12-26',
    title: ['滚动后恢复导航透镜', 'Restore the navigation lens after scrolling'],
    description: [
      '导航栏快速回到视口后，拖动仍可显示透镜。',
      'The drag lens remains available when the bar quickly returns to view.',
    ],
  },
  {
    component: 'badge',
    version: '0.10.0',
    date: '2026-12-26',
    title: ['恢复徽标绘制', 'Resume badge rendering'],
    description: [
      '快速滚动后可见的徽标继续绘制玻璃。',
      'Visible badges keep rendering after rapid scrolling.',
    ],
  },
  {
    component: 'slide-to-confirm',
    version: '0.10.0',
    date: '2026-12-26',
    title: ['滚动后恢复确认滑块', 'Resume the confirmation thumb'],
    description: [
      '滑块离开并快速返回视口时可恢复玻璃效果。',
      'The thumb resumes drawing glass when it quickly returns to view.',
    ],
  },
  {
    component: 'carousel',
    version: '0.10.0',
    date: '2026-12-26',
    title: ['显示重新进入视口的轮播控件', 'Reveal carousel controls on reentry'],
    description: [
      '轮播快速移回视口后，仍能显示操作控件。',
      'Controls appear even if the carousel returns to view in the same visibility update.',
    ],
  },
  {
    component: 'thinking-orbs',
    version: '0.10.0',
    date: '2026-12-26',
    title: ['按最新可见状态播放粒子动画', 'Follow the latest orb visibility'],
    description: [
      '快速滚动后，可见的思考球恢复动画，离屏时暂停。',
      'After rapid scrolling, visible orbs animate and offscreen orbs pause.',
    ],
  },
  {
    component: 'slider',
    version: '0.10.0',
    date: '2026-12-26',
    title: ['按最新可见状态更新滚动数字', 'Follow visibility when rolling digits'],
    description: [
      '开启数值滚动时，计数器按最后一次可见状态决定是否播放动画。',
      'When rolling values are enabled, the counter uses the latest visibility to decide whether to animate.',
    ],
  },
  {
    component: 'tabs',
    version: '0.10.0',
    date: '2026-12-26',
    title: ['切换标签时复用未变化的纹理', 'Reuse unchanged textures while switching tabs'],
    description: [
      '移动透镜分别检查底图和标签，只上传变化的图层。拖动时修改文字、图标或样式，透镜中的内容也会更新。',
      'The moving lens checks the backdrop and labels separately and uploads only changed layers. Text, icon and style changes remain visible during a drag.',
    ],
  },
  {
    component: 'tab-bar',
    version: '0.10.0',
    date: '2026-12-26',
    title: ['减少导航栏拖动时的纹理上传', 'Fewer texture uploads while dragging the tab bar'],
    description: [
      '透镜移动时复用未变化的图标和文字，背景仍跟随导航栏的拉伸和回弹。更新内容或改变尺寸时会重新绘制。',
      'The lens reuses unchanged icons and labels as the background follows the bar through stretch and rebound. Content and size changes trigger a redraw.',
    ],
  },
  {
    component: 'sweep',
    version: '0.10.0',
    date: '2026-12-26',
    title: ['减少首次扫幕的主线程等待', 'Less blocking on the first sweep'],
    description: [
      '波纹的四个着色程序一起提交，波纹和备用色带都在动画帧中检查链接进度。若转场已接手但着色器准备失败，任务成功后仍会更新页面一次。',
      'The wave submits all four programs together. Both the wave and fallback band check link progress on animation frames. If preparation fails after a sweep starts, successful work still updates the page once.',
    ],
  },
  {
    component: 'toast',
    version: '0.10.0',
    date: '2026-12-26',
    title: ['异步准备轻提示的聚拢效果', 'Prepare the toast gather effect asynchronously'],
    description: [
      '首次触发时，页面聚拢效果在动画帧中等待着色器就绪。就绪后跟随轻提示当前的入场进度，连续触发时复用同一程序。',
      'The gather effect checks shader readiness on animation frames, joins the toast at its current entrance progress and reuses the program for subsequent notifications.',
    ],
  },
  {
    component: 'slider',
    version: '0.10.0',
    date: '2026-12-26',
    title: ['减少滑块拖动时的重绘', 'Smaller redraws while dragging'],
    description: [
      '拖动时只更新轨道填充变化的区域，重绘范围覆盖滑块移动前后的位置和阴影。松手回弹时可复用已绘制的轨道。',
      'Dragging updates just the changed part of the track and redraws the thumb and its shadow across their old and new positions. The release animation reuses the track once its fill settles.',
    ],
  },
  {
    component: 'switch',
    version: '0.10.0',
    date: '2026-12-26',
    title: ['缩小开关切换时的绘制范围', 'Smaller redraws when toggling'],
    description: [
      '切换和拖动时只重绘滑块、阴影和轨道发生变化的区域。轨道颜色稳定后，滑块继续运动时无需重复上传背景。',
      'Toggling and dragging redraw only the affected parts of the thumb, shadow and track. Once the track color settles, the thumb can keep moving without uploading the background again.',
    ],
  },
  {
    component: 'checkbox',
    version: '0.10.0',
    date: '2026-12-26',
    title: ['减少勾选动画的纹理上传', 'Fewer texture uploads when checking a box'],
    description: [
      '填充和勾号变化时只上传方框所在的区域。按压和回弹时可复用未变化的背景，保留原有的玻璃和阴影效果。',
      'Changes to the fill and check mark upload just the box area. Press and release animations reuse unchanged backgrounds while preserving the glass and shadows.',
    ],
  },
  {
    component: 'radio',
    version: '0.10.0',
    date: '2026-12-26',
    title: ['单选按钮跟随分组样式更新', 'Radio buttons reflect group style changes'],
    description: [
      '运行时调整分组的强调色或膨胀幅度，单选按钮会立即刷新，无需再次切换选项。',
      'Changing the group accent or swell now refreshes radio buttons without waiting for another selection.',
    ],
  },
  {
    component: 'select',
    version: '0.10.0',
    date: '2026-12-26',
    title: ['缩短首次展开的玻璃等待时间', 'Faster glass on first open'],
    description: [
      '选择框和下拉面板按需编译更精简的渲染程序，首次展开时更早看到玻璃效果。长列表中同时出现的选项共享动画样式，减少等候滚动的时间。',
      'The trigger and dropdown compile smaller shaders on demand so glass appears sooner. Options that appear together in long lists share animation styles, reducing the wait to scroll.',
    ],
  },
  {
    component: 'button',
    version: '0.10.0',
    date: '2026-12-26',
    title: ['更早显示按钮玻璃', 'Earlier glass on buttons'],
    description: [
      '普通按钮首次绘制时只编译所需的玻璃效果，保留按压反馈和相邻按钮的融合效果。使用特殊光学参数时仍可使用完整的渲染程序。',
      'Standard buttons compile a smaller shader for the first draw while retaining press feedback and blending between neighbors. Custom optics can still use the full shader.',
    ],
  },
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
