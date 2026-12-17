import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {once} from 'node:events'
import {audit,check} from '../evaluation/checks.mjs'
import {keywords} from '../src/engine.mjs'
import {digest} from '../src/review.mjs'
import {createServer} from '../src/server.mjs'
const read=path=>readFile(new URL('../'+path,import.meta.url),'utf8')
const json=async path=>JSON.parse(await read(path+'.json'))
const items=await json('src/items')
const groups=await json('evaluation/rapid/groups')
const results=await json('evaluation/rapid/results')
const qs=await json('evaluation/rapid/queries')
test('wording checks distinguish coverage issues from accessory colors',()=>{
  const caution=q=>check(q,items,items)?.kind
  assert.equal(caution('A red rolling suitcase'),'color')
  assert.equal(caution('माझी जांभळी छत्री राहिली'),'color')
  assert.equal(caution('मेरा लाल छाता खो गया'),'color')
  assert.equal(caution('I lost a watch'),'category')
  assert.equal(caution('A lunchbox with a blue stamp on the side'),undefined)
  assert.equal(caution('Grey suitcase with a red sticker'),undefined)
  assert.equal(caution('A black umbrella with a green ribbon'),undefined)
  assert.equal(caution('My wallet or a handbag'),undefined)
  assert.equal(check('I lost a watch',[],[]),null)
})
test('saved warnings and conditional filter analysis agree with all original cases',async()=>{
 const r=await audit()
 assert.deepEqual(r,await json('evaluation/review-checks'))
 assert.equal(r.splits.test.summary.ambiguous.panelContainsAllTargets,4)
 assert.deepEqual(r.splits.test.cases.filter(q=>q.kind==='ambiguous'&&!q.panelContainsAllTargets).map(q=>q.id),['Q53','Q54'])
 assert.equal(r.splits.test.summary.absent.weak,2)
 assert.equal(r.splits.test.summary.absent.either,5)
 assert.equal(r.splits.test.summary.match.either,4)
 assert.equal(r.splits.test.cases.find(q=>q.id==='Q45').coverage,null)
 const mr=r.splits.stress.cases.filter(q=>q.lang==='mr')
 assert.equal(mr.length,12)
 assert.equal(mr.filter(q=>q.top3).length,8)
 assert.equal(mr.filter(q=>q.top3WithCorrectCategory).length,12)
})
test('140 archive entries, each row exactly once, 11 stations, 55 groups',()=>{
 const all=groups.flatMap(g=>g.rows)
 assert.equal(groups.length,55)
 assert.deepEqual(all.map(r=>r[0]).sort((a,b)=>a-b),Array.from({length:140},(_,i)=>i+1))
 assert.equal(new Set(all.map(r=>r[1])).size,11)
 assert.equal(groups.find(g=>g.text==='Lunch box').rows.length,18)
 assert.equal(new Set(groups.map(g=>g.text)).size,groups.length)
})
test('archive checks rank types and preserve every missed target',async()=>{
 assert.equal(results.groupsHash,digest(groups))
 assert.equal(results.queriesHash,digest(qs))
 assert.equal(results.rows.length,16)
 for(const [i,r] of results.rows.entries()){
  assert.deepEqual([r.id,r.lang,r.text,r.target],qs[i])
  assert.deepEqual(r.keyword,keywords(r.text,groups).slice(0,5).map(h=>[h.item.id,Number(h.score.toFixed(5))]))
  assert.equal(r.semantic.length,5)
  assert.equal(new Set(r.semantic.map(h=>h[0])).size,5)
  for(const [id,val] of r.semantic) assert(groups.some(g=>g.id===id)&&Number.isFinite(val))
 }
 assert.deepEqual([1,3,5].map(k=>results.rows.filter(r=>r.semantic.slice(0,k).some(h=>h[0]===r.target)).length),[13,14,15])
 const html=await read('extra/rapid.html')
 assert.doesNotMatch(html,/\bfetch\(|BHARATGEN_|<script src=/)
 assert.deepEqual(JSON.parse(html.match(/window.nishaanArchive=(.+);\n/)[1]),{groups,rows:results.rows})
})
test('archive HTTP has a dedicated corpus, public data only, no desk filters',async t=>{
 const s=createServer();s.listen(0,'127.0.0.1');await once(s,'listening')
 t.after(()=>{s.closeAllConnections();s.close()})
 const url='http://127.0.0.1:'+s.address().port
 for(const name of ['rapid.html','rapid.js','coverage.js'])assert.equal((await fetch(url+'/'+name)).status,200)
 const info=await (await fetch(url+'/api/rapid-info')).json()
 assert.deepEqual(Object.keys(info).sort(),['configured','groups','rows'])
 assert.deepEqual(info.groups,groups)
 const search=body=>fetch(url+'/api/rapid',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({mode:'keyword',query:'lunch box',...body})})
 const r=await (await search({})).json()
 assert.equal(r.total,55);assert.equal(r.results[0].item.text,'Lunch box')
 assert.equal(r.signal,'unrated')
 assert.equal((await search({station:'Dadar'})).status,400)
})
