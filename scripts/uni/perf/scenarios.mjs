// CSS targets shared by USB interaction and idle checks. Validate names before
// changing the test scene so a typo cannot silently measure another page.
export const scenarios = {
  Tabs:'[role=radio]', Switch:'[role=switch]', Slider:'[data-slot=slider-track]', Checkbox:'[role=checkbox]',
  Button:'button', Card:'[data-glass-host]', Badge:'button', Accordion:'[data-slot=accordion-trigger]',
  ActionButton:'button', ButtonGroup:'button', Carousel:'[aria-label="Next slide"]', Counter:'button',
  DateReel:'[role=spinbutton]', Dialog:'button', DropdownMenu:'button', Input:'input', Menu:'button',
  Popover:'button', Search:'input', Select:'button', SlideToConfirm:'[role=slider]', SwipeList:'.glass-swipe-card',
  Toaster:'button', Together:'[role=radio]', Linked:'[role=radio]', Grid:'[role=switch]', Panels:'[role=radio]', Roam:'header [role=radio]',
}
