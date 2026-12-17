/** Paired query-only comparison. No participant data and no writes to the frozen reports. */
import { readFile, writeFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { RETRIEVAL_INSTRUCTION, getVectors, rankVectors, recordText } from '../src/engine.mjs'
import { digest, fit, review } from '../src/review.mjs'

const load = async file => JSON.parse(await readFile(new URL(file, import.meta.url), 'utf8'))
export const splits = ['dev','test','stress','languages']
export function score(rows, queries, cutoff) {
  const selected = rows.map((row, idx) => {
    const q = queries[idx]
    if (row.id !== q.id) throw Error('Mismatched query order')
    const rank = row.top5.findIndex(hit => q.expected.includes(hit.id)) + 1
    return { ...row, rank, kind:q.kind, signal:review(row.top5[0]?.score,cutoff) }
  })
  const present = selected.filter(row => row.kind === 'match')
  const absent = selected.filter(row => row.kind === 'absent')
  const warnings = subset => subset.filter(row => row.signal === 'weak').length
  const hits = k => present.filter(row => row.rank && row.rank <= k).length
  return { n:present.length, top1:hits(1), top3:hits(3), top5:hits(5), presentWarnings:warnings(present),
    absent:absent.length, absentWarnings:warnings(absent) }
}

export async function compare() {
  const items = await load('../src/items.json')
  const reports = await Promise.all(splits.map(split=>load('semantic-'+split+'.json')))
  const queries = reports.flatMap(r=>r.rows)
  const corpusHash = digest(items)
  if (reports.some(r=>r.corpusHash !== corpusHash)) throw Error('Unexpected register')
  const docs = await getVectors(items.map(recordText),false)
  const methods = {plain:{instruction:null,rows:[]}, instructed:{instruction:RETRIEVAL_INSTRUCTION,rows:[]}}
  const previous = process.env.BHARATGEN_INSTRUCTION
  try {
    for (const [i, q] of queries.entries()) {
      // Alternate first request to avoid always favouring one method on a busy server.
      const pair = Object.values(methods)
      for (const arm of i%2 ? pair.reverse() : pair) {
        process.env.BHARATGEN_INSTRUCTION = arm.instruction || ''
        const [v] = await getVectors([q.text],true)
        const top5=rankVectors(items,docs,v).slice(0,5).map(({item,score})=>({id:item.id, score:Number(score.toFixed(5))}))
        arm.rows.push({id:q.id,top5})
      }
      if ((i+1)%8===0) console.log(i+1,'paired queries')
    }
  } finally {
    if (previous === undefined) delete process.env.BHARATGEN_INSTRUCTION
    else process.env.BHARATGEN_INSTRUCTION=previous
  }
  for (const arm of Object.values(methods)) {
    arm.cutoff=fit(reports[0].rows.map((q,i)=>{
      const {top5}=arm.rows[i]
      return {kind:q.kind,top5,rank:top5.findIndex(h=>q.expected.includes(h.id))+1}
    }))
    arm.metrics={}
    let start=0
    for(const report of reports) {
      const end=start+report.rows.length
      arm.metrics[report.split]=score(arm.rows.slice(start,end),report.rows,arm.cutoff)
      start=end
    }
    console.table(arm.metrics)
  }
  return {completedAt:new Date().toISOString(), corpusHash, queryHash:digest(queries.map(q=>[q.id,q.text])),
    model:'param2-embedding', queryBatch:1, methods}
}
if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) {
  const result=await compare()
  await writeFile(new URL('instruction.json',import.meta.url),JSON.stringify(result,null,2)+'\n')
}
