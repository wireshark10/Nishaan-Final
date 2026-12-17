// The 55 labels are the candidates. Never award credit for identifying an owner or physical item.
import { readFile, writeFile } from 'node:fs/promises'
import { keywords, semantic, warmDocumentCache } from '../../src/engine.mjs'
import { digest } from '../../src/review.mjs'
const read=async name=>JSON.parse(await readFile(new URL(name,import.meta.url),'utf8'))
const groups=await read('groups.json'), questions=await read('queries.json')
const counts=groups.flatMap(g=>g.rows)
if (counts.length!==140 || new Set(counts.map(r=>r[0])).size!==140 || groups.length!==55) throw Error('Unexpected source data')
if(questions.length!==16 || !questions.every(q=>groups.some(g=>g.id===q[3]))) throw Error('Missing target')
const rows=[]
const pack=a=>a.slice(0,5).map(h=>[h.item.id,Number(h.score.toFixed(5))])
console.log('SHA256',digest(groups),digest(questions))
if(!process.argv.includes('--live')){console.log('Validated. Add --live for a fresh Param 2 run.');process.exit(0)}
await warmDocumentCache(groups)
for(const [id,lang,text,target] of questions){
  const data={id,lang,text,target,semantic:pack(await semantic(text,groups)),keyword:pack(keywords(text,groups))}
  rows.push(data)
  console.log(id,target,data.semantic.map(h=>h[0]).join(' '))
}
const report={scope:'Item type only. Constructed reports against 55 normalized labels from 140 historical Rapid Metro records.',
  model:'param2-embedding',groupsHash:digest(groups),queriesHash:digest(questions),completedAt:new Date().toISOString(),rows}
await writeFile(new URL('results.json',import.meta.url),JSON.stringify(report,null,2)+'\n')
for(const m of ['semantic','keyword']) console.log(m,[1,3,5].map(k=>rows.filter(r=>r[m].slice(0,k).some(h=>h[0]===r.target)).length))
