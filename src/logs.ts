import { lstat, open, readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { Buffer } from 'node:buffer'
import { count, cost, day, empty, models, shift, valid, validDate } from './usage.ts'
import type { Dashboard, Usage } from './protocol.ts'

type Tokens = { input: number, output: number, read: number, write: number }
type Event = Tokens & { date: string, model: string, id: string, usd: number | null }
type Source = 'Claude' | 'Codex' | 'Gemini' | 'Antigravity'
type Fields = Record<string, unknown>
function fields(value: unknown): Fields {
  return value && typeof value === 'object' ? value as Fields : {}
}

function tokens(u: Fields, source: Source): Tokens | null {
  const read = u.cache_read_input_tokens ?? u.cached_input_tokens ?? u.cachedContentTokenCount ??
    fields(u.input_tokens_details).cached_tokens ?? fields(u.prompt_tokens_details).cached_tokens ?? u.cacheRead ?? 0
  const write = u.cache_creation_input_tokens ?? u.cache_write_input_tokens ?? u.cacheWrite ?? 0
  const input = u.input_tokens ?? u.prompt_tokens ?? u.promptTokenCount ?? u.input
  const output = u.output_tokens ?? u.completion_tokens ?? u.candidatesTokenCount ?? u.output
  const thoughts = u.candidatesTokenCount !== undefined ? u.thoughtsTokenCount ?? 0 : 0
  if (!valid(input) || !valid(output) || !valid(read) || !valid(write) || !valid(thoughts)) return null
  const inclusive = u.cached_input_tokens !== undefined || u.prompt_tokens !== undefined ||
    u.promptTokenCount !== undefined || u.input_tokens_details !== undefined ||
    (source === 'Codex' && u.input_tokens !== undefined && u.cache_read_input_tokens === undefined)
  const net = inclusive ? input-read-write : input
  if (net < 0) return null
  return { input:net, output:output+thoughts, read, write }
}

export class Session {
  model = ''
  previous: Tokens | null = null
  events: Event[] = []
  skipped = 0
  readonly source: Source
  constructor(source: Source) { this.source = source }

  line(text: string) {
    let row: Fields
    try { row = fields(JSON.parse(text)) }
    catch { this.skipped++; return }
    const p = fields(row.payload), msg = fields(row.message), info = fields(p.info ?? row.info)
    const model = p.model ?? msg.model ?? row.model ?? row.modelVersion
    if (typeof model === 'string' && model.trim()) this.model = model.slice(0,128)
    if (row.type === 'turn_context' || (this.source === 'Claude' && row.type && row.type !== 'assistant')) return
    const total = tokens(fields(p.thread_token_usage ?? info.total_token_usage),this.source)
    const usage = fields(msg.usage ?? p.usage ?? row.usage ?? info.last_token_usage ?? row.usageMetadata ?? p.usageMetadata)
    let value = tokens(usage,this.source)
    if (total) {
      // 同一请求可能同时写入 token_usage_record 和 token_count，累计值相同只记一次。
      const prev = this.previous
      this.previous = total
      if (prev && total.input === prev.input && total.output === prev.output &&
          total.read === prev.read && total.write === prev.write) return
      if (!value && prev) {
        const diff = { input:total.input-prev.input, output:total.output-prev.output,
          read:total.read-prev.read, write:total.write-prev.write }
        if (Object.values(diff).every(valid)) value = diff
      }
      value ??= total
    }
    if (!value) {
      if (Object.keys(usage).length) this.skipped++
      return
    }
    const stamp = row.timestamp ?? p.timestamp ?? row.date ?? row.ts
    if (typeof stamp !== 'string' && typeof stamp !== 'number') { this.skipped++; return }
    const date = typeof stamp === 'string' && validDate(stamp) ? stamp :
      day(new Date(typeof stamp === 'number' && stamp < 1e11 ? stamp*1000 : stamp))
    if (!validDate(date)) { this.skipped++; return }
    const id = msg.id ?? p.response_id ?? row.requestId ?? row.responseId
    this.events.push({ ...value, date, model:this.model || this.source,
      id: typeof id === 'string' && id ? this.source + ':' + id.slice(0,200) : '',
      usd:cost(row.costUSD ?? row.costUsd ?? row.cost_usd ?? usage.costUsd ?? p.costUsd) })
  }
}

function sum(rows: Event[]): Usage {
  let input=0, output=0, read=0, write=0, usd: number | null = rows.length ? 0 : null
  const byModel = new Map<string,number>()
  for (const r of rows) {
    input+=r.input
    output+=r.output
    read+=r.read
    write+=r.write
    usd = usd !== null && r.usd !== null ? usd+r.usd : null
    byModel.set(r.model,(byModel.get(r.model) ?? 0)+r.input+r.output+r.read+r.write)
  }
  return { total:count(input+output+read+write), usd,
    detail:{ read,write,uncached:input+output,split:{ input,output } },
    models:models(Array.from(byModel, ([name,total])=>({name,total}))) }
}

export function aggregate(files: Session[], now: Date): Dashboard {
  const data = empty(now)
  const unique = new Map<string,Event>()
  const events: Event[] = []
  for (const file of files) {
    data.skipped += file.skipped
    for (const e of file.events) {
      if (e.date > data.today) continue
      if (e.id) {
        const old = unique.get(e.id)
        // 流式响应会补写同一消息，选择输出最完整的一条。
        if (!old || old.output <= e.output) unique.set(e.id,e)
      }
      else events.push(e)
    }
  }
  for (const e of unique.values()) events.push(e)
  const days = new Map<string,Event[]>()
  for (const event of events) {
    const rows = days.get(event.date) ?? []
    rows.push(event)
    days.set(event.date,rows)
  }
  for (const [date,rows] of days) data.daily[date] = sum(rows)
  const d7 = shift(data.today,-6), d90 = shift(data.today,-89)
  data.d7 = sum(events.filter(e=>e.date>=d7))
  data.d90 = sum(events.filter(e=>e.date>=d90))
  data.all = sum(events)
  return data
}

const MiB = 1024*1024
const cache = new Map<string,{ size:number, mtime:number, session:Session }>()
const roots: [Source,string][] = [
  ['Claude','.claude/projects'],['Codex','.codex/sessions'],['Gemini','.gemini'],['Antigravity','.antigravity']
]

// 按块读，先过滤无关行。跨块只保留最后一行，超长行整行跳过。
async function parse(path: string, source: Source, check: () => void) {
  const session = new Session(source)
  const file = await open(path,'r')
  const buf = Buffer.alloc(MiB)
  const decoder = new TextDecoder()
  let tail = '', over = false
  try {
    for (;;) {
      check()
      const {bytesRead:n} = await file.read(buf)
      if (!n) break
      let start = 0
      while (start<n) {
        const next = buf.indexOf(10,start)
        const end = next<0 || next>=n ? n : next
        if (end === n || tail || over) {
          if (!over) tail += decoder.decode(buf.subarray(start,end),{stream:end===n})
          if (tail.length>16*MiB) { over = true; session.skipped++; tail=''; decoder.decode() }
          if (end<n) {
            if (!over && /"(usage|usageMetadata|token_count|turn_context)"/.test(tail)) session.line(tail)
            tail=''
            over=false
          }
        } else {
          const line = buf.subarray(start,end) as typeof buf
          if (line.indexOf('"usage') !== -1 ||
              (source === 'Codex' && (line.indexOf('"token_count"') !== -1 || line.indexOf('"turn_context"') !== -1))) {
            const s = buf.toString('utf8',start,end)
            if (/"(usage|usageMetadata|token_count|turn_context)"/.test(s)) session.line(s)
          }
        }
        start=end+1
      }
    }
    if (tail && /"(usage|usageMetadata|token_count|turn_context)"/.test(tail)) session.line(tail)
    return session
  } finally { await file.close() }
}

let listing: { home:string, at:number, files:{path:string,source:Source}[] } | undefined
export async function scan(home: string, progress: (n:number)=>void, limitMs=90000) {
  const deadline = Date.now()+limitMs
  const files: { path:string, source:Source }[] = []
  let dirs=0, skipped=0, done=0
  function check() {
    if (Date.now()>deadline) throw Error('timeout')
  }
  async function walk(path: string, source: Source, depth=0) {
    check()
    if (++dirs>30000 || files.length>=30000) throw Error('limit')
    if (depth>24) { skipped++; return }
    const entries = await readdir(path,{withFileTypes:true}).catch(e=>{
      if (depth || e.code!=='ENOENT') skipped++
      return []
    })
    for (const entry of entries) {
      if (entry.isDirectory() && !['.git','node_modules','extensions','cache'].includes(entry.name)) {
        await walk(join(path,entry.name),source,depth+1)
      } else if (entry.isFile() && entry.name.endsWith('.jsonl')) {
        if (files.length>=30000) throw Error('limit')
        files.push({path:join(path,entry.name),source})
      }
    }
  }
  if (listing && listing.home===home && Date.now()-listing.at<30000) {
    for (const item of listing.files) files.push(item)
  } else {
    await Promise.all(roots.map(([source,dir])=>walk(join(home,dir),source)))
    if (!skipped) listing={ home,at:Date.now(),files:files.slice() }
  }
  const sessions = new Map<string, Session>()
  const seen = new Set(files.map(f=>f.path))
  for (const path of cache.keys()) if (!seen.has(path)) cache.delete(path)
  async function next() {
    for (;;) {
      check()
      const item = files.pop()
      if (!item) return
      const {path,source} = item
      try {
        const stat = await lstat(path)
        if (!stat.isFile() || stat.size>1024*MiB) { skipped++; continue }
        const old = cache.get(path)
        const session = old && old.size===stat.size && old.mtime===stat.mtimeMs ?
          old.session : await parse(path,source,check)
        cache.set(path,{size:stat.size,mtime:stat.mtimeMs,session})
        sessions.set(path,session)
      } catch { skipped++ }
      progress(++done)
    }
  }
  await Promise.all(Array.from({length:4},next))
  check()
  const data = aggregate([...sessions.keys()].sort().map(p=>sessions.get(p)!),new Date())
  data.skipped+=skipped
  return data
}
