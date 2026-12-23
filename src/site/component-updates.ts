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
