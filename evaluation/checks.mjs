import { readFile, writeFile } from 'node:fs/promises'
import vm from 'node:vm'
import { pathToFileURL } from 'node:url'
const read=path=>readFile(new URL(path, import.meta.url),'utf8')
const load=async path=>JSON.parse(await read(path))
const inventory=await load('../src/items.json')
const getItem=new Map(inventory.map(i=>[i.id,i]))
export const check=vm.runInNewContext(await read('../src/public/coverage.js')+'; coverageCheck')
// Reconstruct the initial, unfiltered panel from the saved rank order.
function panelIds(records){
  if(records.length<2) return []
  const leading=records[0].category
  let subset=records.slice(0,3).filter(item=>item.category===leading)
  if(subset.length<2) subset=records.filter(item=>item.category===leading).slice(0,2)
  return subset.length>=2 ? subset.map(item=>item.id) : []
}
export async function audit(){
  const report={scope:'Post-hoc review of saved Param 2 shortlists. No ranking changes. Category filtering assumes independent, correct item-type confirmation.',splits:{}}
  for(const split of ['dev','test','stress','languages']){
    const {rows}=await load('semantic-'+split+'.json')
    const cases=rows.map(q=>{
      const records=q.top5.map(h=>getItem.get(h.id))
      const caution=check(q.text,records,inventory)
      const result={id:q.id,lang:q.lang,kind:q.kind,weak:q.signal==='weak',coverage:caution?.kind||null}
      const panel=panelIds(records)
      result.panel=panel
      if(q.kind!=='absent') result.panelContainsAllTargets=q.expected.every(id=>panel.includes(id))
      if(q.kind==='match'){
        const target=getItem.get(q.expected[0])
        const found=list=>list.slice(0,3).some(i=>i.id===target.id)
        result.top3=found(records)
        result.top3WithCorrectCategory=found(records.filter(i=>i.category===target.category))
      }
      return result
    })
    const counts=group=>({total:group.length,weak:group.filter(q=>q.weak).length,coverage:group.filter(q=>q.coverage).length,
      either:group.filter(q=>q.weak||q.coverage).length})
    const summary={}
    for(const kind of new Set(cases.map(q=>q.kind))) summary[kind]=counts(cases.filter(q=>q.kind===kind))
    for(const kind of ['match','ambiguous']){
      const group=cases.filter(q=>q.kind===kind)
      if(group.length){
        summary[kind].panelShown=group.filter(q=>q.panel.length>0).length
        summary[kind].panelContainsAllTargets=group.filter(q=>q.panelContainsAllTargets).length
      }
    }
    report.splits[split]={summary,cases}
  }
  return report
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const data=await audit()
  for(const [split,result] of Object.entries(data.splits)){
    const mr=result.cases.filter(r=>r.lang==='mr'&&r.kind==='match')
    console.log(split,result.summary,'Marathi n, original, confirmed',mr.length,mr.filter(q=>q.top3).length,mr.filter(q=>q.top3WithCorrectCategory).length)
  }
  await writeFile(new URL('review-checks.json',import.meta.url),JSON.stringify(data,null,2)+'\n')
}
