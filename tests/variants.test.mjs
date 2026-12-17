import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFile} from 'node:fs/promises'
import {score,splits} from '../evaluation/instruction.mjs'
import {recount} from '../evaluation/subsets.mjs'
import {termSearch,browserRegister} from '../src/offline.mjs'
import {digest,fit} from '../src/review.mjs'
import {RETRIEVAL_INSTRUCTION} from '../src/engine.mjs'
const read=file=>readFile(new URL('../'+file,import.meta.url),'utf8')
const json=async file=>JSON.parse(await read(file+'.json'))
const items=await json('src/items')
const table=await json('evaluation/term-scores')
const ab=await json('evaluation/instruction')

test('the paired trial uses the same queries, labels and register for both runs',async()=>{
  const inputs=(await Promise.all(['queries','stress','languages'].map(f=>json('evaluation/'+f)))).flat()
  const queries=splits.flatMap(s=>inputs.filter(q=>q.split===s))
  assert.equal(queries.length,136)
  assert.equal(digest(items),ab.corpusHash)
  assert.equal(ab.queryHash,digest(queries.map(q=>[q.id,q.text])))
  assert.equal(ab.methods.instructed.instruction,RETRIEVAL_INSTRUCTION)
  assert.equal(ab.methods.plain.instruction,null)
  for(const arm of Object.values(ab.methods)){
    assert.deepEqual(arm.rows.map(r=>r.id),queries.map(q=>q.id))
    for(const {top5} of arm.rows) {
      assert.equal(new Set(top5.map(h=>h.id)).size,5)
      assert.equal(top5.length,5)
      assert(top5.every((h,i)=>items.some(x=>x.id===h.id) && Math.abs(h.score)<=1 && (!i||top5[i-1].score>=h.score)))
    }
    const dev=queries.filter(q=>q.split==='dev').map((q,i)=>{
      const top5=arm.rows[i].top5
      return {...q,top5,rank:top5.findIndex(h=>q.expected.includes(h.id))+1}
    })
    assert.equal(fit(dev),arm.cutoff)
    for (const split of splits) {
      const qs=queries.filter(q=>q.split===split)
      const rows=arm.rows.filter(r=>qs.some(q=>q.id===r.id))
      assert.deepEqual(score(rows,qs,arm.cutoff),arm.metrics[split])
    }
  }
})

test('recompute every subgroup and the offline search from the saved evidence',async()=>{
  const subsets=await recount()
  assert.deepEqual(subsets,await json('evaluation/subsets'))
  const hiMr=subsets.test.groups.hindiMarathi
  assert.deepEqual([hiMr.n,hiMr.top3.submitted,hiMr.top3.bm25,hiMr.top3['semantic-original-centered']],[8,8,0,6])
  const cross=subsets.test.groups.cross
  assert.deepEqual([cross.n,cross.top3.submitted,cross.top3.instructed,cross.top3.bm25],[24,22,23,5])
  const html=await read('extra/replay.html')
  assert.deepEqual(JSON.parse(html.match(/^const paired = (.+);$/m)[1]),ab.methods)
  assert.deepEqual(JSON.parse(html.match(/^const termTable = (.+);$/m)[1]),table)
})

test('offline term lookup uses known phrases once, respects filters and abstains on unknown words',async()=>{
  const vocab=await json('evaluation/terms')
  assert.equal(table.corpusHash,digest(items))
  assert.equal(table.termsHash,digest(vocab))
  assert.deepEqual(table.ids,items.map(i=>i.id))
  assert.equal(table.instruction,RETRIEVAL_INSTRUCTION)
  const terms=[...new Set(Object.values(vocab).flat().map(t=>t.normalize('NFC').replace(/[\u200C\u200D]/gu,'')))]
  assert.deepEqual(table.rows.map(r=>r[0]),terms)
  assert(table.rows.every(([,v])=>v.length===items.length && v.every(n=>Number.isInteger(n)&&Math.abs(n)<=table.scale)))
  assert.deepEqual(termSearch('xyzzy',items,table),{terms:[],ignored:1,results:[]})
  assert.deepEqual(termSearch('Trolley bag, trolley bag!',items,table).terms,['trolley bag'])
  assert.equal(termSearch('நீல மீன் டிபன்',items,table).results[0].item.id,'NS-013')
  const partial=termSearch('blue fish xyzzy',items.slice(0,2),table)
  assert.equal(partial.ignored,1)
  assert.equal(partial.results.length,2)
  for(const hit of partial.results) {
    const i=items.indexOf(hit.item)
    assert(i===0 || i===1)
    const lookup=new Map(table.rows)
    assert.equal(hit.score,(lookup.get('blue')[i]+lookup.get('fish')[i])/(2*table.scale))
  }
})

test('browser intake is isolated from saved cases and handles unavailable storage',()=>{
  const backing=new Map()
  const store={getItem:k=>backing.get(k),setItem:(k,v)=>backing.set(k,v),removeItem:k=>backing.delete(k)}
  const desk=()=>browserRegister(items,x=>x,()=>store,'demo')
  const {id,...data}=items[0]
  assert.equal(desk().add(data).id,'NS-049')
  assert.equal(desk().read().length,49)
  assert.equal(items.length,48)
  desk().clear()
  assert.equal(desk().read().length,48)
  const failed=browserRegister(items,x=>x,()=>{throw Error('Storage unavailable')},'demo')
  assert.equal(failed.read().length,48)
  assert.throws(()=>failed.add(data),/Storage unavailable/)
})
