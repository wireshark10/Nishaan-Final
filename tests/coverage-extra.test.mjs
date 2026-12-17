import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
const context=vm.createContext({});
vm.runInContext(await readFile(new URL('../src/public/coverage.js',import.meta.url),'utf8'),context);
const check=context.coverageCheck;
const blue={category:'suitcase',color:'blue'};
const red={category:'suitcase',color:'red'};
test('spelling aliases respect inventory and shortlist',()=>{
  assert.equal(check('red suitcse',[blue],[blue]).kind,'color');
  assert.match(check('red suitcse',[blue],[blue,red]).message,/shortlist/);
  assert.equal(check('red suitcse',[blue,red],[blue,red]),null);
  assert.equal(check('red suitcse',[],[{category:'bag',color:'red'}]).kind,'category');
  assert.equal(check('red suitcase handle',[],[blue]),null);
  assert.equal(check('red suitcasesque',[],[blue]),null);
});
test('Indic category and color aliases match exact phrases',()=>{
  for(const q of ['சிவப்பு சூட்கேஸ்','লাল স্যুটকেস','લાલ સૂટકેસ','ఎరుపు సూట్‌కేస్']){
    assert.equal(check(q,[blue],[blue]).kind,'color',q);
    assert.equal(check(q,[red],[blue,red]),null,q);
  }
  for(const q of ['குடை','ছাতা','છત્રી','గొడుగు']) assert.equal(check(q,[],[blue]).kind,'category',q);
  assert.equal(check('சிவப்பு பை',[],[]),null);
});
