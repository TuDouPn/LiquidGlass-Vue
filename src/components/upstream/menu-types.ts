export interface GlassMenuEntry {
  value: string
  label: string
  disabled?: boolean
  destructive?: boolean
  items?: GlassMenuEntry[]
}
