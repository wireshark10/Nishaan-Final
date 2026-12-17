import { readFile, writeFile } from 'node:fs/promises'
import { semantic, keywords, runInfo } from '../src/engine.mjs'
import { digest, readCutoff, review } from '../src/review.mjs'

const load = async path => JSON.parse(await readFile(new URL(path,import.meta.url),'utf8'))
const items = await load('../src/items.json')
const questions = await load('desk-checks.json')
const rows = []
for(const q of questions){
  const row={...q}
  for(const [mode,search] of [['keyword',keywords],['semantic',semantic]]){
    const ranked=await search(q.text,items)
    const top5=ranked.slice(0,5).map(({item,score})=>({id:item.id,category:item.category,score:Number(score.toFixed(5))}))
    row[mode]={top5,signal:review(top5[0]?.score,readCutoff(mode,items))}
    console.log(q.id,mode,row[mode].signal,top5.map(h=>h.id+' '+h.category+' '+h.score))
  }
  rows.push(row)
}
const report = {completedAt:new Date().toISOString(),corpusHash:digest(items),queriesHash:digest(questions),
  system:runInfo('semantic'),scope:'Two team-written reports without verified target IDs. No accuracy estimate.',rows}
await writeFile(new URL('desk-results.json',import.meta.url),JSON.stringify(report,null,2)+'\n')
