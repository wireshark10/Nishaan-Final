import {readFile,writeFile} from 'node:fs/promises'
import {getVectors, rankVectors, recordText, embedTermBatch, RETRIEVAL_INSTRUCTION} from '../src/engine.mjs'
import {digest} from '../src/review.mjs'
const read = async file=>JSON.parse(await readFile(new URL(file,import.meta.url)))
const items = await read('../src/items.json')
const glossary = await read('terms.json')
const terms = [...new Set(Object.values(glossary).flat().map(t=>t.normalize('NFC').replace(/[\u200C\u200D]/gu,'')))]
const docs = await getVectors(items.map(recordText),false)
const rows=[]
for (let i=0;i<terms.length;i+=16) {
  const batch=terms.slice(i,i+16)
  const vectors=await embedTermBatch(batch)
  for(const [idx,vector] of vectors.entries()) {
    const scores = new Map(rankVectors(items,docs,vector).map(({item,score})=>[item.id,Math.round(score*100000)]))
    rows.push([batch[idx],items.map(item=>scores.get(item.id))])
  }
  console.log(rows.length,'of',terms.length)
}
const out={model:'param2-embedding',instruction:RETRIEVAL_INSTRUCTION,corpusHash:digest(items),
  termsHash:digest(glossary),scale:100000,ids:items.map(item=>item.id),rows}
await writeFile(new URL('term-scores.json',import.meta.url), JSON.stringify(out)+'\n')
