import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {once} from 'node:events'
import {createServer} from '../src/server.mjs'
import {keywords,cosine,rankVectors,recordText} from '../src/engine.mjs'
import {summarize} from '../evaluation/run.mjs'

const load=async path=>JSON.parse(await readFile(new URL(path,import.meta.url),'utf8'))
const items=await load('../src/items.json')
const queries=await load('../evaluation/queries.json')

test('evaluation split and inventory integrity',()=>{
  const byId=new Map(items.map(i=>[i.id,i]))
  assert.equal(byId.size,48)
  assert.equal(items.length,48)
  assert.equal(new Set(queries.map(q=>q.id)).size,queries.length)
  assert.equal(new Set(queries.map(q=>q.text)).size,queries.length)
  const dev=new Set(queries.filter(q=>q.split==='dev').flatMap(q=>q.expected))
  assert(dev.has('NS-001'))
  const held=queries.filter(q=>q.split==='test')
  assert.equal(held.length,48)
  for(const q of queries){
    assert(q.text.trim().length>0)
    assert(q.expected.every(i=>byId.has(i)))
    if(q.kind==='match') assert.equal(q.expected.length,1)
    else if(q.kind==='absent') assert.equal(q.expected.length,0)
    else {assert.equal(q.kind,'ambiguous');assert(q.expected.length>1)}
  }
  for(const l of ['hi','en','mr']){
    const match=held.filter(q=>q.lang===l&&q.kind==='match')
    assert.equal(match.length,12)
    assert.equal(match.filter(q=>byId.get(q.expected[0]).lang!==l).length,8)
    assert(match.every(q=>!dev.has(q.expected[0])))
  }
})
test('cosine ranks direction, keyword search handles Indic text',()=>{
  assert(Math.abs(cosine([1,1],[2,2])-1)<1e-6)
  assert.equal(cosine([0,2],[1,0]),0)
  assert(cosine([-1,0],[1,0])<0)
  for (const lang of ['hi','en','mr']){
    const i=items.find(i=>i.lang===lang)
    assert.equal(keywords(i.text,items)[0].item.id,i.id)
  }
  assert.equal(keywords('zzzzzzzzzzzzz',items).length,0)
})

test('keyword search uses titles and features with a text-only baseline and mock fallback',()=>{
  const rich={title:'Footbridge',feature:'Tactile paving',text:'Use the ramp'}
  const mock={title:'Footbridge',text:'Emergency phone'}
  assert.equal(recordText(rich),'Footbridge. Tactile paving. Use the ramp')
  assert.equal(recordText(mock),mock.text)
  assert.deepEqual(keywords('footbridge tactile',[rich,mock]).map(({item})=>item),[rich])
  assert.deepEqual(keywords('footbridge tactile',[rich,mock],false),[])
  assert.equal(keywords('phone',[rich,mock])[0].item,mock)
})

