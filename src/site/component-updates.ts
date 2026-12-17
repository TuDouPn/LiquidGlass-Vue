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
