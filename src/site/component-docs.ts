import { defineAsyncComponent, type Component } from 'vue'
import type { ComponentSlug } from './catalog'
import { packageName } from './install'

type ApiRow = readonly [name: string, type: string, description: string]
interface ComponentDoc {
  use: string
  example?: string
  accessibility: readonly string[]
  api: readonly ApiRow[]
}

export const componentDocs = {
  button: {
    use: '适合单次操作，例如播放、保存和工具栏动作。透明玻璃会折射后方的图像与纹理，着色版本从按钮的背景色取色。',
    example: '按钮属性并排对比',
    accessibility: ['原生按钮支持 Enter 和空格。只有图标时，应提供 aria-label。', '播放这类可切换操作使用 aria-pressed 表达当前状态。表单提交按钮应明确设置 type="submit"。'],
    api: [
      ['material / variant', "'clear' | 'tinted'", '透明或着色玻璃。variant 是 material 的别名，默认 clear。'],
      ['size', "'sm' | 'md' | 'lg' | 'xl'", '默认 md。'],
      ['iconPosition', "'start' | 'end'", '图标的位置，默认 end。'],
      ['pull / tint / tempo', 'boolean / number / GlassTempo', '是否允许拉动、玻璃色罩强度、动效节奏。pull 默认 true。'],
      ['type / disabled', "'button' | 'submit' | 'reset' / boolean", '原生按钮类型与禁用状态。'],
      ['默认 / icon / render', 'slots', '按钮文字、图标及用于渲染自定义元素的 UI SDK 插槽。'],
      ['@click', 'MouseEvent', '按钮激活时触发。'],
    ],
  },
  'action-button': {
    use: '当一次异步操作的进度与结果需要留在按钮上时使用，例如部署、发布或提交。将请求函数传给 action，失败时可重试。',
    example: '发布失败后重试',
    accessibility: ['用可见文字说明动作，并分别提供进行中、成功和重试提示。', '用 Enter 或空格激活。请求进行中会锁定再次执行，成功后可用 reset() 恢复。'],
    api: [
      ['action / onAction', '() => unknown | Promise<unknown>', '要执行的操作。返回 Promise 时等待结果。'],
      ['label / pendingLabel / successLabel', 'string', '操作前、等待中和成功后的文字。'],
      ['errorLabel / retryLabel', 'string', '失败状态和重试操作的文字。'],
      ['resetAfter / resetKey / reset()', 'number / unknown / () => void', '成功后自动重置的毫秒数、外部重置标识和实例方法。'],
      ['sweep', 'boolean | GlassActionSweep', '成功时播放页面过渡，可设置 from、colors、tune 和 change。'],
      ['material / tint / size', 'GlassMaterial / number / sm | md | lg', '玻璃材质、色罩和尺寸。'],
      ['type / disabled', "'button' | 'submit' | 'reset' / boolean", '原生按钮选项。'],
      ['@success / @error / @action-error', '() => void / (error: unknown) => void', '异步操作的完成或失败事件。'],
    ],
  },
  tabs: {
    use: '在同一处切换少量互斥视图，例如距离统计的日、周、月、年。用 v-model 保存选中项的 value，方向可设为水平或垂直。',
    example: '纵向工具组',
    accessibility: ['选项使用单选组语义。Tab 进入控件，水平组用左右方向键，垂直组用上下方向键。', '为每组提供描述用途的 label，为每项提供可读文字。'],
    api: [
      ['v-model / options', 'string | null / { value, label, aria-label? }[]', '当前选中的值和可选项。'],
      ['label / name', 'string', '组的可访问名称及表单字段名。'],
      ['orientation / size', "'horizontal' | 'vertical' / sm | md | lg", '方向和尺寸，默认 horizontal、md。'],
      ['highlightClassName', 'string', '静止时选中背景的样式类。'],
    ],
  },
  badge: {
    use: '在卡片或列表标题旁标记短状态，例如新功能、测试版或已上线。把关键状态同时写在正文中，方便快速阅读。',
    example: '六种状态色',
    accessibility: ['使用简短、可理解的 text，颜色只作辅助。', '徽标用于展示状态，不需要进入键盘焦点顺序。'],
    api: [
      ['text', 'string', '徽标显示的文字。'],
      ['speed', 'number', '每秒滚动圈数，默认 0.4。'],
      ['dotColor / tint', 'string / number', '分隔点颜色和玻璃色罩强度，tint 默认 0.82。'],
    ],
  },
  'slide-to-confirm': {
    use: '用于需要用户明确完成手势的操作。通过 onConfirm 执行操作，可返回 Promise 来展示等待状态。轨道宽度由外层容器决定。',
    example: '填充轨道与异步确认',
    accessibility: ['滑块具备 slider 语义。聚焦后可按住空格或 Enter，或用方向键调整，End 可移到末端。', 'label 应写清确认什么。等待、成功和错误给出文字，减少动态效果偏好下会简化动效。'],
    api: [
      ['onConfirm / onConfirmError', '() => unknown / (error: unknown) => void', '确认操作及失败通知。失败后滑块回到起点。'],
      ['label / pendingLabel / successLabel', 'string', '指令、等待和成功文案，confirmedLabel 是成功文案的别名。'],
      ['errorLabel', 'string', '确认失败后显示的提示。'],
      ['threshold / resetAfter', 'number', '允许松手确认的比例默认 0.9。resetAfter 是成功后复位毫秒数。'],
      ['fill / fillClassName / mirror', 'boolean / string / boolean', '轨道填充、填充颜色样式和拖动时镜面反射。'],
      ['hint / shimmer / disabled', 'boolean', '提示动作、文字闪光、禁用滑块。'],
      ['size / icon / reset()', "sm | md | lg | xl / slot / () => void", '轨道尺寸、箭头插槽和恢复方法。'],
    ],
  },
  card: {
    use: '让天气、日程或播放信息浮在色块、图案或图片上。玻璃表面会柔化背景，边缘会折弯背景轮廓。背景移动时，可以开启 live 让折射跟着更新。',
    example: '清透与磨砂',
    accessibility: ['玻璃表面本身是装饰。内容使用正常的标题、列表、链接或按钮。', '检查实际背景上的文字对比度。可调整 tint 和 blur，保持文字可读。示例背景会遵循减少动态效果偏好。'],
    api: [
      ['material', "'clear' | 'tinted'", '默认 clear。'],
      ['tint / blur', 'number', '色罩强度默认浅色 0.62、深色 0.64。模糊默认 3 px。'],
      ['live / optics', 'boolean / GlassOptics', '是否持续采样背景，以及自定义光学参数。'],
      ['默认', 'slot', '卡片内容。'],
    ],
  },
  slider: {
    use: '调整连续数值，例如亮度、音量或不透明度。用 min、max、step 定义范围，v-model 返回数值。',
    example: '亮度、音量与光学参数',
    accessibility: ['实际控制使用原生范围输入。聚焦后可以用方向键调整，Home 和 End 到达边界。', 'label 应注明调整的项目。需要单位时，可在外层提供文字说明。'],
    api: [
      ['v-model / min / max / step', 'number', '当前值、下限、上限及步长。范围默认 0 到 100，步长 1。'],
      ['label / name', 'string', '语义标签及表单字段名。'],
      ['color / theme / size', "string / light | dark / sm | md | lg | xl", '轨道填充、配色和尺寸。'],
      ['showValue / disabled', 'boolean', '是否显示读数与是否禁用。'],
      ['restFrost / lensScale / refraction / dispersion', 'number', '静止磨砂、透镜大小、折射强度及色散。'],
      ['rimIntensity / magnification / motionStretch / motionSmoothing / pressSpeed / pressBounce', 'number', '边缘、放大及拖动和按压物理参数。'],
    ],
  },
  switch: {
    use: '表示切换后立即生效的二选一设置，例如通知和声音。用 v-model 连接布尔状态，description 补充设置影响。',
    example: '通知与声音设置',
    accessibility: ['聚焦后用空格切换，点击文字也可操作。辅助技术会读取开关名称和开关状态。', '标签在两种状态下保持一致，用描述解释打开或关闭的效果。'],
    api: [
      ['v-model', 'boolean', '当前开关状态。'],
      ['label / description / name', 'string', '标签、辅助说明和表单字段名。'],
      ['theme / color / size / labelSide', "light | dark / string / sm | md | lg / left | right", '主题、开启颜色、尺寸和标签位置。'],
      ['disabled', 'boolean', '禁用开关。'],
      ['lensScale / refraction / knobBounce', 'number', '透镜大小、折射强度和滑块回弹。'],
    ],
  },
  checkbox: {
    use: '用于在表单中勾选独立选项，或等用户提交后一起保存。方形和圆形外观都使用同一布尔状态。',
    example: '记住设备与圆形复选框',
    accessibility: ['用 Tab 聚焦、空格勾选。label 关联实际输入控件，可点击文字。', '必选项用 required 表达，可用 description 提供额外说明。'],
    api: [
      ['v-model', 'boolean', '勾选状态。'],
      ['label / description / name', 'string', '标签、说明和表单字段名。'],
      ['shape / theme / size', "rounded | circle / light | dark / sm | md | lg", '外形、主题与尺寸。'],
      ['color / swell', 'string / number', '选中颜色与膨胀幅度。'],
      ['required / disabled', 'boolean', '表单必填和禁用状态。'],
    ],
  },
  select: {
    use: '从一组已知选项选出一个值，例如配送方式。空值可配合 placeholder 提示用户，name 用于提交字段。',
    example: '占位提示与不可选项',
    accessibility: ['聚焦触发按钮后可用 Enter 或空格展开，方向键移动，Enter 确认，Esc 关闭。', '为字段提供 label。禁选项在 options 中设置 disabled。'],
    api: [
      ['v-model', 'string | null', '所选项的值。'],
      ['options', '{ value: string; label: string; disabled?: boolean }[]', '可选项及禁用状态。'],
      ['label / placeholder / name', 'string', '字段标签、未选择的占位文案及表单字段名。'],
      ['required / disabled / tempo', 'boolean / boolean / GlassTempo', '表单必填、禁用及玻璃动效节奏。'],
    ],
  },
  'button-group': {
    use: '将作用于同一对象的动作放进一条玻璃工具栏，例如归档、举报和稍后提醒。用 separator 在指定动作之前加分隔线。',
    example: '纵向工具栏与展开标签',
    accessibility: ['提供描述整组动作的 label。进入工具栏后使用方向键移动，Enter 或空格执行。', '仅有图标的选项应带清楚的名称。配置 reveal 时，该文字也作为按钮的语义名称。'],
    api: [
      ['options', '{ value, label, reveal?, disabled?, separator? }[]', '工具栏动作、可展开短标签、禁用和分隔。'],
      ['label / orientation', "string / horizontal | vertical", '工具栏名称和排列方向。'],
      ['disabled / loop', 'boolean', '整组禁用及方向键是否循环。'],
      ['size / material / tint / tempo', 'GlassButtonGroupSize / GlassMaterial / number / GlassTempo', '尺寸、材质、色罩和节奏。'],
      ['popup / 默认 / icon', 'GlassPopup / slot / slot', '接入浮层时使用的锚点状态、自定义内容与图标。'],
      ['@select', '(value: string) => void', '选中动作。'],
    ],
  },
  'dropdown-menu': {
    use: '收起重命名、创建副本和删除一类低频动作。over 决定菜单围绕按钮展开，留空时使用拉伸开合。',
    example: '从边缘展开与拉伸展开',
    accessibility: ['通过 Enter、空格或方向键打开。用上下方向键浏览，按 Enter 选择、Esc 关闭。', '动作标签写明结果。带 destructive 样式的操作也应有直白的文字。'],
    api: [
      ['label / items', 'string / GlassMenuEntry[]', '触发器名称与菜单项数据。'],
      ['over / from', "center | edge / top | bottom", '开合形态和伸展方向。'],
      ['tempo', 'GlassTempo', '动画节奏。'],
      ['@select', '(value: string) => void', '用户执行菜单项时触发。'],
    ],
  },
  popover: {
    use: '在触发器旁展示短内容或几项相关选择，例如设置提醒时间。通过默认插槽提供内容，v-model 控制开合。',
    example: '在按钮上方展开选色浮层',
    accessibility: ['触发器和内部控件都应能通过键盘操作。Esc 或再次操作触发器可以关闭浮层。', '为浮层提供准确的 label。作为可聚焦操作的选项应使用按钮或链接。'],
    api: [
      ['v-model', 'boolean', '浮层的开合状态。'],
      ['label / trigger', 'string', '浮层和触发按钮的文字。'],
      ['from / over / tempo', 'top | bottom / center | edge / GlassTempo', '开合方向、位置模式及节奏。'],
      ['side / align / sideOffset', 'top | right | bottom | left / start | center | end / number', '浮层相对触发器的定位。'],
      ['默认 / trigger', 'slots', '浮层内容及自定义触发器内容。'],
    ],
  },
  menu: {
    use: '用于含子菜单或需要从特定方向展开的动作列表。给菜单项设置 items 可向内嵌套。',
    example: '文件子菜单与向上展开',
    accessibility: ['方向键浏览项目，Enter 执行，Esc 关闭。子菜单可用右方向键进入、左方向键退出。', '标明禁用项与危险动作，并为触发器提供明确名称。'],
    api: [
      ['label / items', 'string / GlassMenuEntry[]', '菜单标签与数据，可用 items 嵌套。'],
      ['mode / over / from', 'grow | dropdown / center | edge / top | bottom', '生长或下拉模式及开合位置。'],
      ['side / align / sideOffset / tempo', 'side / align / number / GlassTempo', '展开方向、对齐方式、偏移及节奏。'],
      ['默认 / trigger / anchor', 'slots', '自定义菜单内容、触发器内容或 popup 锚点。'],
      ['@select', '(value: string) => void', '执行菜单项。'],
    ],
  },
  search: {
    use: '用于在多个来源中查询内容，例如同时查找应用和文件。为每层提供 items，或用 search(query, signal) 返回异步结果。',
    example: '异步结果加入分层搜索',
    accessibility: ['使用 Tab 进入搜索框，上下方向键移动结果，Enter 执行，Esc 关闭或清空搜索。', '提供 label，并给结果提供可区分的名称。异步层应响应 AbortSignal，避免旧结果覆盖新查询。'],
    api: [
      ['v-model / label / placeholder', 'string', '搜索词、名称与占位文字。'],
      ['layers / items', 'GlassSearchLayer[] / GlassSearchItem[]', '分层来源或单组结果。'],
      ['onAction / @select', '(item, layer) => unknown / (value: string) => void', '结果激活回调及选择事件。'],
      ['defaultLayer / layersAfter / arrive', 'string | null / number / boolean', '初始层、层按钮延时与入场效果。'],
      ['empty / limit', 'string / number', '空结果提示与条目上限。'],
      ['material / tint / blur / optics / tempo', 'GlassMaterial / number / number / GlassOptics / GlassTempo', '玻璃材质与动效参数。'],
      ['@layer-change / @query-change', '(value) => void', '分层或搜索词变化时触发。'],
    ],
  },
  input: {
    use: '用于表单中的短文本，例如邮箱、用户名或兑换码。用 error 传入校验结果，start 和 end 可补充单位或图标。',
    accessibility: ['用 label 命名输入框，与错误文字一起告知如何修改。placeholder 用来举例。', '清空按钮应有可读名称。需要必填或只读时使用相应属性。'],
    api: [
      ['v-model / label / placeholder / name', 'string', '输入值、标签、占位文案和表单字段名。'],
      ['type', 'text | email | password | search', '原生输入类型，默认 text。'],
      ['error / shake', 'string / boolean', '错误信息与抖动反馈。'],
      ['disabled / required / readOnly', 'boolean', '禁用、必填和只读。'],
      ['clearable / clearLabel', 'boolean / string', '清空按钮及其语义标签。'],
      ['size / material / tint / blur / optics / inputClass', 'size / GlassMaterial / number / number / GlassOptics / string', '控制尺寸、外观及原生输入框样式。'],
      ['start / end', 'slots', '输入文字两侧的内容。'],
    ],
  },
  dialog: {
    use: '用于需要用户暂时聚焦的短任务，例如填写发布说明或确认后果。通过 v-model 控制弹窗，alert 用于需要回应的警告。',
    example: '表单对话框与警告弹窗',
    accessibility: ['提供 title，必要时加 description。模态模式把焦点留在对话框内，关闭后还给原触发位置。', '提供清楚的关闭路径。可用 Esc 关闭，macOS 也可以使用 Command + .。'],
    api: [
      ['v-model', 'boolean', '弹窗开合状态。'],
      ['title / description', 'string', '对话框的名称和说明。'],
      ['confirmLabel / cancelLabel', 'string', '确定和取消动作的文案。'],
      ['modal / alert / inline', 'boolean', '是否模态、是否作为警告和是否限制于当前容器。'],
      ['dim / tint / blur / optics', 'number / number / number / GlassOptics', '遮罩浓度和玻璃参数。'],
      ['默认 / actions', 'slots', '正文与自定义底部操作。'],
    ],
  },
  accordion: {
    use: '把常见问题或分组说明收进可展开的标题。pills 展开成卡片，tiles 保留卡片排列，multiple 允许同时打开多项。',
    example: '胶囊与卡片两种问答列表',
    accessibility: ['切换标题会更新展开状态，Enter 或空格可打开。展开卡片可以用 Esc 关闭。', '各段标题要能单独说明主题。需要自定义正文时，可使用与项 value 同名的插槽。'],
    api: [
      ['v-model / items', 'string[] / { value, title, content, disabled? }[]', '展开项和可展开的内容。'],
      ['multiple / variant', 'boolean / pills | tiles', '允许多项展开及展示形态。'],
      ['bounce / tint / blur / optics / tempo', 'boolean / number / number / GlassOptics / GlassTempo', '回弹与玻璃参数。'],
      ['[item.value]', 'slot', '指定条目的正文。'],
    ],
  },
  toast: {
    use: '用于保存、归档、复制等无需用户回应的消息。放置一次 GlassToaster，再通过 toast 调用。可以通过 createToaster 创建独立区域。',
    example: '错误提示与异步保存',
    accessibility: ['简短通知应包含可读标题与结果。涉及表单错误的消息也要在字段旁显示。', '通知无需抢占当前焦点。有操作时使用可聚焦按钮，确保能通过键盘到达。'],
    api: [
      ['toast.success / error / info', '(title, options?) => id', '添加成功、失败或普通提示。'],
      ['toast.promise / dismissToast', 'function', '为 Promise 展示等待和结果，或关闭指定通知。'],
      ['createToaster / toaster', '() => Toaster / Toaster', '创建并绑定独立的提示队列。'],
      ['side / align / offset / maxVisible', 'top | bottom / start | center | end / number / number', '通知区域位置与可见条数。'],
      ['title / labels / expanded / gather', 'string / { less?, clear? } / boolean / boolean', '列表标题、动作文字、展开及入场动效。'],
      ['tint / blur / optics / 默认', 'number / number / GlassOptics / slot', '玻璃参数与自定义提示内容。'],
    ],
  },
  'date-reel': {
    use: '用滚轮选一个临近的日期或时间，例如定时发送。用 mode 选择日期、时间或两者，用 minuteStep 控制步进。',
    example: '定时发送与快捷时间',
    accessibility: ['日期和时间片段可以逐个获得焦点。用方向键调整当前片段，也可输入数字。', '提供 label，给必要的时间限制加文字说明，并用 min、max 或 unavailable 设置限制。'],
    api: [
      ['v-model / defaultValue', 'string | null', '日期、时间或日期时间的 ISO 字符串，未选中时为空。'],
      ['label / mode', 'string / datetime | date | time', '标签和显示模式。'],
      ['min / max / startYear / endYear', 'string / string / number / number', '有效范围及年份滚轮边界。'],
      ['locale / hourCycle / minuteStep', 'string / 12 | 24 / 1 | 5 | 10 | 15 | 30', '本地化、时制及分钟步长。'],
      ['unavailable / intro', 'DateMatchers / boolean', '不可选的日期及首次入场效果。'],
      ['name / form / disabled / readOnly / required', 'string / string / boolean / boolean / boolean', '表单关联与输入状态。'],
    ],
  },
  sweep: {
    use: '用于一次关键的页面或场景切换。在 change 中更新路由或状态，在 work 中等待准备工作。若返回 false，直接执行 change。',
    example: '从不同方向扫入同页场景',
    accessibility: ['启用减少动态效果，或浏览器不支持此动效时，应直接呈现新状态。', '路由切换后将焦点放到新页面的主内容。同页状态变化可通过 aria-live 告知结果。'],
    api: [
      ['sweepPage(options)', '(SweepOptions) => boolean', '启动扫幕。返回 false 表示本次需要直接更新。'],
      ['sweepFrom(element, from?)', '(Element, SweepFrom?) => object', '根据触发元素计算起点与保留区域。'],
      ['at / from / colors', '{ x: number; y: number } / SweepFrom / readonly string[] | null', '起点、展开方向和调色。'],
      ['keep / under / span / above', 'Element / Element | null / number / number', '保留控件、波浪经过时保持清晰的元素、弯曲范围及其上边界。'],
      ['work / change / tune', 'Promise<unknown> / () => unknown / Partial<typeof SWEEP>', '等待工作、实际状态变更及动效参数。'],
    ],
  },
} satisfies Record<ComponentSlug, ComponentDoc>

const previews = import.meta.glob<Component>('./examples/*.vue', { import: 'default' })
const sources = import.meta.glob<string>('./examples/*.vue', { query: '?raw', import: 'default', eager: true })

export const componentExamples = Object.fromEntries(Object.entries(previews).map(([path, load]) => [
  path.slice('./examples/'.length, -'.vue'.length),
  {
    view: defineAsyncComponent(load),
    code: sources[path].replace("from '../../components'", `from '${packageName}'\nimport '${packageName}/style.css'`).trim(),
  },
]))
