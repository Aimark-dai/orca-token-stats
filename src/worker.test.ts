import { assert, test } from 'orca/testing'
import { config } from './worker.ts'
import { Session, aggregate } from './logs.ts'
import { dashboard, shift } from './usage.ts'

const date = '2024-03-01'
const now = new Date(date+'T12:00:00')
function sample() {
  const today = {since:date,until:date,total:100,nocache:16,cacheRead:80,cacheWrite:4,costUsd:2,
    models:[{name:'abc',total:90},{name:'def',total:10}]}
  const yesterday = {...today,since:'2024-02-29',until:'2024-02-29'}
  return {collectedAt:now.toISOString(),
    ranges:{today,yesterday,d7:{...today,total:200,since:shift(date,-6)},
      d90:{...today,total:200,since:shift(date,-89)},all:{since:'2023-01-01',until:date,total:250}},
    days:[{date,total:100},{date:'2024-02-28',total:0}],
    historyDays:[{date:'2023-01-02',total:20}],historicalDistribution:[{total:30}],
    manualAdjustment:{tokens:10}}
}

test('单日、闰日、真零和缺日',()=>{
  const data=dashboard(sample(),null,now)
  assert.equal(data.daily[date].total,100)
  assert.equal(data.daily['2024-02-29'].models.length,2)
  assert.equal(data.daily['2024-02-28'].total,0)
  assert.equal(data.daily['2024-02-27'],undefined)
  assert.equal(data.d7?.total,200)
  assert.equal(shift('2025-01-01',-1),'2024-12-31')
})
test('自定义补计只加一次，错误只影响历史',()=>{
  const rank=sample()
  assert.equal(dashboard(rank,null,now,{legacyOffsetTokens:10}).all?.total,250)
  assert.equal(dashboard(rank,null,now,{legacyOffsetTokens:15}).all,null)
  rank.ranges.all.total++
  assert.equal(dashboard(rank,null,now).all,null)
  const {manualAdjustment,historicalDistribution,...basic}=sample()
  assert.equal(dashboard(basic,null,now,{legacyOffsetTokens:5}).all?.total,255)
  assert.equal(dashboard(basic,null,now).daily[date].total,100)
})
test('拒绝过期、错日、重复和无效配置',()=>{
  const rank=sample()
  assert.throws(()=>dashboard(rank,null,new Date(now.getTime()+86400000)))
  rank.days.push({date,total:100})
  assert.throws(()=>dashboard(rank,null,now))
  assert.throws(()=>config({mode:'custom'}))
  assert.throws(()=>config({jsonPath:'relative.json'}))
  assert.throws(()=>config({legacyOffsetTokens:-1}))
  assert.deepEqual(config({}),{})
})
test('只有完整同批明细能拆输入输出',()=>{
  const local={status:'complete',collectedAt:now.toISOString(),
    days:[{date,total:{input:10,output:6,cacheRead:80,cacheWrite:4}}]}
  const split=()=>dashboard(sample(),local,now).daily[date].detail?.split
  assert.deepEqual(split(),{input:10,output:6})
  local.days[0].total.input++
  assert.equal(split(),null)
  local.days[0].total.input--
  local.collectedAt='2024-01-01'
  assert.equal(split(),null)
})
test('Claude 去重、独立读写与跨文件汇总',()=>{
  const session=new Session('Claude')
  const message={id:'same',model:'claude-x',usage:{input_tokens:12,output_tokens:3,cache_read_input_tokens:50,cache_creation_input_tokens:5}}
  session.line(JSON.stringify({timestamp:now,type:'assistant',message}))
  session.line(JSON.stringify({timestamp:now,type:'user',message}))
  const data=aggregate([session,session],now)
  assert.equal(data.all?.total,70)
  assert.deepEqual(data.d7?.detail,{uncached:15,read:50,write:5,split:{input:12,output:3}})
  assert.equal(data.all?.usd,null)
})
test('Codex 同一事件两种格式、累计增量与模型归属',()=>{
  const s=new Session('Codex')
  const usage={input_tokens:25,cached_input_tokens:10,output_tokens:5}
  s.line(JSON.stringify({type:'turn_context',payload:{model:'model-a'}}))
  s.line(JSON.stringify({timestamp:now,type:'token_usage_record',payload:{usage,thread_token_usage:usage}}))
  for (const input_tokens of [25,25,35]) {
    s.line(JSON.stringify({timestamp:now,type:'event_msg',payload:{type:'token_count',
      info:{total_token_usage:{...usage,input_tokens}}}}))
  }
  const data=aggregate([s],now)
  assert.equal(data.all?.total,40)
  assert.equal(data.all?.detail?.split?.input,25)
  assert.equal(data.all?.models[0].name,'model-a')
})
test('其他代理、缺失费用、无效行和历史窗口',()=>{
  const s=new Session('Gemini')
  s.line(JSON.stringify({date,model:'g',usageMetadata:{promptTokenCount:22,cachedContentTokenCount:2,candidatesTokenCount:9,thoughtsTokenCount:4},costUSD:0.2}))
  s.line(JSON.stringify({date:shift(date,-7),usage:{input_tokens:8,output_tokens:2}}))
  s.line(JSON.stringify({date:shift(date,-90),usage:{input_tokens:1,output_tokens:1}}))
  s.line('{')
  assert.equal(s.skipped,1)
  const data=aggregate([s],now)
  assert.equal(data.all?.total,47)
  assert.equal(data.d7?.total,35)
  assert.equal(data.d90?.total,45)
  assert.equal(data.d7?.usd,0.2)
  assert.equal(data.all?.usd,null)
})
