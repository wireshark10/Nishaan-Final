import {readFile,writeFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {termSearch} from '../src/offline.mjs'
const load=async file=>JSON.parse(await readFile(new URL(file+'.json',import.meta.url),'utf8'))

// Audit the submitted cases, without using the evaluation labels to form any query.
export async function recount() {
  const items=await load('../src/items')
  const byId=new Map(items.map(i=>[i.id,i]))
  const table=await load('term-scores')
  const ab=await load('instruction')
  const original=await load('ablation')
  const out={}
  const rank=(hits,expected)=>hits.findIndex(h=>h.id===expected)+1 || null
  for (const split of ['dev','test','stress','languages']) {
    const baseline=await load('keyword-'+split)
    const semantic=await load('semantic-'+split)
    const rows=semantic.rows.filter(q=>q.kind==='match').map(q=>{
      const target=q.expected[0]
      const lang=byId.get(target).lang
      const offline=termSearch(q.text,items,table)
      const find=rows=>rows.find(row=>row.id===q.id)
      const scores={submitted:rank(q.top5,target),bm25:rank(find(baseline.rows).top5,target)}
      for (const [key,arm] of Object.entries(ab.methods)) scores[key]=rank(find(arm.rows).top5,target)
      if (split!=='languages') {
        for (const key of ['semantic-original-centered','keyword-original','semantic-rich-raw']) {
          const pos=find(original.methods[key][split].ranks).rank
          scores[key]=pos && pos<=5 ? pos : null
        }
      }
      scores.terms=rank(offline.results.map(h=>h.item),target)
      return {id:q.id,query:q.lang,note:lang,terms:offline.terms.length,ranks:scores}
    })
    const groups={}
    const cross=rows.filter(r=>r.query!==r.note)
    for (const [name,set] of Object.entries({all:rows,cross,
      nonEnglish:cross.filter(r=>['hi','mr'].includes(r.query)),
      hindiMarathi:cross.filter(r=>[r.query,r.note].every(l=>['hi','mr'].includes(l)))})) {
      if (!set.length) continue
      const hits={}
      for (const method of Object.keys(set[0].ranks)) hits[method]=set.filter(r=>r.ranks[method] && r.ranks[method]<=3).length
      groups[name]={n:set.length,top3:hits,noTerms:set.filter(r=>!r.terms).length}
    }
    out[split]={groups,rows}
  }
  return out
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) {
  await writeFile(new URL('subsets.json',import.meta.url), JSON.stringify(await recount(),null,2)+'\n')
}
