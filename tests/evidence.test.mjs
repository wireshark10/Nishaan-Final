import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {Script} from 'node:vm'
import {keywords} from '../src/engine.mjs'
import {digest,review} from '../src/review.mjs'

const read = file => readFile(new URL('../'+file,import.meta.url),'utf8')
const data = async file => JSON.parse(await read(file))
const items = await data('src/items.json')
const register = new Map(items.map(item=>[item.id,item]))
const reports = new Map()
for (const split of ['dev','test','stress','languages']) {
  const input = await data('evaluation/'+(['test','dev'].includes(split)?'queries':split)+'.json')
  const questions = input.filter(q=>q.split===split)
  for (const mode of ['keyword','semantic']) {
    const run = await data('evaluation/'+mode+'-'+split+'.json')
    if (mode==='semantic') for (const row of run.rows) reports.set(row.id,row)
    test(split+' '+mode+' • verify inputs, shortlists, warnings and hit counts',()=>{
      assert.equal(run.corpusHash,digest(items))
      assert.equal(run.queriesHash,digest(input))
      assert.equal(run.rows.length,questions.length)
      const counts = {n:0,top1:0,top3:0,top5:0}
      for(const [index,q] of questions.entries()){
        const row = run.rows[index]
        for(const key of ['id','lang','expected','text','kind']) assert.deepEqual(row[key],q[key],q.id)
        const ids = row.top5.map(h=>h.id)
        assert.equal(new Set(ids).size,ids.length)
        assert(ids.length<=5 && ids.every(id=>register.has(id)))
        assert(row.top5.every((h,i,a)=>Number.isFinite(h.score) && (!i || a[i-1].score>=h.score)))
        if(mode==='keyword') assert.deepEqual(ids,keywords(q.text,items).slice(0,5).map(h=>h.item.id),q.id)
        assert.equal(row.signal,review(row.top5[0]?.score,run.cutoff),q.id)
        if(q.kind!=='match') continue
        counts.n++
        for (const k of [1,3,5]) if(ids.slice(0,k).includes(q.expected[0])) counts['top'+k]++
      }
      for(const [field,count] of Object.entries(counts)) assert.equal(count,run.metrics.unique['all unique targets'][field],field)
    })
  }
}

test('the standalone replay embeds every saved shortlist and a separate cross-station walkthrough',async()=>{
  const html = await read('extra/replay.html')
  assert.doesNotMatch(html,/\bfetch\(|BHARATGEN_|<script src=/)
  new Script(html.match(/<script>([\s\S]+)<\/script>/)[1])
  const replay = JSON.parse(html.match(/^const saved = (.+);$/m)[1])
  assert.equal(reports.size,136)
  const [demo,first,second,...cases] = replay
  const desk=await data('evaluation/desk-results.json')
  const inputs=await data('evaluation/desk-checks.json')
  assert.equal(desk.queriesHash,digest(inputs))
  assert.equal(desk.corpusHash,digest(items))
  for(const [index,row] of [first,second].entries()){
    assert.equal(row.id,inputs[index].id)
    assert.equal(row.text,inputs[index].text)
    assert.deepEqual(row.expected,[])
    assert.deepEqual(row.top5,desk.rows[index].semantic.top5)
    assert.deepEqual(keywords(row.text,items).slice(0,5).map(h=>h.item.id),desk.rows[index].keyword.top5.map(h=>h.id))
  }
  assert.equal(cases.length,reports.size)
  assert.equal(new Set(cases.map(row=>row.id)).size,reports.size)
  for (const row of cases) for(const [key,val] of Object.entries(row)) assert.deepEqual(val,reports.get(row.id)[key],row.id)
  const captured = await data('extra/live-example.json')
  assert.equal(demo.id,'D01')
  assert.equal(demo.text,captured.report)
  assert.deepEqual(demo.top5,captured.semantic.results.map(({item,score})=>({id:item.id,score})))
  assert.equal(demo.top5[0].id,captured.expected)
  assert.notEqual(captured.reportingDesk,register.get(captured.expected).station)
  assert.deepEqual(keywords(demo.text,items).slice(0,5).map(h=>h.item.id),captured.keyword.results.map(h=>h.item.id))
})
