// Average the stored term-to-record similarities for distinct exact phrases.
export function termSearch(query, pool, table) {
  const scores = new Map(table.rows)
  const words = query.normalize('NFC').toLowerCase().replace(/[\u200C\u200D]/gu,'').match(/[\p{L}\p{M}\p{N}]+/gu) || []
  const used = new Set()
  let ignored = 0
  for (let i=0; i<words.length;) {
    let length = Math.min(3,words.length-i)
    while (length && !scores.has(words.slice(i,i+length).join(' '))) length--
    if (!length) { i++; ignored++; continue }
    used.add(words.slice(i,i+length).join(' '))
    i += length
  }
  const terms = [...used]
  const allowed = new Map(pool.map(item=>[item.id,item]))
  const results = !terms.length ? [] : table.ids.flatMap((id,i)=>{
    if (!allowed.has(id)) return []
    const sum = terms.reduce((acc,t)=>acc+scores.get(t)[i],0)
    return [{item:allowed.get(id),score:sum/(terms.length*table.scale)}]
  }).sort((a,b)=>b.score-a.score).slice(0,5)
  return {terms,ignored,results}
}

// Demo-only register. Passenger enquiries are never saved.
export function browserRegister(seed, validateItem, storage, namespace) {
  const stations = new Set(seed.map(x=>x.station))
  const categories = new Set(seed.map(x=>x.category))
  const key = 'nishaan-demo-items-v1:'+namespace
  const id = i => 'NS-'+String(seed.length+i+1).padStart(3,'0')
  const load = () => {
    const raw = storage().getItem(key)
    if (!raw) return []
    const list=JSON.parse(raw)
    if (!Array.isArray(list) || list.length>100) throw Error('Invalid demo register.')
    return list.map(({id:record,...rest}, i)=>{
      if (record!==id(i)) throw Error('Invalid record ID.')
      return {id:record,...validateItem(rest,stations,categories)}
    })
  }
  return {
    read() {
      try {return seed.concat(load())} catch {return seed}
    },
    add(input) {
      const list = load()
      if (list.length>=100) throw Error('Demo register full. Clear the additions first.')
      const item={id:id(list.length),...validateItem(input,stations,categories)}
      storage().setItem(key,JSON.stringify([...list,item]))
      return item
    },
    clear() {storage().removeItem(key)}
  }
}
