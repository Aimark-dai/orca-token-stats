import type { Answer, Language, Mode } from './protocol.ts'
import { css } from './style.ts'
import { keyFor, problem, render } from './view.ts'

const style = document.createElement('style')
style.textContent = css
document.head.append(style)
document.body.innerHTML = `<main>
  <div class="head"><header><h1><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.55" aria-hidden="true">
      <circle cx="6" cy="9.5" r="4.6"/><circle cx="10" cy="6.5" r="4.6"/>
    </svg><span></span></h1>
    <div class="right"><button id="options" aria-expanded="false" aria-controls="settings">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
        <path d="M3 7h4m6 0h8M3 17h8m6 0h4"/><circle cx="10" cy="7" r="3"/><circle cx="14" cy="17" r="3"/>
      </svg></button>
      <button id="reload">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
          <path d="M20 11a8 8 0 1 0-2 6M20 4v7h-7"/>
        </svg>
      </button>
    </div>
  </header>
  <nav><button data-key="today"></button><button data-key="yesterday"></button><button data-key="d7"></button><button data-key="all"></button></nav>
  </div>
  <div hidden id="settings"><button id="language"></button><button data-mode="auto"></button><button data-mode="custom"></button></div>
  <div id="output" aria-live="polite"></div>
</main>`

const tabs = Array.from(document.querySelectorAll<HTMLButtonElement>('nav button'))
const sources = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-mode]'))
const reload = document.querySelector<HTMLButtonElement>('#reload')!
const language = document.querySelector<HTMLButtonElement>('#language')!
const output = document.getElementById('output')!
const options = document.querySelector<HTMLButtonElement>('#options')!
const settings = document.getElementById('settings')!
let key = 'today'
let answer: Answer | undefined
let mode: Mode | undefined
let lang: Language = navigator.language.startsWith('zh') ? 'zh' : 'en'
let languageChosen = false
let request = 0

function draw() {
  const t = (zh:string,en:string)=>lang==='zh'?zh:en
  document.documentElement.lang = lang
  document.querySelector('h1 span')!.textContent = t('Token 统计','Token Stats')
  document.querySelector('nav')!.setAttribute('aria-label',t('统计区间','Period'))
  language.textContent = t('EN','中文')
  reload.title = t('刷新','Refresh')
  reload.setAttribute('aria-label',reload.title)
  const labels = [t('今日','Today'),t('昨日','Yesterday'),t('近 7 天','7 days'),t('全部','All time')]
  tabs.forEach((tab,i)=>{
    tab.textContent = labels[i]
    tab.setAttribute('aria-pressed',String(key===tab.dataset.key))
  })
  options.title=t('设置','Settings')
  options.setAttribute('aria-label',options.title)
  sources.forEach(button=>{
    const auto = button.dataset.mode==='auto'
    button.textContent = auto ? t('本机 Agent 日志','Local agent logs') : 'TokenRank JSON'
    button.setAttribute('aria-pressed',String(button.dataset.mode===answer?.mode))
    button.disabled = !auto && !answer?.custom
  })
  const errors = {
    config:t('本机配置无效，检查 JSON 和文件路径。','Check local configuration and file paths.'),
    source:t('无法读取或核对本机 JSON。','Cannot read or verify the local JSON.'),
    stale:t('采集时间或日期不符，等待数据源更新。','Date mismatch. Waiting for a current snapshot.'),
    scan:t('扫描超时或超过安全上限，请刷新重试。','Scan timed out or exceeded limits. Try refreshing.'),
    worker:t('后台读取失败，请刷新。','Worker unavailable. Try refreshing.')
  }
  output.innerHTML = !answer ? t('读取中…','Loading…') :
    'error' in answer ? problem(errors[answer.error]) :
    'pending' in answer ? t('正在扫描本机日志… ','Scanning local logs… ')+answer.pending :
    render(answer.data,key,lang)
}

async function refresh(poll=false) {
  const id = ++request
  reload.disabled=true
  try {
    const result = await orca.plugin.request('usage.read',{...(mode ? {mode} : {}),poll},{ timeoutMs:5000 })
    if (id!==request) return
    answer=result
    if (!languageChosen && result.language) lang=result.language
  } catch {
    if (id!==request) return
    answer={ mode:mode ?? 'auto',custom:!!answer?.custom,error:'worker' }
  }
  reload.disabled='pending' in answer
  draw()
  if ('pending' in answer) setTimeout(()=>{ if (request===id) void refresh(true) },600)
}

for (const tab of tabs) tab.onclick=()=>{ key=tab.dataset.key!; draw() }
for (const button of sources) button.onclick=()=>{
  mode=button.dataset.mode as Mode
  options.click()
  void refresh()
}
function select(date:string) {
  if (!answer || !('data' in answer)) return
  key=keyFor(answer.data.today,date)
  draw()
  document.querySelector('main')!.scrollIntoView({block:'start'})
}
output.onclick=e=>{
  const button=(e.target as Element).closest<HTMLButtonElement>('[data-day]')
  if (!button || button.disabled) return
  select(button.dataset.day!)
  if (e.detail===0) {
    const selector=button.dataset.step ? `[data-step="${button.dataset.step}"]:enabled` : '.tick[aria-pressed=true]'
    const focus=output.querySelector<HTMLButtonElement>(selector) ?? output.querySelector<HTMLInputElement>('input')
    focus?.focus({preventScroll:true})
  }
}
output.onchange=e=>{
  const field=e.target as HTMLInputElement
  if (field.type==='date' && field.value && field.validity.valid) select(field.value)
}
options.onclick=()=>{
  settings.hidden=!settings.hidden
  options.setAttribute('aria-expanded',String(!settings.hidden))
}
language.onclick=()=>{
  options.click()
  languageChosen=true
  lang=lang==='zh'?'en':'zh'
  draw()
}
reload.onclick=()=>void refresh()
draw()
void refresh()
