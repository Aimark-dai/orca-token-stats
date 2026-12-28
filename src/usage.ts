import type { Dashboard, Usage } from './protocol.ts'

export function day(date: Date) {
  return [date.getFullYear(), String(date.getMonth()+1).padStart(2,'0'), String(date.getDate()).padStart(2,'0')].join('-')
}

// 日历加减按日期进行，避免夏令时切换跳过一天。
export function shift(date: string, delta: number) {
  const d = new Date(date + 'T00:00:00Z')
  d.setUTCDate(d.getUTCDate() + delta)
  return d.toISOString().slice(0,10)
}
export function validDate(s: string) {
  return /^\d{4}-\d\d-\d\d$/.test(s) && Number.isFinite(Date.parse(s)) && shift(s,0) === s
}
export function valid(n: unknown): n is number {
  return typeof n === 'number' && n >= 0 && Number.isSafeInteger(n)
}
export function count(n: unknown) {
  if (!valid(n)) throw Error('count')
  return n
}
export function cost(n: unknown) {
  return typeof n === 'number' && n >= 0 && Number.isFinite(n) ? n : null
}
export function empty(date: Date): Dashboard {
  return { collected: date.toISOString(), today: day(date), daily: {}, all: null, d7: null, d90: null,
    offset: 0, label: '', limited: false, skipped: 0 }
}
export function models(rows: Usage['models']) {
  const totals = new Map<string,number>()
  for (const row of rows) {
    if (typeof row?.name !== 'string' || !row.name.trim() || !valid(row.total)) continue
    const name = row.name.trim().slice(0,128)
    totals.set(name, count((totals.get(name) ?? 0) + row.total))
  }
  return Array.from(totals, ([name,total]) => ({ name,total })).sort((a,b) => b.total-a.total)
}

type Row = {
  date: string, total: number, source?: string, costUsd?: number, models?: Usage['models'],
  nocache?: number, cacheRead?: number, cacheWrite?: number, input?: number, output?: number
}
type Range = Row & { since: string, until: string }
type Rank = {
  collectedAt: string, days: Row[], ranges: Record<string, Range>,
  manualAdjustment?: { tokens: number }, historyDays?: Row[], historicalDistribution?: Row[]
}
export type Settings = { legacyOffsetTokens?: number, legacyOffsetLabel?: string }
type Local = { status: string, collectedAt: string, days: { date: string, total: Row }[] }

function split(local: Local | undefined, from: string, to: string, now: Date) {
  if (local?.status !== 'complete' || !Array.isArray(local.days)) return null
  const age = now.getTime() - Date.parse(local.collectedAt)
  if (!(age >= -3000 && age < 65*60000)) return null
  const rows = local.days.filter(r => validDate(r?.date) && r.date >= from && r.date <= to)
  if (rows.length !== (Date.parse(to)-Date.parse(from))/86400000+1 ||
      new Set(rows.map(r => r.date)).size !== rows.length) return null
  const sum = (field: keyof Row) => rows.reduce((n,r) => {
    const x = r.total?.[field]
    return valid(x) ? n+x : NaN
  },0)
  return { input:sum('input'), output:sum('output'), cacheRead:sum('cacheRead'), cacheWrite:sum('cacheWrite') }
}

function usage(row: Row, local?: ReturnType<typeof split>): Usage {
  const total = count(row.total)
  const out: Usage = { total, usd: cost(row.costUsd), detail: null,
    models: models(Array.isArray(row.models) ? row.models : []) }
  const uncached = row.nocache ?? (valid(row.input) && valid(row.output) ? row.input+row.output : undefined)
  if (!valid(uncached)) return out
  const read = valid(row.cacheRead) ? row.cacheRead : null
  const write = valid(row.cacheWrite) ? row.cacheWrite : null
  // 独立取整的字段可能相差一两个单位。
  if (read !== null && write !== null && Math.abs(uncached + read + write - total) > tolerance(total)) return out
  const candidate = valid(row.input) && valid(row.output) ? row : local
  const pair = candidate && valid(candidate.input) && valid(candidate.output) &&
    candidate.input+candidate.output === uncached && candidate.cacheRead === read && candidate.cacheWrite === write
      ? { input:candidate.input, output:candidate.output } : null
  out.detail = { read,write,uncached,split:pair }
  return out
}

function tolerance(n: number) {
  return n >= 1e6 && n % 1e6 === 0 ? 2e6 : 0
}

export function dashboard(raw: unknown, detail: unknown, now: Date, options: Settings = {}): Dashboard {
  const rank = raw as Rank
  const data = empty(now)
  const collected = new Date(rank?.collectedAt)
  if (!Number.isFinite(collected.getTime()) || !Array.isArray(rank?.days) || !rank.ranges) throw Error('source')
  if (collected.getTime() > now.getTime()+3000 || day(collected) !== data.today ||
    rank.ranges.today?.since !== data.today) throw Error('stale')
  data.collected = collected.toISOString()
  const local = detail as Local | undefined
  for (const rows of [rank.historyDays ?? [], rank.days]) {
    const seen = new Set<string>()
    for (const row of rows) {
      if (row.source === 'allocated') continue
      if (!validDate(row.date) || seen.has(row.date) || row.date > data.today) throw Error('date')
      seen.add(row.date)
      data.daily[row.date] = usage(row,split(local,row.date,row.date,now))
    }
  }
  const { today, d7, d90, all } = rank.ranges
  for (const [key,r] of Object.entries(rank.ranges)) {
    if (r.since !== r.until || !validDate(r.since) || r.until > data.today || r.source === 'allocated') continue
    if (key === 'yesterday' && r.since !== shift(data.today,-1)) continue
    const previous = data.daily[r.since]
    if (previous && Math.abs(previous.total-r.total)>tolerance(r.total)) throw Error('mismatch')
    data.daily[r.since] = usage(r,split(local,r.since,r.until,now))
  }
  if (today.until !== data.today) throw Error('date')
  const range = (r: Range, n: number) => {
    if (!r || r.until !== data.today || r.since !== shift(data.today,1-n) || !valid(r.total)) return null
    const rows = Object.entries(data.daily).filter(([date]) => date >= r.since)
    if (rows.length === n && Math.abs(rows.reduce((a,[,u])=>a+u.total,0)-r.total) >
      (n+1)*tolerance(r.total)/4) return null
    return usage(r,split(local,r.since,r.until,now))
  }
  data.d7 = range(d7,7)
  data.d90 = range(d90,90)
  data.label = typeof options.legacyOffsetLabel === 'string' ? options.legacyOffsetLabel.slice(0,48) : ''
  if (!all || !valid(all.total) || all.until !== data.today || !validDate(all.since) || all.since > all.until) return data
  // 有手工补计字段时，源文件的 all 已经计入这部分。
  const included = rank.manualAdjustment ? count(rank.manualAdjustment.tokens) : 0
  data.offset = count(options.legacyOffsetTokens ?? included)
  if ((included && included !== data.offset) || all.total < included) return data
  if (rank.historicalDistribution?.length && rank.historyDays && data.d90) {
    const base = rank.historicalDistribution.reduce((a,r)=>a+count(r.total),0)
    const rolled = rank.historyDays.filter(r=>r.date<d90.since && r.source !== 'allocated')
      .reduce((a,r)=>a+count(r.total),0)
    if (base+rolled+d90.total !== all.total) return data
  }
  data.limited = !!data.d90 && !all.models?.length
  data.all = { ...usage(all), total: count(all.total + (data.offset-included)) }
  return data
}
