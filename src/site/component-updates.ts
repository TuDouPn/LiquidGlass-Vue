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
    component: 'action-button',
    version: 'uni-app-x',
    date: '2026-12-19',
    title: ['保存计划时从按钮展开波纹', 'A wave spreads from the save button'],
    description: [
      '保存时显示进度和完成标记。从按钮中心发出的波纹会扫过新旧页面，触摸可结束动画，页面切换只执行一次。',
      'Saving shows a progress indicator and check mark. A wave travels across both pages from the button. Touching it ends the animation without repeating the page change.',
    ],
  },
  {
    component: 'tabs',
    version: 'uni-app-x',
    date: '2026-12-19',
    title: ['分段透镜跟随手指', 'The selection lens follows a drag'],
    description: [
      '长按选项或横向拖动时，透镜会鼓起并跟随手指，松手后选中最近的一项。',
      'Hold or drag across the tabs to raise the lens. Release to select the nearest tab.',
    ],
  },
  {
    component: 'badge',
    version: 'uni-app-x',
    date: '2026-12-19',
    title: ['目的地徽标滚动一圈', 'The destination badge makes one turn'],
    description: [
      '切换目的地时，带间隔点的文字在玻璃下滚动一圈后停下。',
      'Changing destinations scrolls a strip of text and separator dots under the glass for one turn.',
    ],
  },
  {
    component: 'slider', // GlassCounter shares the Slider documentation.
    version: 'uni-app-x',
    date: '2026-12-19',
    title: ['预算数字按增减方向翻滚', 'Budget digits follow the direction of change'],
    description: [
      '各数位独立滚动。连续调整人数时，数字从当前可见位置继续。',
      'Each digit rolls independently. Changing the party size mid-roll continues from the visible position.',
    ],
  },
  {
    component: 'slide-to-confirm',
    version: 'uni-app-x',
    date: '2026-12-19',
    title: ['确认滑块带弹性拖尾', 'A spring follows the confirmation thumb'],
    description: [
      '拖动时填充跟随滑块，松手后根据距离和末段速度决定确认或回弹。确认后轨道收拢，箭头变为勾号。',
      'The fill trails the thumb. Release distance and velocity determine whether the thumb returns or the track closes into a check mark.',
    ],
  },
  {
    component: 'menu',
    version: 'uni-app-x',
    date: '2026-12-19',
    title: ['游览顺序在子菜单中选择', 'Choose the route order in a submenu'],
    description: [
      '切换正向和反向时可以看到当前选择，返回键可逐级关闭菜单。',
      'The submenu marks the current route order. Back dismisses one menu level at a time.',
    ],
  },
  {
    component: 'dropdown-menu',
    version: 'uni-app-x',
    date: '2026-12-19',
    title: ['批量操作浮在清单上方', 'Batch actions float over the list'],
    description: [
      '菜单以批量操作按钮为锚点，打开时清单保持原位。',
      'The batch menu opens next to its trigger without shifting the packing list.',
    ],
  },
  {
    component: 'select',
    version: 'uni-app-x',
    date: '2026-12-19',
    title: ['出行方式浮层标记当前项', 'The travel picker marks the current selection'],
    description: [
      '选择器按可用空间定位，选中后更新出行方式并关闭浮层。',
      'The picker uses available space near its trigger. A selection updates the travel method and closes the panel.',
    ],
  },
  {
    component: 'popover',
    version: 'uni-app-x',
    date: '2026-12-19',
    title: ['出行气泡向可用空间展开', 'Travel options open next to the trigger'],
    description: [
      '气泡会在按钮上方留出操作空间，点选方式、点空白处或按返回键可以关闭。',
      'The popover opens above the travel button when space allows. A selection, an outside tap or Back dismisses it.',
    ],
  },
  {
    component: 'dialog',
    version: 'uni-app-x',
    date: '2026-12-19',
    title: ['对话框折射打开前的页面', 'Dialogs refract the underlying page'],
    description: [
      '关于与重置对话框取样当前页面，并支持点击遮罩和返回键关闭。',
      'The About and Reset dialogs sample the page beneath them. Tap the dimmed area or press Back to dismiss.',
    ],
  },
  {
    component: 'search',
    version: 'uni-app-x',
    date: '2026-12-19',
    title: ['搜索结果按名称匹配程度排序', 'Search ranks matching names'],
    description: [
      '输入目的地或景点时优先显示名称开头匹配的结果，确认键选择第一项。',
      'Typing a place name ranks prefix matches first. The keyboard action selects the first result.',
    ],
  },
  {
    component: 'input',
    version: 'uni-app-x',
    date: '2026-12-19',
    title: ['输入框标出焦点', 'Fields show keyboard focus'],
    description: [
      '添加物品和搜索时输入框显示焦点边框，可清空文字或用键盘确认。',
      'Search and packing inputs show a focus ring, a clear control and a keyboard action.',
    ],
  },
  {
    component: 'toast',
    version: 'uni-app-x',
    date: '2026-12-19',
    title: ['多条打卡通知可展开和清空', 'Trip notifications expand into a list'],
    description: [
      '通知保留标题和说明。连续打卡后可以展开、收起、逐条滑走或清空。',
      'Each notification keeps its title and description. Expand or collapse the stack, swipe a message away or clear the list.',
    ],
  },
  {
    component: 'accordion',
    version: 'uni-app-x',
    date: '2026-12-19',
    title: ['准备事项逐项展开', 'Travel tips expand one at a time'],
    description: [
      '展开一项时收起上一项，正文高度和箭头同步变化。',
      'Opening a tip closes the previous one. Its panel animates in height as the arrow rotates.',
    ],
  },
  {
    component: 'swipe-list',
    version: 'uni-app-x',
    date: '2026-12-19',
    title: ['列表按实际露出的距离判断反向滑动', 'Swipe reversal tracks the revealed distance'],
    description: [
      '先区分横滑与页面滚动，再按已经露出的距离判断是否收起操作。',
      'The row distinguishes horizontal swipes from page scrolling and measures reversal against the revealed action width.',
    ],
  },
  {
    component: 'carousel',
    version: 'uni-app-x',
    date: '2026-12-19',
    title: ['切换封面时玻璃跟随画面取样', 'Glass controls follow the moving cover'],
    description: [
      '目的地封面使用漫游原场景，箭头和页码取样经过的画面，支持滑动和点击切换。',
      'The arrows and page controls sample the original Roam artwork as it moves. Swipe or tap to change destinations.',
    ],
  },
  {
    component: 'card',
    version: 'uni-app-x',
    date: '2026-12-19',
    title: ['卡片边缘映出周围颜色', 'Card rims pick up nearby colours'],
    description: [
      '卡片复用背景纹理，并根据当前窗口内的周围内容更新边缘反射。',
      'Cards reuse their background texture and sample nearby content in the app window for rim reflections.',
    ],
  },
  {
    component: 'button',
    version: 'uni-app-x',
    date: '2026-12-19',
    title: ['玻璃按钮跟随按压形变', 'Buttons deform under touch'],
    description: [
      '按压时玻璃鼓起，手指离开按钮范围后释放会回弹并取消激活。',
      'Pressing raises the glass. Releasing outside the button springs it back and cancels activation.',
    ],
  },
  {
    component: 'button-group',
    version: 'uni-app-x',
    date: '2026-12-19',
    title: ['人数加减有按压反馈', 'Party size controls respond to presses'],
    description: [
      '加减按钮在按压时缩放，并在人数边界停止调整。',
      'The buttons scale on press and stop at the party size limits.',
    ],
  },
  {
    component: 'slider',
    version: 'uni-app-x',
    date: '2026-12-19',
    title: ['预算滑杆的读数随拖动翻滚', 'Slider digits roll during a drag'],
    description: [
      '拖动时只预览预算，松手后提交变更，取消时恢复已提交值。',
      'Dragging previews the budget. Releasing commits the change and cancellation restores the previous value.',
    ],
  },
  {
    component: 'checkbox',
    version: 'uni-app-x',
    date: '2026-12-19',
    title: ['清单勾选带玻璃盖片', 'A glass cap covers each packing checkbox'],
    description: [
      '勾选清单项时盖片与勾号随状态变化，点击名称也能切换。',
      'The cap and check mark respond to state changes. Tapping the item name also toggles it.',
    ],
  },
  {
    component: 'switch',
    version: 'uni-app-x',
    date: '2026-12-19',
    title: ['保险开关支持甩动', 'Flick the insurance switch'],
    description: [
      '保险开关接受点击、拖动和甩动，松手时透镜弹回目标位置。',
      'Tap, drag or flick the insurance switch. The lens springs to its destination on release.',
    ],
  },
  {
    component: 'date-reel',
    version: 'uni-app-x',
    date: '2026-12-19',
    title: ['出发日期使用三列滚轮', 'Choose a date on three drums'],
    description: [
      '拖动年月日滚轮后按惯性吸附到日期，并更新行程卡。',
      'The year, month and day drums coast and snap into place, updating the trip card.',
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
