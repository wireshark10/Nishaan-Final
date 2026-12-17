import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {keywords} from '../src/engine.mjs';
import {normalize,search,evaluate} from '../evaluation/dictionary.mjs';
test('longest exact aliases normalize query and record equally',()=>{
  assert.equal(normalize('लाल सूटकेस'), 'red suitcase');
  assert.equal(normalize('red suitcse'), 'red suitcase');
  assert.equal(normalize('சிவப்பு சூட்கேஸ்'), 'red suitcase');
  assert.equal(normalize('red suitcasesque'), 'red suitcasesque');
  assert.equal(normalize('trolley bag'), 'suitcase');
  const items=[{id:'a',title:'लाल सूटकेस',feature:'zip',text:'test'}, {id:'b',title:'नीली बोतल',feature:'cap',text:'test'}];
  const norm=items.map(i=>({...i,title:normalize(i.title),feature:normalize(i.feature),text:normalize(i.text)}));
  assert.deepEqual(search('red suitcase',items),keywords(normalize('red suitcase'),norm));
  assert.equal(search('red suitcase',items)[0].item.id,'a');
});
test('saved report is reproducible and includes all case rankings',async()=>{
  const report=await evaluate();
  const saved=JSON.parse(await readFile(new URL('../evaluation/dictionary.json',import.meta.url),'utf8'));
  const {reproducibilityHash,...contents}=saved;
  assert.deepEqual(report,contents);
  assert.equal(reproducibilityHash,createHash('sha256').update(JSON.stringify(report)).digest('hex'));
  assert.deepEqual(await evaluate(),report);
  for(const split of Object.values(report.results)) {
    assert.equal(split.rows.length,split.metrics.allQueries.n);
    assert(split.rows.every(r=>Array.isArray(r.top5)&&r.top5.length<=5));
  }
});
