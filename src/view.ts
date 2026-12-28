import type { Dashboard, Detail, Language } from './protocol.ts'
import { shift, validDate } from './usage.ts'

const esc = (s:string) => s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const exact = (n:number) => n.toLocaleString('en-US') + ' tokens'
const shortDate = (s:string) => s.slice(5).replace('-', '/')
const percent = (n:number,total:number) => total ? (100*n/total).toFixed(1)+'%' : '—'
export function compact(n:number, lang: Language='zh') {
  const units: [number,string][] = lang==='en' ? [[1e12,'T'],[1e9,'B'],[1e6,'M'],[1e3,'K']] :
    [[1e12,'万亿'],[1e8,'亿'],[1e4,'万']]
  const [scale,unit] = units.find(([v])=>n>=v) ?? [1,'']
  const num = unit ? (n/scale).toFixed(2) : String(n)
  return {num,unit,text:(num+(lang==='en'?'':' ')+unit).trim()}
}

export function dateFor(today:string,key:string) {
  return key==='today' ? today : key==='yesterday' ? shift(today,-1) : validDate(key) ? key : ''
}
export function keyFor(today:string,date:string) {
  return date===today ? 'today' : date===shift(today,-1) ? 'yesterday' : date
}

export function render(data:Dashboard, key:string, lang:Language) {
  const t = (zh:string,en:string)=>lang==='zh'?zh:en
  const fmt = (n:number)=>compact(n,lang).text
  const absent = t('无记录','No records')
  const selected = dateFor(data.today,key)
  const usage = key==='d7' ? data.d7 : key==='all' ? data.all : data.daily[selected]
  const limited = key==='all' && data.limited
  const source = limited ? data.d90 : usage
  const d = source?.total ? source.detail : null
  const total = usage?.total ?? 0
  const {num,unit} = compact(total,lang)
  const usd = usage?.usd
  const money = usd == null ? '—' : '$'+usd.toLocaleString('en-US',{ minimumFractionDigits:2, maximumFractionDigits:2 })
  const today = data.today
  const yesterday = shift(today,-1)
  const days = Array.from({length:7},(_,i)=>shift(today,i-6))
  const label = selected ? selected + (selected===today ? t(' · 今日',' · Today') :
    selected===yesterday ? t(' · 昨日',' · Yesterday') : '') : key==='d7' ?
    shortDate(days[0])+' – '+shortDate(today) : data.offset && usage ?
    esc(data.label || t('含补计','Includes'))+' '+fmt(data.offset) : t('全部历史','All time')
  const recent = t('近 90 天','Last 90 days')

  function composition(detail:Detail) {
    const {split,uncached,read,write} = detail
    const parts: [string,number,string][] = split ?
      [[t('输入','Input'),split.input,'sky'],[t('输出','Output'),split.output,'green']] :
      [[t('输入＋输出','In + out'),uncached,'sky']]
    if (read !== null && write !== null) {
      parts.push([t('缓存读取','Cache read'),read,'gold'],[t('缓存写入','Cache write'),write,'violet'])
    } else if (source && source.total>=uncached) {
      parts.push([t('缓存合计','Cached'),source.total-uncached,'gold'])
    }
    return `<div class="composition">${limited ? '<small>'+recent+'</small>' : ''}
      <div class="share">${parts.filter(([,n])=>n>0).map(([,n,color])=>
        `<i style="flex:${n};--color:var(--${color})"></i>`).join('')}</div>
      <div class="legend">${parts.map(([name,n,color])=>
        `<div title="${exact(n)}"><span><i class="dot" style="--color:var(--${color})"></i>${name}</span>
          <strong>${fmt(n)}</strong></div>`).join('')}</div></div>`
  }

  function change() {
    if (!selected || !usage) return ''
    const previous = data.daily[shift(selected,-1)]?.total
    if (!previous) return ''
    const delta = (total-previous)/previous*100
    const value = (delta>0?'+':'')+delta.toLocaleString('en-US',{minimumFractionDigits:1,maximumFractionDigits:1})+'%'
    const comparison = selected===today ? '较昨日' : '较前日'
    return `<span class="delta ${delta>0?'rise':delta<0?'fall':''}">${t(comparison+' '+value,value+' vs prev')}</span>`
  }

  function calendar() {
    const date = selected || today
    const prev = shift(date,-1)
    const next = shift(date,1)
    const pick = t('按日查看','Pick a day')
    return `<div class="stepper">
      <button data-step="prev" data-day="${prev}" aria-label="${t('前一天','Previous day')}" ${date==='0001-01-01'?'disabled':''}>
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m10 4-4 4 4 4"/></svg>
      </button>
      <label class="picker">
        ${selected || `<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="2" y="3.5" width="12" height="11" rx="2"/><path d="M5 2v3m6-3v3M2 7h12"/></svg>${pick}`}
        <input type="date" aria-label="${pick}" min="0001-01-01" max="${today}" value="${selected}">
      </label>
      <button data-step="next" data-day="${next}" aria-label="${t('后一天','Next day')}" ${date>=today?'disabled':''}>
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="m6 4 4 4-4 4"/></svg>
      </button>
    </div>`
  }

  function trend() {
    const totals = days.map(date=>data.daily[date]?.total)
    const max = Math.max(...totals.map(n=>n ?? 0))
    // 只有七天都有实数才画均线，真实零值也参与计算。
    const mean = totals.every(n=>n!==undefined) ? totals.reduce((a,n)=>a+n,0)/7 : null
    const mark = (n:number)=>compact(Math.round(n),lang).text.replace(' ','')
    return `<section class="trend"><div class="line"><h2>${t('近 7 日趋势','7-day trend')}</h2>${calendar()}</div>
      ${mean===null ? '' : `<div class="average"><span>${t('均值','Avg')}</span> ${mark(mean)}</div>`}
      <div class="chart">
        ${mean===null ? '' : `<svg class="guide" aria-hidden="true" style="bottom:${max?100*mean/max:0}%">
          <line x1="0" x2="100%" y1="1" y2="1" stroke="currentColor" stroke-dasharray="2 3"/>
        </svg>`}
        ${days.map((date,i)=>{
          const n = totals[i]
          const height = n && max ? n/max*100 : 0
          const value = n===undefined ? absent : exact(n)
          return `<button type="button" class="tick" data-day="${date}" aria-pressed="${date===selected}"
            aria-label="${date} · ${value}" title="${value}" style="--height:${height}%">
            ${n===undefined ? '<span class="empty">—</span>' : `<svg class="bar" aria-hidden="true">
              <defs><linearGradient id="bar${i}" x2="0" y2="1">
                <stop offset="0"/><stop offset="1"/>
              </linearGradient></defs>
              <rect width="100%" height="100%" rx="4" fill="url(#bar${i})"/>
              <line x1="16%" x2="84%" y1=".5" y2=".5" stroke="white" stroke-opacity=".4"/>
            </svg><span class="tip">${mark(n)}</span>`}
            <span class="day">${shortDate(date)}</span></button>`
        }).join('')}
      </div></section>`
  }

  function cacheMetric(read:number, base:number) {
    const ratio = Math.min(100,100*read/base)
    return `<div class="metric cache">
      <div><small>${t('缓存读占比','Cache read')}</small><strong>${percent(read,base)}</strong></div>
      <svg width="30" height="30" viewBox="0 0 30 30" fill="none" stroke-width="3" aria-hidden="true">
        <circle cx="15" cy="15" r="12" stroke="var(--track)"/>
        <circle cx="15" cy="15" r="12" pathLength="100" stroke="var(--accent)" stroke-linecap="round"
          stroke-dasharray="${ratio} 100" transform="rotate(-90 15 15)" opacity="${read?1:0}"/>
      </svg></div>`
  }

  const models = (source?.models ?? []).filter(r=>r.total>0)
  const active = models.length
  const rows = models.map(({name,total:n},i)=>{
    const color = /^gpt|^codex/i.test(name) ? 'green' : /^gemini/i.test(name) ? 'sky' :
      /^claude/i.test(name) ? 'gold' : ['slate','violet'][i%2]
    const share = source?.total ? Math.min(100,100*n/source.total) : 0
    return `<div class="model" style="--color:var(--${color})" title="${esc(name)} · ${exact(n)}">
      <div class="line"><b><i class="dot"></i>${esc(name)}</b><span>${fmt(n)}</span>
      <span class="percent">${percent(n,source!.total)}</span></div>
      <div class="track"><i style="width:${share}%"></i></div></div>`
  })
  const noData = !usage || (total===0 && Object.keys(data.daily).length===0)
  const missing = !usage && !selected ? t('源区间缺失或核对不符','Missing or inconsistent range') : absent
  return `<div class="body">
    <div class="hero"><div class="summary"><div class="line"><span>${t('总 Token','Total tokens')}</span><small>${label}</small></div>
      <div class="measure"><div class="amount" title="${usage ? exact(total) : missing}">${!usage && !selected ? '—' : num}<span>${unit}</span></div>${change()}</div></div>
      ${d ? composition(d) : noData ? '<small>'+missing+'</small>' : ''}
    </div>
    ${usd!=null || d?.read!=null || active ? `<div class="metrics">
      ${usd!=null ? `<div class="metric"><small>${t('等效 API 价','API estimate')}</small><strong>${money}</strong></div>` : ''}
      ${d?.read!=null ? cacheMetric(d.read,source!.total) : ''}
      ${active ? `<div class="metric"><small>${t('活跃模型','Models')}</small><strong>${active}</strong></div>` : ''}
    </div>` : ''}
    ${rows.length ? `<section class="breakdown"><div class="line"><h2>${t('模型用量','By model')}</h2><small>${limited ? recent : t('占总量','Share')}</small></div>
      <div class="models">${rows.join('')}</div>
    </section>` : ''}${trend()}
  </div>
  ${data.skipped ? problem(t('已跳过异常记录 · ','Skipped · ')+data.skipped) : ''}`
}

export function problem(error:string) {
  return `<p role="alert" class="problem">${esc(error)}</p>`
}
