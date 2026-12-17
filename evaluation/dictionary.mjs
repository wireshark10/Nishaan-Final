import {readFile, writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import vm from 'node:vm';
import {pathToFileURL} from 'node:url';
import {keywords} from '../src/engine.mjs';
const read = async file => JSON.parse(await readFile(new URL(file, import.meta.url), 'utf8'));
const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const wordTokens = text => String(text ?? '').normalize('NFC').toLowerCase().replace(/[\u200c\u200d]/gu, '').match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
const source = await readFile(new URL('../src/public/coverage.js', import.meta.url), 'utf8');
// Expose the static dictionaries within the local VM only; no application changes.
const instrumented = source.replace('  return function coverageCheck(query, records, inventory) {', '  globalThis.__terms = {objectTerms, colorTerms};\n  return function coverageCheck(query, records, inventory) {');
if (instrumented === source) throw Error('Coverage dictionary layout changed');
const context = vm.createContext({});
vm.runInContext(instrumented, context, {timeout: 1000});
const {objectTerms, colorTerms} = context.__terms;
const index = new Map();
for (const [term, aliases] of [...objectTerms.map(([term, , aliases]) => [term, aliases]), ...colorTerms]) {
  for (const alias of [term, ...aliases.split('|')]) {
    const words = wordTokens(alias);
    if (!words.length) continue;
    const list = index.get(words[0]) ?? [];
    if (!list.some(entry => entry.words.join(' ') === words.join(' '))) list.push({words, term});
    index.set(words[0], list);
  }
}
for (const list of index.values()) list.sort ( (a,b) => b.words.length-a.words.length );
export function normalize(text) {
  const words = wordTokens(text), out = [];
  for (let i=0;i<words.length;) {
    const match = index.get(words[i])?.find(entry => entry.words.every((word,j) => word === words[i+j]));
    if (match) { out.push(match.term); i += match.words.length; }
    else { out.push(words[i]); i++; }
  }
  return out.join(' ');
}
export function search(query, items) {
  const normalized = items.map(item => ({...item, title:normalize(item.title), feature:normalize(item.feature), text:normalize(item.text)}));
  return keywords(normalize(query), normalized);
}
const metrics = rows => {
  const unique = rows.filter(r => r.kind === 'match');
  const cross = unique.filter(r => r.cross);
  const hiMr = unique.filter(r => r.lang === 'hi' && r.targetLang === 'mr' || r.lang === 'mr' && r.targetLang === 'hi');
  const count = group => ({n:group.length, top3:group.filter(r => r.rank !== null && r.rank <= 3).length, noHit:group.filter(r => !r.top5.length).length});
  return {allQueries:{n:rows.length,noHit:rows.filter(r=>!r.top5.length).length}, unique:count(unique),cross:count(cross),hiMr:count(hiMr)};
};
export async function evaluate() {
  const [items,queries,stress,languages] = await Promise.all([read('../src/items.json'),read('queries.json'),read('stress.json'),read('languages.json')]);
  const splits={dev:queries.filter(q=>q.split==='dev'),main:queries.filter(q=>q.split==='test'),short:stress,additional:languages};
  const byId=new Map(items.map(item=>[item.id,item]));
  const results={};
  for(const [name,cases] of Object.entries(splits)) {
    const rows=cases.map(q=>{
      const ranked=search(q.text,items); const target=q.expected[0];
      const rank=q.kind==='match' ? ranked.findIndex(r=>r.item.id===target) : -1;
      const targetLang=q.kind==='match' ? byId.get(target)?.lang : null;
      if(q.kind==='match' && !targetLang) throw Error('Unknown target');
      return {id:q.id,kind:q.kind,lang:q.lang,targetLang,cross:q.kind==='match' ? q.lang!==targetLang : null,rank:rank<0?null:rank+1,top5:ranked.slice(0,5).map(r=>r.item.id)};
    });
    results[name]={queriesHash:hash(cases),metrics:metrics(rows),rows};
  }
  return {definition:'Exact longest token phrase replacement using coverage.js category and color aliases; same normalization on query and each title, feature, text; one unmodified rich BM25 pass. Top3 is unique-target hits / match queries; noHit is zero returned candidates. Cross compares query language to target record language; hiMr includes both directions.', corpusHash:hash(items),coverageSourceHash:createHash('sha256').update(source).digest('hex'),engineHash:createHash('sha256').update(await readFile(new URL('../src/engine.mjs',import.meta.url))).digest('hex'),results};
}
if (globalThis.process?.argv?.[1] && pathToFileURL(globalThis.process.argv[1]).href === import.meta.url) {
  const first=await evaluate(), second=await evaluate();
  if(hash(first)!==hash(second)) throw Error('Non-reproducible results');
  await writeFile(new URL('dictionary.json',import.meta.url),JSON.stringify({...first,reproducibilityHash:hash(first)},null,2)+'\n');
  console.log(JSON.stringify(Object.fromEntries(Object.entries(first.results).map(([k,v])=>[k,v.metrics])),null,2));
}
