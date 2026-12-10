import { computed, defineAsyncComponent, type Component } from 'vue'
import type { ComponentSlug } from './catalog'
import { packageName } from './install'
import { locale, t } from './locale'

type ApiRow = readonly [name: string, type: string, description: string]
interface ComponentDoc {
  use: string
  example?: string
  accessibility: readonly string[]
  api: readonly ApiRow[]
}

export const componentDocs = computed(() => ({
  button: {
    use: t('适合单次操作，例如播放、保存和工具栏动作。透明玻璃会折射后方的图像与纹理，着色版本从按钮的背景色取色。', 'Use it for one-off actions such as playing, saving, or triggering a toolbar action. Clear glass refracts images and textures behind it, while tinted glass takes its color from the button background.'),
    example: t('按钮属性并排对比', 'Button props side by side'),
    accessibility: [t('原生按钮支持 Enter 和空格。只有图标时，应提供 aria-label。', 'Native buttons support Enter and Space. Give icon-only buttons an aria-label.'), t('播放这类可切换操作使用 aria-pressed 表达当前状态。表单提交按钮应明确设置 type="submit"。', 'For toggles such as playback, use aria-pressed to expose the current state. Set type="submit" on form submit buttons.')],
    api: [
      ['material / variant', "'clear' | 'tinted'", t('透明或着色玻璃。variant 是 material 的别名，默认 clear。', 'Clear or tinted glass. variant is an alias for material, which defaults to clear.')],
      ['size', "'sm' | 'md' | 'lg' | 'xl'", t('默认 md。', 'Defaults to md.')],
      ['iconPosition', "'start' | 'end'", t('图标的位置，默认 end。', 'Icon position. Defaults to end.')],
      ['pull / tint / tempo', 'boolean / number / GlassTempo', t('是否允许拉动、玻璃色罩强度、动效节奏。pull 默认 true。', 'Whether dragging is enabled, the tint strength, and the animation tempo. pull defaults to true.')],
      ['type / disabled', "'button' | 'submit' | 'reset' / boolean", t('原生按钮类型与禁用状态。', 'Native button type and disabled state.')],
      [t('默认 / icon / render', 'default / icon / render'), 'slots', t('按钮文字、图标及用于渲染自定义元素的 UI SDK 插槽。', 'Button text, icons, and the UI SDK slot for rendering a custom element.')],
      ['@click', 'MouseEvent', t('按钮激活时触发。', 'Emitted when the button is activated.')],
    ],
  },
  'action-button': {
    use: t('当一次异步操作的进度与结果需要留在按钮上时使用，例如部署、发布或提交。将请求函数传给 action，失败时可重试。', 'Use this when the button should show progress and the outcome of an asynchronous action, such as deploying, publishing, or submitting. Pass the request function to action to allow retries.'),
    example: t('发布失败后重试', 'Retry after a failed publish'),
    accessibility: [t('用可见文字说明动作，并分别提供进行中、成功和重试提示。', 'Use visible text to describe the action and show separate messages for progress, success, and retry.'), t('用 Enter 或空格激活。请求进行中会锁定再次执行，成功后可用 reset() 恢复。', 'Activate with Enter or Space. The button prevents duplicate requests while busy, and reset() restores it after success.')],
    api: [
      ['action / onAction', '() => unknown | Promise<unknown>', t('要执行的操作。返回 Promise 时等待结果。', 'The action to run. A returned Promise is awaited.')],
      ['label / pendingLabel / successLabel', 'string', t('操作前、等待中和成功后的文字。', 'Text shown before, during, and after the action.')],
      ['errorLabel / retryLabel', 'string', t('失败状态和重试操作的文字。', 'Text for failures and retries.')],
      ['resetAfter / resetKey / reset()', 'number / unknown / () => void', t('成功后自动重置的毫秒数、外部重置标识和实例方法。', 'Automatic reset delay in milliseconds, external reset key, and instance method.')],
      ['sweep', 'boolean | GlassActionSweep', t('成功时播放页面过渡，可设置 from、colors、tune 和 change。', 'Play a page transition on success, with optional from, colors, tune, and change settings.')],
      ['material / tint / size', 'GlassMaterial / number / sm | md | lg', t('玻璃材质、色罩和尺寸。', 'Glass material, tint, and size.')],
      ['type / disabled', "'button' | 'submit' | 'reset' / boolean", t('原生按钮选项。', 'Native button options.')],
      ['@success / @error / @action-error', '() => void / (error: unknown) => void', t('异步操作的完成或失败事件。', 'Success and failure events for the asynchronous action.')],
    ],
  },
  tabs: {
    use: t('在同一处切换少量互斥视图，例如距离统计的日、周、月、年。用 v-model 保存选中项的 value，方向可设为水平或垂直。', 'Switch between a small set of mutually exclusive views, such as daily, weekly, monthly, and yearly stats. Bind the selected value with v-model and choose horizontal or vertical orientation.'),
    example: t('纵向工具组', 'Vertical tool group'),
    accessibility: [t('选项使用单选组语义。Tab 进入控件，水平组用左右方向键，垂直组用上下方向键。', 'Options use radio group semantics. Enter with Tab, then use left and right arrows horizontally or up and down vertically.'), t('为每组提供描述用途的 label，为每项提供可读文字。', 'Describe the purpose of the group with label and give each option readable text.')],
    api: [
      ['v-model / options', 'string | null / { value, label, aria-label? }[]', t('当前选中的值和可选项。', 'The selected value and available options.')],
      ['label / name', 'string', t('组的可访问名称及表单字段名。', 'Accessible group name and form field name.')],
      ['orientation / size', "'horizontal' | 'vertical' / sm | md | lg", t('方向和尺寸，默认 horizontal、md。', 'Orientation and size. Defaults to horizontal and md.')],
      ['highlightClassName', 'string', t('静止时选中背景的样式类。', 'CSS class for the selected background at rest.')],
    ],
  },
  badge: {
    use: t('在卡片或列表标题旁标记短状态，例如新功能、测试版或已上线。把关键状态同时写在正文中，方便快速阅读。', 'Show a short status beside a card or list heading, such as New, Beta, or Live. Repeat essential status information in the main text.'),
    example: t('六种状态色', 'Six status colors'),
    accessibility: [t('使用简短、可理解的 text，颜色只作辅助。', 'Use short, clear text and let color reinforce the meaning.'), t('徽标用于展示状态，不需要进入键盘焦点顺序。', 'Badges display status and stay out of the keyboard tab order.')],
    api: [
      ['text', 'string', t('徽标显示的文字。', 'The text displayed by the badge.')],
      ['speed', 'number', t('每秒滚动圈数，默认 0.4。', 'Scroll cycles per second. Defaults to 0.4.')],
      ['dotColor / tint', 'string / number', t('分隔点颜色和玻璃色罩强度，tint 默认 0.82。', 'Separator color and glass tint strength. tint defaults to 0.82.')],
    ],
  },
  'slide-to-confirm': {
    use: t('用于需要用户明确完成手势的操作。通过 onConfirm 执行操作，可返回 Promise 来展示等待状态。轨道宽度由外层容器决定。', 'Use for actions that require a deliberate gesture. Run the action in onConfirm, which can return a Promise to show a pending state. The outer container sets the track width.'),
    example: t('填充轨道与异步确认', 'Filled track and async confirmation'),
    accessibility: [t('滑块具备 slider 语义。聚焦后可按住空格或 Enter，或用方向键调整，End 可移到末端。', 'The control uses slider semantics. When focused, hold Space or Enter, use the arrow keys, or press End to reach the end.'), t('label 应写清确认什么。等待、成功和错误给出文字，减少动态效果偏好下会简化动效。', 'The label should explain what is being confirmed. Provide text for pending, success, and failure states. The component simplifies motion for reduced-motion preferences.')],
    api: [
      ['onConfirm / onConfirmError', '() => unknown / (error: unknown) => void', t('确认操作及失败通知。失败后滑块回到起点。', 'Confirmation action and error notification. The thumb returns to the start on failure.')],
      ['label / pendingLabel / successLabel', 'string', t('指令、等待和成功文案，confirmedLabel 是成功文案的别名。', 'Instruction, pending, and success text. confirmedLabel is an alias for the success text.')],
      ['errorLabel', 'string', t('确认失败后显示的提示。', 'Text displayed after a failed confirmation.')],
      ['threshold / resetAfter', 'number', t('允许松手确认的比例默认 0.9。resetAfter 是成功后复位毫秒数。', 'The release-to-confirm threshold defaults to 0.9. resetAfter is the reset delay in milliseconds after success.')],
      ['fill / fillClassName / mirror', 'boolean / string / boolean', t('轨道填充、填充颜色样式和拖动时镜面反射。', 'Track fill, fill styling, and mirrored reflections while dragging.')],
      ['hint / shimmer / disabled', 'boolean', t('提示动作、文字闪光、禁用滑块。', 'Gesture hint, shimmering text, and disabled state.')],
      ['size / icon / reset()', "sm | md | lg | xl / slot / () => void", t('轨道尺寸、箭头插槽和恢复方法。', 'Track size, arrow slot, and reset method.')],
    ],
  },
  card: {
    use: t('让天气、日程或播放信息浮在色块、图案或图片上。玻璃表面会柔化背景，边缘会折弯背景轮廓。背景移动时，可以开启 live 让折射跟着更新。', 'Place weather, schedule, or playback information over colors, patterns, or images. The surface softens the background and its edges bend the outlines. Enable live when the backdrop moves.'),
    example: t('清透与磨砂', 'Clear and frosted glass'),
    accessibility: [t('玻璃表面本身是装饰。内容使用正常的标题、列表、链接或按钮。', 'The glass is decorative. Use standard headings, lists, links, or buttons for the content.'), t('检查实际背景上的文字对比度。可调整 tint 和 blur，保持文字可读。示例背景会遵循减少动态效果偏好。', 'Check text contrast against the real backdrop. Adjust tint and blur for readability. The demo backdrop respects reduced-motion preferences.')],
    api: [
      ['material', "'clear' | 'tinted'", t('默认 clear。', 'Defaults to clear.')],
      ['tint / blur', 'number', t('色罩强度默认浅色 0.62、深色 0.64。模糊默认 3 px。', 'The default tint is 0.62 in light mode and 0.64 in dark mode. Blur defaults to 3 px.')],
      ['live / optics', 'boolean / GlassOptics', t('是否持续采样背景，以及自定义光学参数。', 'Continuous backdrop sampling and custom optics.')],
      [t('默认', 'default'), 'slot', t('卡片内容。', 'Card content.')],
    ],
  },
  slider: {
    use: t('调整连续数值，例如亮度、音量或不透明度。用 min、max、step 定义范围，v-model 返回数值。', 'Adjust a continuous value such as brightness, volume, or opacity. Use min, max, and step to define the range. v-model holds a number.'),
    example: t('亮度、音量与光学参数', 'Brightness, volume, and optics'),
    accessibility: [t('实际控制使用原生范围输入。聚焦后可以用方向键调整，Home 和 End 到达边界。', 'The control uses a native range input. Use the arrow keys to adjust it, or Home and End to reach the limits.'), t('label 应注明调整的项目。需要单位时，可在外层提供文字说明。', 'Name what the slider adjusts with label. Use surrounding text to explain the unit when needed.')],
    api: [
      ['v-model / min / max / step', 'number', t('当前值、下限、上限及步长。范围默认 0 到 100，步长 1。', 'Current value, minimum, maximum, and step. The default range is 0 to 100, with a step of 1.')],
      ['label / name', 'string', t('语义标签及表单字段名。', 'Accessible label and form field name.')],
      ['color / theme / size', "string / light | dark / sm | md | lg | xl", t('轨道填充、配色和尺寸。', 'Track fill, color, and size.')],
      ['showValue / disabled', 'boolean', t('是否显示读数与是否禁用。', 'Whether to show the value or disable the control.')],
      ['restFrost / lensScale / refraction / dispersion', 'number', t('静止磨砂、透镜大小、折射强度及色散。', 'Frost at rest, lens size, refraction strength, and dispersion.')],
      ['rimIntensity / magnification / motionStretch / motionSmoothing / pressSpeed / pressBounce', 'number', t('边缘、放大及拖动和按压物理参数。', 'Rim, magnification, and drag and press physics.')],
    ],
  },
  switch: {
    use: t('表示切换后立即生效的二选一设置，例如通知和声音。用 v-model 连接布尔状态，description 补充设置影响。', 'Use for an on/off setting that takes effect immediately, such as notifications or sounds. Bind a boolean with v-model and use description to explain the effect.'),
    example: t('通知与声音设置', 'Notification and sound settings'),
    accessibility: [t('聚焦后用空格切换，点击文字也可操作。辅助技术会读取开关名称和开关状态。', 'Toggle with Space while focused or by clicking the text. Assistive technology reads the name and current switch state.'), t('标签在两种状态下保持一致，用描述解释打开或关闭的效果。', 'Use the same label in both states and explain what enabling or disabling the switch does in its description.')],
    api: [
      ['v-model', 'boolean', t('当前开关状态。', 'Current switch state.')],
      ['label / description / name', 'string', t('标签、辅助说明和表单字段名。', 'Label, supporting description, and form field name.')],
      ['theme / color / size / labelSide', "light | dark / string / sm | md | lg / left | right", t('主题、开启颜色、尺寸和标签位置。', 'Theme, active color, size, and label position.')],
      ['disabled', 'boolean', t('禁用开关。', 'Disable the switch.')],
      ['lensScale / refraction / knobBounce', 'number', t('透镜大小、折射强度和滑块回弹。', 'Lens size, refraction strength, and thumb rebound.')],
    ],
  },
  checkbox: {
    use: t('用于在表单中勾选独立选项，或等用户提交后一起保存。方形和圆形外观都使用同一布尔状态。', 'Select independent form options, or collect changes until submission. Both shapes use the same boolean state.'),
    example: t('记住设备与圆形复选框', 'Remember this device and a circular checkbox'),
    accessibility: [t('用 Tab 聚焦、空格勾选。label 关联实际输入控件，可点击文字。', 'Use Tab to focus and Space to toggle. The label is linked to the input and can be clicked.'), t('必选项用 required 表达，可用 description 提供额外说明。', 'Use required for mandatory options and description for additional context.')],
    api: [
      ['v-model', 'boolean', t('勾选状态。', 'Checked state.')],
      ['label / description / name', 'string', t('标签、说明和表单字段名。', 'Label, description, and form field name.')],
      ['shape / theme / size', "rounded | circle / light | dark / sm | md | lg", t('外形、主题与尺寸。', 'Shape, theme, and size.')],
      ['color / swell', 'string / number', t('选中颜色与膨胀幅度。', 'Checked color and swell amount.')],
      ['required / disabled', 'boolean', t('表单必填和禁用状态。', 'Form-required and disabled states.')],
    ],
  },
  select: {
    use: t('从一组已知选项选出一个值，例如配送方式。空值可配合 placeholder 提示用户，name 用于提交字段。', 'Choose one value from known options, such as a delivery method. Use placeholder when there is no selection and name for form submission.'),
    example: t('占位提示与不可选项', 'Placeholder and unavailable options'),
    accessibility: [t('聚焦触发按钮后可用 Enter 或空格展开，方向键移动，Enter 确认，Esc 关闭。', 'Focus the trigger and press Enter or Space to open it. Use the arrow keys to move, Enter to select, or Escape to close.'), t('为字段提供 label。禁选项在 options 中设置 disabled。', 'Provide a label for the field and set disabled on unavailable options.')],
    api: [
      ['v-model', 'string | null', t('所选项的值。', 'The selected option value.')],
      ['options', '{ value: string; label: string; disabled?: boolean }[]', t('可选项及禁用状态。', 'Available options and their disabled states.')],
      ['label / placeholder / name', 'string', t('字段标签、未选择的占位文案及表单字段名。', 'Field label, placeholder for an empty selection, and form field name.')],
      ['required / disabled / tempo', 'boolean / boolean / GlassTempo', t('表单必填、禁用及玻璃动效节奏。', 'Form-required state, disabled state, and glass animation tempo.')],
    ],
  },
  'button-group': {
    use: t('将作用于同一对象的动作放进一条玻璃工具栏，例如归档、举报和稍后提醒。用 separator 在指定动作之前加分隔线。', 'Group actions for the same object in one glass toolbar, such as Archive, Report, and Remind me later. Use separator to insert a divider before an action.'),
    example: t('纵向工具栏与展开标签', 'Vertical toolbar with expanding labels'),
    accessibility: [t('提供描述整组动作的 label。进入工具栏后使用方向键移动，Enter 或空格执行。', 'Provide a label for the toolbar. Once focused, use arrow keys to move and Enter or Space to activate an action.'), t('仅有图标的选项应带清楚的名称。配置 reveal 时，该文字也作为按钮的语义名称。', 'Give icon-only options a clear name. When reveal is provided, its text also names the button for assistive technology.')],
    api: [
      ['options', '{ value, label, reveal?, disabled?, separator? }[]', t('工具栏动作、可展开短标签、禁用和分隔。', 'Toolbar actions, expandable labels, disabled states, and dividers.')],
      ['label / orientation', "string / horizontal | vertical", t('工具栏名称和排列方向。', 'Toolbar name and orientation.')],
      ['disabled / loop', 'boolean', t('整组禁用及方向键是否循环。', 'Whether to disable the toolbar or wrap arrow-key navigation.')],
      ['size / material / tint / tempo', 'GlassButtonGroupSize / GlassMaterial / number / GlassTempo', t('尺寸、材质、色罩和节奏。', 'Size, material, tint, and tempo.')],
      [t('popup / 默认 / icon', 'popup / default / icon'), 'GlassPopup / slot / slot', t('接入浮层时使用的锚点状态、自定义内容与图标。', 'Popup anchoring state, custom content, and icons.')],
      ['@select', '(value: string) => void', t('选中动作。', 'The selected action.')],
    ],
  },
  'dropdown-menu': {
    use: t('收起重命名、创建副本和删除一类低频动作。over 决定菜单围绕按钮展开，留空时使用拉伸开合。', 'Keep occasional actions such as Rename, Duplicate, and Delete in a dropdown. over controls how it grows around the trigger. Omit it for the stretch animation.'),
    example: t('从边缘展开与拉伸展开', 'Expand from an edge or stretch open'),
    accessibility: [t('通过 Enter、空格或方向键打开。用上下方向键浏览，按 Enter 选择、Esc 关闭。', 'Open with Enter, Space, or an arrow key. Browse with Up and Down, select with Enter, and close with Escape.'), t('动作标签写明结果。带 destructive 样式的操作也应有直白的文字。', 'Name each action by its outcome. A destructive style still needs clear text.')],
    api: [
      ['label / items', 'string / GlassMenuEntry[]', t('触发器名称与菜单项数据。', 'Trigger name and menu items.')],
      ['over / from', "center | edge / top | bottom", t('开合形态和伸展方向。', 'Opening shape and stretch direction.')],
      ['tempo', 'GlassTempo', t('动画节奏。', 'Animation tempo.')],
      ['@select', '(value: string) => void', t('用户执行菜单项时触发。', 'Emitted when a user activates a menu item.')],
    ],
  },
  popover: {
    use: t('在触发器旁展示短内容或几项相关选择，例如设置提醒时间。通过默认插槽提供内容，v-model 控制开合。', 'Show short content or a few related choices beside a trigger, such as reminder times. Supply content through the default slot and control visibility with v-model.'),
    example: t('在按钮上方展开选色浮层', 'Color picker above the trigger'),
    accessibility: [t('触发器和内部控件都应能通过键盘操作。Esc 或再次操作触发器可以关闭浮层。', 'Keep the trigger and inner controls keyboard-accessible. Escape or activating the trigger again closes the popover.'), t('为浮层提供准确的 label。作为可聚焦操作的选项应使用按钮或链接。', 'Give the popover an accurate label. Use buttons or links for focusable actions.')],
    api: [
      ['v-model', 'boolean', t('浮层的开合状态。', 'Whether the popover is open.')],
      ['label / trigger', 'string', t('浮层和触发按钮的文字。', 'Popover and trigger text.')],
      ['from / over / tempo', 'top | bottom / center | edge / GlassTempo', t('开合方向、位置模式及节奏。', 'Opening direction, position mode, and tempo.')],
      ['side / align / sideOffset', 'top | right | bottom | left / start | center | end / number', t('浮层相对触发器的定位。', 'Position relative to the trigger.')],
      [t('默认 / trigger', 'default / trigger'), 'slots', t('浮层内容及自定义触发器内容。', 'Popover content and custom trigger content.')],
    ],
  },
  menu: {
    use: t('用于含子菜单或需要从特定方向展开的动作列表。给菜单项设置 items 可向内嵌套。', 'Use for action lists with submenus or a specific opening direction. Add items to a menu entry to nest it.'),
    example: t('文件子菜单与向上展开', 'File submenu and upward opening'),
    accessibility: [t('方向键浏览项目，Enter 执行，Esc 关闭。子菜单可用右方向键进入、左方向键退出。', 'Browse with the arrow keys, activate with Enter, and close with Escape. Use Right to enter a submenu and Left to leave it.'), t('标明禁用项与危险动作，并为触发器提供明确名称。', 'Identify disabled and destructive actions clearly and give the trigger a descriptive name.')],
    api: [
      ['label / items', 'string / GlassMenuEntry[]', t('菜单标签与数据，可用 items 嵌套。', 'Menu label and entries. Nest entries with items.')],
      ['mode / over / from', 'grow | dropdown / center | edge / top | bottom', t('生长或下拉模式及开合位置。', 'Grow or dropdown mode and the opening position.')],
      ['side / align / sideOffset / tempo', 'side / align / number / GlassTempo', t('展开方向、对齐方式、偏移及节奏。', 'Direction, alignment, offset, and tempo.')],
      [t('默认 / trigger / anchor', 'default / trigger / anchor'), 'slots', t('自定义菜单内容、触发器内容或 popup 锚点。', 'Custom menu content, trigger content, or a popup anchor.')],
      ['@select', '(value: string) => void', t('执行菜单项。', 'A menu item was activated.')],
    ],
  },
  search: {
    use: t('用于在多个来源中查询内容，例如同时查找应用和文件。为每层提供 items，或用 search(query, signal) 返回异步结果。', 'Search across sources such as apps and files. Give each layer items or return asynchronous results from search(query, signal).'),
    example: t('异步结果加入分层搜索', 'Async results in layered search'),
    accessibility: [t('使用 Tab 进入搜索框，上下方向键移动结果，Enter 执行，Esc 关闭或清空搜索。', 'Enter with Tab, navigate results with Up and Down, activate with Enter, and close or clear with Escape.'), t('提供 label，并给结果提供可区分的名称。异步层应响应 AbortSignal，避免旧结果覆盖新查询。', 'Provide a label and distinct names for results. Async layers should honor AbortSignal so older results do not replace a new query.')],
    api: [
      ['v-model / label / placeholder', 'string', t('搜索词、名称与占位文字。', 'Query, accessible name, and placeholder.')],
      ['layers / items', 'GlassSearchLayer[] / GlassSearchItem[]', t('分层来源或单组结果。', 'Multiple source layers or a single group of results.')],
      ['onAction / @select', '(item, layer) => unknown / (value: string) => void', t('结果激活回调及选择事件。', 'Result activation callback and selection event.')],
      ['defaultLayer / layersAfter / arrive', 'string | null / number / boolean', t('初始层、层按钮延时与入场效果。', 'Initial layer, layer button delay, and entrance effect.')],
      ['empty / limit', 'string / number', t('空结果提示与条目上限。', 'Empty state message and result limit.')],
      ['material / tint / blur / optics / tempo', 'GlassMaterial / number / number / GlassOptics / GlassTempo', t('玻璃材质与动效参数。', 'Glass material and motion options.')],
      ['@layer-change / @query-change', '(value) => void', t('分层或搜索词变化时触发。', 'Emitted when the layer or query changes.')],
    ],
  },
  input: {
    use: t('用于表单中的短文本，例如邮箱、用户名或兑换码。用 error 传入校验结果，start 和 end 可补充单位或图标。', 'Use for short form fields such as an email address, username, or redemption code. Pass validation feedback through error, and use start and end for units or icons.'),
    accessibility: [t('用 label 命名输入框，与错误文字一起告知如何修改。placeholder 用来举例。', 'Use label to name the field and error text to explain how to fix it. Use placeholder for an example.'), t('清空按钮应有可读名称。需要必填或只读时使用相应属性。', 'Give the clear button a readable name. Use the corresponding props for required or read-only fields.')],
    api: [
      ['v-model / label / placeholder / name', 'string', t('输入值、标签、占位文案和表单字段名。', 'Input value, label, placeholder, and form field name.')],
      ['type', 'text | email | password | search', t('原生输入类型，默认 text。', 'Native input type. Defaults to text.')],
      ['error / shake', 'string / boolean', t('错误信息与抖动反馈。', 'Error message and shake feedback.')],
      ['disabled / required / readOnly', 'boolean', t('禁用、必填和只读。', 'Disabled, required, and read-only states.')],
      ['clearable / clearLabel', 'boolean / string', t('清空按钮及其语义标签。', 'Clear button visibility and accessible label.')],
      ['size / material / tint / blur / optics / inputClass', 'size / GlassMaterial / number / number / GlassOptics / string', t('控制尺寸、外观及原生输入框样式。', 'Size, appearance, and styles for the native input.')],
      ['start / end', 'slots', t('输入文字两侧的内容。', 'Content before and after the input text.')],
    ],
  },
  dialog: {
    use: t('用于需要用户暂时聚焦的短任务，例如填写发布说明或确认后果。通过 v-model 控制弹窗，alert 用于需要回应的警告。', 'Use for a short task that needs the user\'s attention, such as entering release notes or confirming a consequence. Control the dialog with v-model and use alert for a warning that requires a response.'),
    example: t('表单对话框与警告弹窗', 'Form dialog and alert dialog'),
    accessibility: [t('提供 title，必要时加 description。模态模式把焦点留在对话框内，关闭后还给原触发位置。', 'Provide a title and add a description when needed. Modal dialogs keep focus inside and return it to the original trigger when closed.'), t('提供清楚的关闭路径。可用 Esc 关闭，macOS 也可以使用 Command + .。', 'Provide a clear way to dismiss the dialog. Escape closes it, and Command + . also works on macOS.')],
    api: [
      ['v-model', 'boolean', t('弹窗开合状态。', 'Whether the dialog is open.')],
      ['title / description', 'string', t('对话框的名称和说明。', 'Dialog name and description.')],
      ['confirmLabel / cancelLabel', 'string', t('确定和取消动作的文案。', 'Text for the confirm and cancel actions.')],
      ['modal / alert / inline', 'boolean', t('是否模态、是否作为警告和是否限制于当前容器。', 'Modal, alert, and container-scoping options.')],
      ['dim / tint / blur / optics', 'number / number / number / GlassOptics', t('遮罩浓度和玻璃参数。', 'Overlay opacity and glass options.')],
      [t('默认 / actions', 'default / actions'), 'slots', t('正文与自定义底部操作。', 'Body content and custom footer actions.')],
    ],
  },
  accordion: {
    use: t('把常见问题或分组说明收进可展开的标题。pills 展开成卡片，tiles 保留卡片排列，multiple 允许同时打开多项。', 'Organize FAQs or grouped notes under expandable headings. pills expand into cards, tiles keep the stacked layout, and multiple allows more than one section to open.'),
    example: t('胶囊与卡片两种问答列表', 'Pill and tile FAQ layouts'),
    accessibility: [t('切换标题会更新展开状态，Enter 或空格可打开。展开卡片可以用 Esc 关闭。', 'Activating a heading toggles its section. Use Enter or Space to open it and Escape to close an expanded card.'), t('各段标题要能单独说明主题。需要自定义正文时，可使用与项 value 同名的插槽。', 'Write headings that make sense on their own. To customize a section body, use a slot named after its value.')],
    api: [
      ['v-model / items', 'string[] / { value, title, content, disabled? }[]', t('展开项和可展开的内容。', 'Expanded values and expandable content.')],
      ['multiple / variant', 'boolean / pills | tiles', t('允许多项展开及展示形态。', 'Whether multiple sections can open and which layout to use.')],
      ['bounce / tint / blur / optics / tempo', 'boolean / number / number / GlassOptics / GlassTempo', t('回弹与玻璃参数。', 'Spring and glass options.')],
      ['[item.value]', 'slot', t('指定条目的正文。', 'Content for a specific entry.')],
    ],
  },
  toast: {
    use: t('用于保存、归档、复制等无需用户回应的消息。放置一次 GlassToaster，再通过 toast 调用。可以通过 createToaster 创建独立区域。', 'Use for messages that require no response, such as save, archive, or copy confirmations. Mount GlassToaster once and call toast. Use createToaster for an independent area.'),
    example: t('错误提示与异步保存', 'Error notifications and async saves'),
    accessibility: [t('简短通知应包含可读标题与结果。涉及表单错误的消息也要在字段旁显示。', 'Include a clear title and outcome. For form errors, also show the message beside the relevant field.'), t('通知无需抢占当前焦点。有操作时使用可聚焦按钮，确保能通过键盘到达。', 'Keep current focus when a notification appears. Use keyboard-focusable buttons for any actions.')],
    api: [
      ['toast.success / error / info', '(title, options?) => id', t('添加成功、失败或普通提示。', 'Show a success, error, or neutral notification.')],
      ['toast.promise / dismissToast', 'function', t('为 Promise 展示等待和结果，或关闭指定通知。', 'Show pending and result states for a Promise, or dismiss a specific notification.')],
      ['createToaster / toaster', '() => Toaster / Toaster', t('创建并绑定独立的提示队列。', 'Create and bind an independent notification queue.')],
      ['side / align / offset / maxVisible', 'top | bottom / start | center | end / number / number', t('通知区域位置与可见条数。', 'Notification placement and number of visible items.')],
      ['title / labels / expanded / gather', 'string / { less?, clear? } / boolean / boolean', t('列表标题、动作文字、展开及入场动效。', 'List title, action text, expansion, and entrance animation.')],
      [t('tint / blur / optics / 默认', 'tint / blur / optics / default'), 'number / number / GlassOptics / slot', t('玻璃参数与自定义提示内容。', 'Glass options and custom notification content.')],
    ],
  },
  'date-reel': {
    use: t('用滚轮选一个临近的日期或时间，例如定时发送。用 mode 选择日期、时间或两者，用 minuteStep 控制步进。', 'Spin the reels to pick a nearby date or time, such as a scheduled send. Choose date, time, or both with mode, and set minute increments with minuteStep.'),
    example: t('定时发送与快捷时间', 'Scheduled sending and time shortcuts'),
    accessibility: [t('日期和时间片段可以逐个获得焦点。用方向键调整当前片段，也可输入数字。', 'Focus each date or time segment separately. Adjust the focused segment with the arrow keys or type digits.'), t('提供 label，给必要的时间限制加文字说明，并用 min、max 或 unavailable 设置限制。', 'Provide a label, explain relevant limits in text, and use min, max, or unavailable to enforce them.')],
    api: [
      ['v-model / defaultValue', 'string | null', t('日期、时间或日期时间的 ISO 字符串，未选中时为空。', 'An ISO date, time, or datetime string. Empty when no value is selected.')],
      ['label / mode', 'string / datetime | date | time', t('标签和显示模式。', 'Label and display mode.')],
      ['min / max / startYear / endYear', 'string / string / number / number', t('有效范围及年份滚轮边界。', 'Valid range and year reel bounds.')],
      ['locale / hourCycle / minuteStep', 'string / 12 | 24 / 1 | 5 | 10 | 15 | 30', t('本地化、时制及分钟步长。', 'Locale, hour cycle, and minute increments.')],
      ['unavailable / intro', 'DateMatchers / boolean', t('不可选的日期及首次入场效果。', 'Unavailable dates and initial entrance effect.')],
      ['name / form / disabled / readOnly / required', 'string / string / boolean / boolean / boolean', t('表单关联与输入状态。', 'Form association and input state.')],
    ],
  },
  sweep: {
    use: t('用于一次关键的页面或场景切换。在 change 中更新路由或状态，在 work 中等待准备工作。若返回 false，直接执行 change。', 'Use for a deliberate change of page or scene. Update the route or state in change and wait for preparations in work. If the call returns false, run change directly.'),
    example: t('从不同方向扫入同页场景', 'Sweep across the same page from different directions'),
    accessibility: [t('启用减少动态效果，或浏览器不支持此动效时，应直接呈现新状态。', 'Show the new state immediately for reduced-motion preferences or when the browser cannot run the transition.'), t('路由切换后将焦点放到新页面的主内容。同页状态变化可通过 aria-live 告知结果。', 'Move focus to the new page\'s main content after navigation. Use aria-live to announce updates within the same page.')],
    api: [
      ['sweepPage(options)', '(SweepOptions) => boolean', t('启动扫幕。返回 false 表示本次需要直接更新。', 'Start the sweep. A return value of false means the update should run immediately.')],
      ['sweepFrom(element, from?)', '(Element, SweepFrom?) => object', t('根据触发元素计算起点与保留区域。', 'Calculate the origin and retained area from a trigger element.')],
      ['at / from / colors', '{ x: number; y: number } / SweepFrom / readonly string[] | null', t('起点、展开方向和调色。', 'Starting point, direction, and colors.')],
      ['keep / under / span / above', 'Element / Element | null / number / number', t('保留控件、波浪经过时保持清晰的元素、弯曲范围及其上边界。', 'The retained control, the region that stays visible, and the bounds and upper limit of the curve.')],
      ['work / change / tune', 'Promise<unknown> / () => unknown / Partial<typeof SWEEP>', t('等待工作、实际状态变更及动效参数。', 'Preparation work, the state change, and motion options.')],
    ],
  },
} satisfies Record<ComponentSlug, ComponentDoc>))

const previews = import.meta.glob<Component>('./examples/*.vue', { import: 'default' })
const sources = import.meta.glob<string>('./examples/*.vue', { query: '?raw', import: 'default', eager: true })

// Inline the chosen labels so copied examples only need the published package.
const localizedText = /\bt\(\s*('(?:\\.|[^'\\])*')\s*,\s*('(?:\\.|[^'\\])*')\s*\)/g

export const componentExamples = Object.fromEntries(Object.entries(previews).map(([path, load]) => [
  path.slice('./examples/'.length, -'.vue'.length),
  {
    view: defineAsyncComponent(load),
    get code() {
      return sources[path]
        .replace("import { t } from '../locale'\n", '')
        .replace(localizedText, (_match, chinese: string, english: string) => locale.value === 'en' ? english : chinese)
        .replace("from '../../components'", `from '${packageName}'\nimport '${packageName}/style.css'`)
        .trim()
    },
  },
]))
