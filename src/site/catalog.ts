export type Category = '操作' | '展示' | '表单' | '反馈'

interface Entry {
  slug: string
  englishName: string
  name: string
  component: string
  category: Category
  description: string
}

export const catalog = [
  { slug: 'button', englishName: 'Button', name: '玻璃按钮', component: 'GlassButton', category: '操作', description: '通透的玻璃按钮，悬停时轻轻鼓起，按压时弹性形变。' },
  { slug: 'action-button', englishName: 'Action Button', name: '动作按钮', component: 'GlassActionButton', category: '操作', description: '在提交动作时依次呈现进行中、完成和可重试状态。' },
  { slug: 'tabs', englishName: 'Tabs', name: '分段切换', component: 'GlassTabs', category: '操作', description: '像透镜一样滑动的选中态，用来在几种视图之间切换。' },
  { slug: 'badge', englishName: 'Badge', name: '状态徽标', component: 'GlassBadge', category: '展示', description: '文字沿玻璃徽标中流过，边缘随之折射。' },
  { slug: 'slide-to-confirm', englishName: 'Slide to Confirm', name: '滑动确认', component: 'GlassSlideToConfirm', category: '操作', description: '把滑块拉到轨道末端确认，提前松手时滑块会弹回。' },
  { slug: 'card', englishName: 'Card', name: '玻璃卡片', component: 'GlassCard', category: '展示', description: '供内容浮在上方的玻璃表面。玻璃边缘会折射卡片背后的页面内容。' },
  { slug: 'slider', englishName: 'Slider', name: '范围滑杆', component: 'GlassSlider', category: '表单', description: '沿轨道拖动玻璃滑块，用于调节连续数值。' },
  { slug: 'switch', englishName: 'Switch', name: '玻璃开关', component: 'GlassSwitch', category: '表单', description: '带弹性滑块的开关，轻触即可切换状态。' },
  { slug: 'checkbox', englishName: 'Checkbox', name: '玻璃复选框', component: 'GlassCheckbox', category: '表单', description: '用玻璃勾选框呈现布尔值，支持原生表单。' },
  { slug: 'select', englishName: 'Select', name: '选择器', component: 'GlassSelect', category: '表单', description: '从玻璃触发按钮展开选项列表，用于单选。' },
  { slug: 'button-group', englishName: 'Button Group', name: '按钮组', component: 'GlassButtonGroup', category: '操作', description: '把相关动作放在同一块玻璃工具栏里。' },
  { slug: 'dropdown-menu', englishName: 'Dropdown Menu', name: '下拉菜单', component: 'GlassDropdownMenu', category: '操作', description: '由按钮展开的浮层，用于容纳一组低频操作。' },
  { slug: 'popover', englishName: 'Popover', name: '气泡浮层', component: 'GlassPopover', category: '展示', description: '从触发位置旁展开一小块玻璃，用于提示或放置轻量操作。' },
  { slug: 'menu', englishName: 'Menu', name: '操作菜单', component: 'GlassMenu', category: '操作', description: '支持方向键导航、禁用项与选择事件的玻璃菜单。' },
  { slug: 'search', englishName: 'Search', name: '搜索框', component: 'GlassSearch', category: '表单', description: '空闲时各搜索分类会从玻璃中分离成液滴。输入关键词后，玻璃会向下展开结果。' },
  { slug: 'input', englishName: 'Input', name: '输入框', component: 'GlassInput', category: '表单', description: '带清空按钮和校验反馈的玻璃输入框。' },
  { slug: 'dialog', englishName: 'Dialog', name: '对话框', component: 'GlassDialog', category: '反馈', description: '带磨砂遮罩和焦点管理的模态对话框。' },
  { slug: 'accordion', englishName: 'Accordion', name: '手风琴', component: 'GlassAccordion', category: '展示', description: '可展开的玻璃面板，支持单项或多项打开。' },
  { slug: 'toast', englishName: 'Toast', name: '轻提示', component: 'GlassToaster', category: '反馈', description: '适合反馈保存、同步等操作结果的临时提示。' },
  { slug: 'date-reel', englishName: 'Date Reel', name: '日期滚轮', component: 'GlassDateReel', category: '表单', description: '用滚轮选择日期或时间，自动适应每月天数。' },
  { slug: 'sweep', englishName: 'Sweep', name: '扫幕过渡', component: 'sweepPage', category: '反馈', description: '沿用上游的波面与色带，在页面过渡里切换内容。' },
] as const satisfies readonly Entry[]

export type ComponentSlug = (typeof catalog)[number]['slug']

export const categories = ['全部', '操作', '展示', '表单', '反馈'] as const