test('centered cosine normalizes inputs and uses language and global means without mutation',()=>{
  const notes=Object.freeze(['en','en','mr','mr'].map(lang=>Object.freeze({lang})))
  const vectors=Object.freeze([[4,0],[0,2],[0,3],[0,-2]].map(Object.freeze))
  const query=Object.freeze([10,0])
  const raw=rankVectors(notes,vectors,query,false)
  assert.deepEqual(raw.map(({score})=>score),[1,0,0,0])

  const centered=rankVectors(notes,vectors,query)
  assert.deepEqual(centered.map(({item})=>notes.indexOf(item)),[0,3,2,1])
  const expected=[2/Math.sqrt(5),1/Math.sqrt(10),-1/Math.sqrt(10),-2/Math.sqrt(5)]
  centered.forEach(({score},index)=>assert(Math.abs(score-expected[index])<1e-12))
  assert.deepEqual(rankVectors(notes.slice(0,3),vectors.slice(0,3),query),raw.slice(0,3))
  assert.deepEqual(rankVectors([{},{}],vectors.slice(0,2),query).map(({score})=>score),[1,0])
  const parallel=[[1,0],[2,0],[0,3],[0,-2]]
  assert.deepEqual(rankVectors(notes,parallel,query),rankVectors(notes,parallel,query,false))
})
test('missing targets count as misses and ambiguous rows are kept separate',()=>{
  const s=summarize([1,2,4,null].map(rank=>({kind:'match',lang:'hi',cross:true,rank})).concat([{kind:'absent',top5:[{id:'x'}]},{kind:'ambiguous',expected:['a','b'],top5:[{id:'a'},{id:'b'}]}]))
  assert.deepEqual(s.unique['all unique targets'],{n:4,top1:1,top3:2,mrr:0.4375})
  assert.equal(s.absent.returnedAny,1)
  assert.equal(s.ambiguous.twoOrMoreExpectedInTop3,1)
})
test('HTTP routes and filters keep private files out of the browser',async t=>{
  const server=createServer()
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  t.after(()=>server.close())
  const root='http://127.0.0.1:'+server.address().port
  const post=body=>fetch(root+'/api/search',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
  for(const p of ['/','/app.js','/style.css','/api/info'])assert.equal((await fetch(root+p)).status,200)
  for(const p of ['/.env','/.git/config','/src/engine.mjs','/evaluation/queries.json','/.cache/'])assert((await fetch(root+p)).status>=400)
  const info=await (await fetch(root+'/api/info')).json()
  assert.equal(info.items.length,items.length)
  assert.equal(typeof info.configured,'boolean')
  for(const q of ['', ' '.repeat(10), 'x'.repeat(501)]) assert((await post({query:q,mode:'keyword'})).status>=400)
  const sample=items[0]
  const ret=await (await post({query:sample.text,station:sample.station,category:sample.category,mode:'keyword'})).json()
  assert.equal(ret.mode,'keyword')
  assert.equal(ret.results[0].item.id,sample.id)
  assert(ret.results.every(r=>r.item.station===sample.station&&r.item.category===sample.category))
  if(!info.configured) assert((await post({query:'demo',mode:'semantic'})).status>=400)
})

test('fixture only: reversed provider indices, locked model, cache reuse and invalid response',async t=>{
  const {mkdtemp, mkdir, writeFile, rm}=await import('node:fs/promises')
  const {pathToFileURL}=await import('node:url')
  const sandbox=await mkdtemp(new URL('../.fixture-',import.meta.url))
  t.after(()=>rm(sandbox,{recursive:true,force:true}))
  await mkdir(sandbox+'/src')
  const engine=await readFile(new URL('../src/engine.mjs',import.meta.url),'utf8')
  const fixture=`
    const globalThis={process:{env:{
      BHARATGEN_API_KEY:'test-only',BHARATGEN_EMBEDDINGS_URL:'https://test.invalid/v1/embeddings',
      BHARATGEN_INSTRUCTION:'',BHARATGEN_MODEL:'param2-embedding'
    }}}
    export const calls=[]
    async function fetch(url,opts) {
      if (url !== 'https://test.invalid/v1/embeddings' || opts.redirect!=='error') throw Error('Unexpected URL')
      const request=JSON.parse(opts.body)
      calls.push(request)
      if (request.input[0]==='bad') return Response.json({data:[{embedding:[0,0]}]})
      const vectors={'first':[0,1],'Bridge. Ramp. East':[4,0],'Bridge. Stair. West':[0,2],
        'Door. Lift. North':[0,3],'Door. Lift. South':[0,-2]}
      return Response.json({data:request.input.map((v,index)=>({index,embedding:vectors[v]??[1,0]})).reverse()})
    }
  `
  await writeFile(sandbox+'/src/engine.mjs',engine+fixture)
  const mock=await import(pathToFileURL(sandbox+'/src/engine.mjs').href)
  const notes=[{text:'first'},{text:'second'}]
  const results=await mock.semantic('q',notes)
  assert.equal(results[0].item.text,'second')
  await mock.semantic('q2',notes)
  assert.deepEqual(mock.calls.map(c=>c.input),[['q'],['first','second'],['q2']])
  assert(mock.calls.every(c=>c.model==='param2-embedding' && !Object.hasOwn(c,'instruction')))
  await assert.rejects(mock.semantic('bad',notes))

  const richNotes=[
    {title:'Bridge',feature:'Ramp',text:'East',lang:'en'},
    {title:'Bridge',feature:'Stair',text:'West',lang:'en'},
    {title:'Door',feature:'Lift',text:'North',lang:'mr'},
    {title:'Door',feature:'Lift',text:'South',lang:'mr'},
  ]
  const richTexts=richNotes.map(recordText)
  assert.deepEqual(await mock.getVectors([richTexts[0],richTexts[0]],false),[[4,0],[4,0]])
  const full=await mock.semantic('q',richNotes)
  assert.deepEqual(mock.calls.at(-1).input,richTexts.slice(1))
  assert.deepEqual(await mock.semantic('q',[richNotes[0]],richNotes),full.slice(0,1))
  assert.deepEqual(mock.calls.at(-1).input,['q'])
  const [firstQuery,secondQuery]=await mock.semanticBatch(['q','first'],richNotes)
  assert.deepEqual(firstQuery,full)
  assert.equal(secondQuery[0].item,richNotes[2])
  assert.deepEqual(mock.calls.slice(-2).map(c=>c.input),[['q'],['first']])
})
