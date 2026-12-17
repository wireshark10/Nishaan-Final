import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { runInfo } from './engine.mjs'

export const digest=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex')

// Select one operating point per mode using development labels only.
// Count a positive only when a correct record is visible in the first three.
export function fit(rows) {
  const pos=rows.filter(q=>q.kind==='match')
  const neg=rows.filter(q=>q.kind==='absent')
  if(!pos.length || !neg.length) throw Error('Need both present and absent development cases')
  const candidates=[...new Set(rows.filter(q=>q.top5.length).map(q=>q.top5[0].score))]
  if(!candidates.length) throw Error('No development results')
  const options=candidates.map(cutoff=>{
    const shown=q=>q.top5.length>0 && q.top5[0].score>=cutoff
    const found=pos.filter(q=>shown(q) && q.rank && q.rank<=3).length
    const rejected=neg.filter(q=>!shown(q)).length
    return {cutoff, found, rejected, objective:found/pos.length + rejected/neg.length}
  })
  return options.sort((a,b)=>b.objective-a.objective || b.rejected-a.rejected || a.cutoff-b.cutoff)[0].cutoff
}

export function readCutoff(mode,items){
  try {
    const active=runInfo(mode)
    if(mode==='semantic' && active.instruction) {
      const trial=JSON.parse(readFileSync(new URL('../evaluation/instruction.json',import.meta.url),'utf8'))
      const arm=trial.methods.instructed
      return trial.corpusHash===digest(items) && trial.model===active.model &&
        arm.instruction===active.instruction && Number.isFinite(arm.cutoff) ? arm.cutoff : null
    }
    const d=JSON.parse(readFileSync(new URL('../evaluation/'+mode+'-dev.json', import.meta.url),'utf8'))
    if (d.mode===mode && d.split==='dev' && d.corpusHash===digest(items) &&
        digest(d.system)===digest(active) && Number.isFinite(d.cutoff)) return d.cutoff
  } catch { /* The UI can still display an uncalibrated shortlist. */ }
  return null
}

export function review(score,cutoff) {
  if (score==null) return 'empty'
  if (cutoff==null) return 'unrated'
  return Number(score.toFixed(5))<cutoff?'weak':'review'
}
