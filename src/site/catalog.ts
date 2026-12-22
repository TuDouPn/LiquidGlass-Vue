export type Category = '操作' | '展示' | '表单' | '反馈'

interface Entry {
  slug: string
  englishName: string
  name: string
  component: string
  category: Category
  description: string
  descriptionEn: string
}

export const catalog = [
  { slug: 'button', englishName: 'Button', name: '玻璃按钮', component: 'GlassButton', category: '操作', description: '通透的玻璃按钮，悬停时轻轻鼓起，按压时弹性形变。', descriptionEn: 'A clear glass button that gently swells on hover and deforms elastically when pressed.' },
  { slug: 'action-button', englishName: 'Action Button', name: '动作按钮', component: 'GlassActionButton', category: '操作', description: '在提交动作时依次呈现进行中、完成和可重试状态。', descriptionEn: 'Show pending, success, and retry states as an action runs.' },
  { slug: 'tab-bar', englishName: 'Tab Bar', name: '底部导航栏', component: 'GlassTabBar', category: '操作', description: '拖动玻璃透镜切换页面。向下滚动时，搜索按钮与导航栏合并。', descriptionEn: 'Drag the glass lens to switch pages. Search joins the bar as you scroll down.' },
  { slug: 'tabs', englishName: 'Tabs', name: '分段切换', component: 'GlassTabs', category: '操作', description: '像透镜一样滑动的选中态，用来在几种视图之间切换。', descriptionEn: 'A lens-like highlight slides from one view to the next.' },
  { slug: 'badge', englishName: 'Badge', name: '状态徽标', component: 'GlassBadge', category: '展示', description: '文字沿玻璃徽标中流过，边缘随之折射。', descriptionEn: 'Text flows across a glass badge while its edges refract the background.' },
  { slug: 'thinking-orbs', englishName: 'Thinking Orbs', name: '思考球', component: 'GlassThinkingOrbs', category: '反馈', description: '用粒子球展示 Agent 的思考、检索、执行和撰写过程。', descriptionEn: 'A particle orb for thinking, searching, working and writing.' },
  { slug: 'slide-to-confirm', englishName: 'Slide to Confirm', name: '滑动确认', component: 'GlassSlideToConfirm', category: '操作', description: '把滑块拉到轨道末端确认，提前松手时滑块会弹回。', descriptionEn: 'Drag the thumb to the end to confirm. Release early and it springs back.' },
  { slug: 'swipe-list', englishName: 'Swipe List', name: '滑动操作列表', component: 'GlassSwipeList', category: '操作', description: '每行显示标题和正文，向左滑动可露出玻璃操作按钮。', descriptionEn: 'Show a title and description on each row. Swipe left to reveal glass action buttons.' },
  { slug: 'card', englishName: 'Card', name: '玻璃卡片', component: 'GlassCard', category: '展示', description: '供内容浮在上方的玻璃表面。玻璃边缘会折射卡片背后的页面内容。', descriptionEn: 'A glass surface for content, with edges that refract the page behind it.' },
  { slug: 'carousel', englishName: 'Carousel', name: '玻璃轮播', component: 'GlassCarousel', category: '展示', description: '横向或纵向切换内容，玻璃边缘会折射经过的卡片。', descriptionEn: 'Browse slides horizontally or vertically with refracting glass edges.' },
  { slug: 'slider', englishName: 'Slider', name: '范围滑杆', component: 'GlassSlider', category: '表单', description: '沿轨道拖动玻璃滑块，用于调节连续数值。', descriptionEn: 'Drag a glass thumb along a track to adjust a continuous value.' },
  { slug: 'switch', englishName: 'Switch', name: '玻璃开关', component: 'GlassSwitch', category: '表单', description: '带弹性滑块的开关，轻触即可切换状态。', descriptionEn: 'Toggle a setting with a spring-loaded glass thumb.' },
  { slug: 'checkbox', englishName: 'Checkbox', name: '玻璃复选框', component: 'GlassCheckbox', category: '表单', description: '用玻璃勾选框呈现布尔值，支持原生表单。', descriptionEn: 'Represent a boolean value with a glass checkbox that works in native forms.' },
  { slug: 'radio', englishName: 'Radio', name: '玻璃单选框', component: 'GlassRadioGroup', category: '表单', description: '从一组选项中选择一项，玻璃圆环随按压放大，白点标记当前选择。', descriptionEn: 'Choose one option from a group. The glass ring expands on press and a white dot marks the selection.' },
  { slug: 'select', englishName: 'Select', name: '选择器', component: 'GlassSelect', category: '表单', description: '从玻璃触发按钮展开选项列表，用于单选。', descriptionEn: 'Open a list of options from a glass trigger and select one.' },
  { slug: 'button-group', englishName: 'Button Group', name: '按钮组', component: 'GlassButtonGroup', category: '操作', description: '把相关动作放在同一块玻璃工具栏里。', descriptionEn: 'Group related actions on a single glass toolbar.' },
  { slug: 'dropdown-menu', englishName: 'Dropdown Menu', name: '下拉菜单', component: 'GlassDropdownMenu', category: '操作', description: '由按钮展开的浮层，用于容纳一组低频操作。', descriptionEn: 'Expand a menu from a button to show a set of occasional actions.' },
  { slug: 'popover', englishName: 'Popover', name: '气泡浮层', component: 'GlassPopover', category: '展示', description: '从触发位置旁展开一小块玻璃，用于提示或放置轻量操作。', descriptionEn: 'Open a small glass surface beside its trigger for tips or lightweight actions.' },
  { slug: 'menu', englishName: 'Menu', name: '操作菜单', component: 'GlassMenu', category: '操作', description: '支持方向键导航、禁用项与选择事件的玻璃菜单。', descriptionEn: 'A glass action menu with arrow-key navigation, disabled items, and selection events.' },
  { slug: 'search', englishName: 'Search', name: '搜索框', component: 'GlassSearch', category: '表单', description: '空闲时各搜索分类会从玻璃中分离成液滴。输入关键词后，玻璃会向下展开结果。', descriptionEn: 'Search categories separate into droplets at rest. Enter a query to expand the results.' },
  { slug: 'input', englishName: 'Input', name: '输入框', component: 'GlassInput', category: '表单', description: '带清空按钮和校验反馈的玻璃输入框。', descriptionEn: 'A glass input with a clear button and validation feedback.' },
  { slug: 'sheet', englishName: 'Sheet', name: '底部抽屉', component: 'GlassSheet', category: '反馈', description: '从屏幕底部拉起玻璃面板，拖动把手切换高度，在面板里滚动查看内容。', descriptionEn: 'Pull up a glass panel, drag the handle between heights and scroll through its contents.' },
  { slug: 'dialog', englishName: 'Dialog', name: '对话框', component: 'GlassDialog', category: '反馈', description: '带磨砂遮罩和焦点管理的模态对话框。', descriptionEn: 'A modal dialog with a frosted overlay and focus management.' },
  { slug: 'accordion', englishName: 'Accordion', name: '手风琴', component: 'GlassAccordion', category: '展示', description: '可展开的玻璃面板，支持单项或多项打开。', descriptionEn: 'Expandable glass panels with single or multiple sections open.' },
  { slug: 'toast', englishName: 'Toast', name: '轻提示', component: 'GlassToaster', category: '反馈', description: '适合反馈保存、同步等操作结果的临时提示。', descriptionEn: 'Brief notifications for actions such as saving, syncing, or retrying.' },
  { slug: 'date-reel', englishName: 'Date Reel', name: '日期滚轮', component: 'GlassDateReel', category: '表单', description: '用滚轮选择日期或时间，自动适应每月天数。', descriptionEn: 'Pick a date or time with spinning reels that adjust to the number of days in each month.' },
  { slug: 'sweep', englishName: 'Sweep', name: '扫幕过渡', component: 'sweepPage', category: '反馈', description: '沿用上游的波面与色带，在页面过渡里切换内容。', descriptionEn: 'A page transition using a wave and color bands from the original project.' },
] as const satisfies readonly Entry[]

export type ComponentSlug = (typeof catalog)[number]['slug']

export const categories = ['全部', '操作', '展示', '表单', '反馈'] as const

const categoryNames = { 全部: 'All', 操作: 'Actions', 展示: 'Display', 表单: 'Forms', 反馈: 'Feedback' } as const

export function categoryLabel(category: (typeof categories)[number], english: boolean) {
  return english ? categoryNames[category] : category
}

export const componentGroups = categories
  .filter(category => category !== '全部')
  .map(category => ({ category, items: catalog.filter(item => item.category === category) }))

export function matchesComponent(item: Entry, term: string) {
  return [item.name, item.englishName, item.component, item.slug, item.category, categoryNames[item.category]]
    .some(value => value.toLowerCase().includes(term))
}

export function componentMarkdownPath(slug: ComponentSlug, english: boolean, extension: 'md' | 'txt' = 'md') {
  const directory = english ? 'agent/components' : 'agent/zh-CN/components'
  return `${directory}/${slug}.${extension}`
}
