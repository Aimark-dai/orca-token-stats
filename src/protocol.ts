export type Mode = 'auto' | 'custom'
export type Language = 'zh' | 'en'
export type Period = 'today' | 'yesterday' | 'd7' | 'all'
export type Detail = {
  read: number | null
  write: number | null
  uncached: number
  split: { input: number, output: number } | null
}
export type Usage = {
  total: number
  usd: number | null
  detail: Detail | null
  models: { name: string, total: number }[]
}
export type Dashboard = {
  collected: string
  today: string
  daily: Record<string, Usage>
  d7: Usage | null
  d90: Usage | null
  all: Usage | null
  offset: number
  label: string
  limited: boolean
  skipped: number
}
export type Preferences = { mode: Mode, custom: boolean, language?: Language }
export type Answer = Preferences & (
  { data: Dashboard } | { pending: number } | { error: 'config' | 'source' | 'stale' | 'scan' | 'worker' }
)
export type Query = { mode?: Mode, poll?: boolean }
declare module 'orca' {
  interface PluginRequests {
    'usage.read': { input: Query, output: Answer }
  }
}
