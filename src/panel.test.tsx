import { assert, test } from 'orca/testing'
import { compact, keyFor, problem, render } from './view.ts'
import { empty } from './usage.ts'

test('双语、真零及错误转义',()=>{
  assert.equal(compact(0).text,'0')
  assert.equal(compact(12345).text,'1.23 万')
  assert.equal(compact(2300000,'en').text,'2.30M')
  assert.match(problem('<img>'),/&lt;img&gt;/)
})
test('七个按钮、昨天联动、任意日期与空记录',()=>{
  const data=empty(new Date('2024-01-01T12:00:00'))
  assert.equal(keyFor(data.today,'2023-12-31'),'yesterday')
  assert.equal(keyFor(data.today,data.today),'today')
  const html=render(data,'yesterday','zh')
  assert.equal(html.split('class="tick"').length,8)
  assert.match(html,/2023-12-31 · 昨日/)
  assert.match(html,/data-day="2023-12-31" aria-pressed="true"/)
  assert.match(html,/无记录/)
  assert.equal(html.includes('class="metrics"'),false)
  assert.equal(html.includes('模型用量'),false)
  assert.match(render(data,'2023-02-01','en'),/2023-02-01/)
})
test('拆分口径、精确悬停值和自定义名称转义',()=>{
  const data=empty(new Date('2024-01-01T12:00:00'))
  data.all=data.d90={total:123456,usd:0,models:[{name:'<svg>',total:123456}],
    detail:{read:100,write:5,uncached:123351,split:null}}
  data.offset=10
  data.label='<img>'
  data.limited=true
  const html=render(data,'all','zh')
  assert.match(html,/123,456 tokens/)
  assert.match(html,/近 90 天/)
  assert.match(html,/&lt;svg&gt;/)
  assert.match(html,/&lt;img&gt;/)
  assert.match(html,/100.0%/)
  assert.match(html,/缓存读占比/)
  assert.match(html,/\$0.00/)
})
test('日环比需两天实数且前日大于零，日期跨年与今日上限',()=>{
  const data=empty(new Date('2024-01-01T12:00:00'))
  const row={total:80,usd:null,models:[],detail:null}
  data.daily[data.today]=row
  const today=()=>render(data,'today','zh')
  assert.equal(today().includes('class="delta'),false)
  data.daily['2023-12-31']={...row,total:0}
  assert.equal(today().includes('class="delta'),false)
  data.daily['2023-12-31']={...row,total:100}
  assert.match(today(),/较昨日 -20.0%/)
  assert.match(today(),/data-step="prev" data-day="2023-12-31"/)
  assert.match(today(),/data-step="next"[^>]+disabled/)
  assert.equal(render(data,'d7','zh').includes('class="delta'),false)
  data.daily[data.today]={...row,total:0}
  assert.match(today(),/较昨日 -100.0%/)
  data.daily[data.today]={...row,total:150}
  assert.match(render(data,'today','en'),/\+50.0% vs prev/)
  assert.equal(render(data,'2024-01-02','en').includes('class="delta'),false)
})
test('均值取七根实测柱，缺日不补零，缓存环使用真实分母',()=>{
  const data=empty(new Date('2024-01-07T12:00:00'))
  const row={total:100,usd:null,models:[],detail:{read:45,uncached:55,write:0,split:null}}
  data.d7={...row,total:700}
  for(let i=2;i<=7;i++) data.daily['2024-01-0'+i]=row
  assert.equal(render(data,'today','zh').includes('class="guide"'),false)
  data.daily['2024-01-01']={...row,total:0}
  const html=render(data,'today','zh')
  assert.match(html,/stroke-dasharray="45 100"/)
  assert.match(html,/stroke-dasharray="2 3"/)
  assert.match(html,/均值<\/span> 86/)
  assert.match(html,/class="tip">100/)
  assert.equal(html.includes('等效 API 价'),false)
  assert.match(render(data,'all','en'),/Pick a day/)
})
