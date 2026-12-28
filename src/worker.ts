import type { OrcaWorkerApi } from 'orca/worker'
import { lstat, open } from 'node:fs/promises'
import { homedir } from 'node:os'
import { isAbsolute, join } from 'node:path'
import { scan } from './logs.ts'
import { dashboard, valid } from './usage.ts'
import type { Settings } from './usage.ts'
import type { Answer, Language, Mode, Preferences, Query } from './protocol.ts'

type Config = Settings & { mode?: Mode, jsonPath?: string, detailPath?: string, language?: Language }

function pathFor(path: string) {
  const file = path.startsWith('~/') ? join(homedir(),path.slice(2)) : path
  if (!isAbsolute(file) || /^[\\/]{2}/.test(file)) throw Error('path')
  return file
}

async function read(path: string, limit: number, signal: AbortSignal): Promise<unknown> {
  signal.throwIfAborted()
  const filePath = pathFor(path)
  const stat = await lstat(filePath)
  if (!stat.isFile() || stat.size>limit) throw Error('limit')
  const file = await open(filePath,'r')
  const bytes = new Uint8Array(stat.size+1)
  try {
    let size=0
    while (size < bytes.length) {
      signal.throwIfAborted()
      const { bytesRead } = await file.read(bytes.subarray(size))
      if (!bytesRead) break
      size += bytesRead
    }
    if (size !== stat.size) throw Error('changed')
    return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,size)))
  } finally { await file.close() }
}

export function config(raw: unknown): Config {
  const c = raw as Config
  if (!c || typeof c !== 'object' || Array.isArray(c) ||
      (c.mode !== undefined && c.mode !== 'auto' && c.mode !== 'custom') ||
      (c.language !== undefined && c.language !== 'en' && c.language !== 'zh') ||
      (c.legacyOffsetTokens !== undefined && !valid(c.legacyOffsetTokens)) ||
      (c.mode === 'custom' && !c.jsonPath)) throw Error('config')
  for (const path of [c.jsonPath,c.detailPath]) if (path !== undefined) pathFor(path)
  return c
}

// 面板只传模式，不接收任意路径。扫描在后台继续，面板可以随时切回 JSON。
let job: Promise<Answer> | undefined
let last: Answer | undefined
let processed = 0
let finished = 0
async function automatic(prefs: Preferences, poll: boolean): Promise<Answer> {
  if (!job && last && (poll || Date.now()-finished<2000)) return {...last,...prefs}
  if (!job) {
    processed=0
    job = scan(homedir(),n=>{ processed=n }).then<Answer>(data=>({...prefs,data}))
      .catch((): Answer=>({...prefs,error:'scan'}))
      .then(result=>{
        last=result
        finished=Date.now()
        job=undefined
        return result
      })
  }
  return Promise.race([job,new Promise<Answer>(resolve=>setTimeout(()=>resolve({...prefs,pending:processed}),180))])
}

export async function load(query: Query | undefined, signal: AbortSignal): Promise<Answer> {
  let prefs: Preferences = { mode:'auto',custom:false }
  const timeout = AbortSignal.any([signal,AbortSignal.timeout(3500)])
  let c: Config
  try {
    const file = join(homedir(),'.config','orca-token-stats','config.json')
    c = config(await read(file,65536,timeout).catch(e=>{
      if (e.code==='ENOENT') return {}
      throw e
    }))
    const mode = query?.mode ?? c.mode ?? (c.jsonPath ? 'custom' : 'auto')
    prefs = { mode,custom:!!c.jsonPath,...(c.language ? {language:c.language} : {}) }
  } catch {
    if (query?.mode !== 'auto') return {...prefs,error:'config'}
    c={}
  }
  if (prefs.mode==='auto') return automatic(prefs,!!query?.poll)
  if (!c.jsonPath) return {...prefs,error:'config'}
  try {
    const [rank,local] = await Promise.all([read(c.jsonPath,8*1024*1024,timeout),
      c.detailPath ? read(c.detailPath,8*1024*1024,timeout).catch(()=>undefined) : undefined])
    return {...prefs,data:dashboard(rank,local,new Date(),c)}
  } catch (e) {
    return {...prefs,error:e instanceof Error && e.message==='stale' ? 'stale' : 'source'}
  }
}

export default function activate(orca: OrcaWorkerApi) {
  orca.panels.handle('usage.read',(query,ctx)=>load(query,ctx.signal))
}
