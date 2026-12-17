import {readFile,writeFile} from 'node:fs/promises'
const readP=f=>readFile(new URL('../'+f,import.meta.url),'utf8')
const writeP=(f,s)=>writeFile(new URL('../'+f,import.meta.url),s)
const json=async f=>JSON.parse(await readP(f))
const inv=await json('src/items.json'), dv=await json('evaluation/semantic-dev.json'),
  finalRun=await json('evaluation/semantic-test.json'), stress=await json('evaluation/semantic-stress.json'),
  devK=await json('evaluation/keyword-dev.json')
const keyTest=await json('evaluation/keyword-test.json')
const top3=r=>{const m=r.metrics.unique['all unique targets'];return m.top3+'/'+m.n}
const pilot = await json('evaluation/recall/aggregate.json')
const shortKeyword = await json('evaluation/keyword-stress.json')
function groupHits(run, cross) {
  const rows = run.rows.filter(r => r.kind === 'match' && Boolean(r.cross) === cross)
  const found = rows.filter(r => r.top5.slice(0,3).some(hit => r.expected.includes(hit.id)))
  return found.length + '/' + rows.length
}
const safePage=await readP('src/public/index.html'),liveUI=await readP('src/public/app.js')

const optionalLanguages = await json('evaluation/semantic-languages.json').catch(error => {
  if (error.code === 'ENOENT') return null
  throw error
})
const cases = [dv, finalRun, stress, optionalLanguages].filter(Boolean)
const demo = await json('extra/live-example.json')
const desk = await json('evaluation/desk-results.json')
const deskRows = desk.rows.map(q=>({id:q.id,text:q.text,lang:q.lang,kind:'desk',expected:[],
  top5:q.semantic.top5,signal:q.semantic.signal}))
const rows = [{
  id:'D01', text:demo.report, lang:'hi', kind:'demo', expected:[demo.expected],
  signal:demo.semantic.signal, top5:demo.semantic.results.map(({item,score})=>({id:item.id,score}))
}, ...deskRows, ...cases.flatMap(group => group.rows)]
if (new Set(rows.map(row => row.id)).size !== rows.length) throw Error('Duplicate replay ID')
const out = rows.map(({id, text, kind, lang, expected, signal, top5}) =>
  ({id, text, kind, lang, expected, signal, top5}))
const engine=await readP('src/engine.mjs'),rev=await readP('src/review.mjs'),css=await readP('src/public/style.css');
const coverage = await readP('src/public/coverage.js')
const registerSource=await readP('src/register.mjs')
const offlineSource=await readP('src/offline.mjs')
const terms=await json('evaluation/term-scores.json')
const glossary=await json('evaluation/terms.json')
const ab=await json('evaluation/instruction.json')
const offline = `
${registerSource.slice(registerSource.indexOf('const fields ='),registerSource.indexOf('async function prepareDirectory')).replace('export class','class')}
${offlineSource.replaceAll('export function','function')}
const termTable = ${JSON.stringify(terms).replaceAll('<','\\u003c')};
const paired = ${JSON.stringify(ab.methods).replaceAll('<','\\u003c')};
const variant = document.querySelector('#instruction-toggle');
const termPanel = document.querySelector('#offline-terms');
const linkError = document.querySelector('#link-error');

const inventory = ${JSON.stringify(inv).replaceAll('<','\\u003c')};
const saved = ${JSON.stringify(out).replaceAll('<','\\u003c')};
${engine.slice(engine.indexOf('function tokens'),engine.indexOf('function norm(')).replaceAll('export function','function')}
${rev.slice(rev.indexOf('export function review')).replaceAll('export function','function')}

const picker = document.querySelector('#replay-picker');
const custom = document.querySelector('#custom-search');
const reference = document.querySelector('#reference');
const referenceText = document.querySelector('#replay-truth');
const exampleNames = {D01:'Dadar → Bandra',S02:'मराठी · Schoolbag',H01:'Wired headphones',H02:'Square pattern',Q49:'Two lunchboxes',Q43:'Missing suitcase',Q45:'Missed warning',L08:'Bengali near miss',Q42:'Instruction test'};
const languageNamesForReplay = {hi:'Hindi',en:'English',mr:'Marathi',hinglish:'Hinglish',bn:'Bengali',ta:'Tamil',te:'Telugu',gu:'Gujarati'};
for (const row of saved) {
  const label = [row.id, languageNamesForReplay[row.lang] || row.lang, row.text].join(' · ');
  picker.append(new Option(label,row.id));
}

const localDesk = browserRegister(inventory, validate, ()=>localStorage, location.pathname.replace(/(?:index|replay)[.]html$/,''));
const responseFor = (value, ok=true)=>({ok,json:async()=>value});
async function localRequest(path,options) {
  if (path==='/api/info') {
    const list = localDesk.read();
    return responseFor({items:list, configured:true, replay:true, addedCount:list.length-inventory.length});
  }
  if (path==='/api/items') {
    try {
      const update = () => {
        if(options.method==='DELETE') {
          localDesk.clear();
          return responseFor({items:inventory});
        }
        return responseFor({item:localDesk.add(JSON.parse(options.body))});
      };
      return navigator.locks ? await navigator.locks.request('nishaan-demo-write',update) : update();
    } catch (e) {
      return responseFor({error:e instanceof RegisterError?e.message:'Could not update this browser’s demo register. Allow site storage or try a fresh browser profile.'},false);
    }
  }
  const {mode,query,station,category}=JSON.parse(options.body);
  const recorded=queryInput.readOnly;
  const list=recorded ? inventory : localDesk.read();
  const pool=list.filter(item=>(!station || station===item.station) && (!category || category===item.category));
  if (exactId(query)) {
    const results=pool.filter(item=>item.id===query.toUpperCase()).map(item=>({item}));
    return responseFor({results,mode,exact:true});
  }
  if (mode==='semantic' && !recorded) {
    const {terms,ignored,results}=termSearch(query,pool,termTable);
    const note = terms.length ? 'Offline term match · Used “'+terms.join('”, “')+'”. Ignored '+ignored+' other words. Only the 48 original records are indexed. Check each lead.'
      : 'No saved terms recognised. Try a short phrase from the word list or switch to Keyword.';
    return responseFor({results,mode,signal:'unrated',previewNote:note});
  }
  if (mode==='semantic') {
    const savedRow=saved.find(row=>row.id===picker.value);
    if (!savedRow || query!==savedRow.text || station || category) throw Error('Select a saved case');
    const arm=paired[variant.value];
    const alt=arm?.rows.find(r=>r.id===savedRow.id);
    const hits=alt?alt.top5:savedRow.top5;
    const results=hits.map(hit=>({item:inventory.find(item=>item.id===hit.id),score:hit.score}));
    return responseFor({results,mode,signal:alt?review(hits[0].score,arm.cutoff):savedRow.signal});
  }
  const results=keywords(query,pool).slice(0,5);
  const initial = station || category ? null : ${devK.cutoff};
  const changed=list.length!==inventory.length;
  const signal=review(results[0]?.score,changed ? null : initial);
  return responseFor({results,mode,signal,referenceWeak:changed && review(results[0]?.score,initial)==='weak'});
}

function switchDeskMode(row,preferKeyword=false) {
  const recorded=Boolean(row);
  linkError.hidden=true;
  const supportsInstruction=recorded && paired.instructed.rows.some(r=>r.id===row.id);
  variant.closest('label').hidden=!supportsInstruction;
  if(!supportsInstruction) variant.value='original';
  modeLabels.semantic=recorded ? (variant.value==='instructed'?'Instructed Param 2':'Param 2') : 'Offline terms';
  semanticMode.nextElementSibling.textContent=modeLabels.semantic;
  termPanel.hidden=recorded;
  applyInventory(recorded?inventory:localDesk.read());
  showRegister(false);
  questionLanguage=row?.lang==='mr'?'mr':row?.lang==='hi'?'hi':'en';
  document.querySelector('#query-hint').textContent=recorded?'Choose another report or select “Type your own search” to edit.':'Enter a description or a record ID such as NS-016.';
  configured=true;
  reportingDesk.value=row?.id==='D01' ? 'Dadar' : '';
  stationSelect.value='';
  categorySelect.value='';
  stationSelect.disabled=recorded;
  categorySelect.disabled=recorded;
  semanticMode.disabled=false;
  semanticMode.checked=!preferKeyword;
  keywordMode.checked=!semanticMode.checked;
  queryInput.readOnly=recorded;
  queryInput.setCustomValidity('');
  queryInput.value=row?.text || '';
  queryInput.removeAttribute('lang');
  updateSearchButtonLabel();
  picker.value=row?.id || '';
  for (const btn of document.querySelectorAll('#quick-cases button')) btn.setAttribute('aria-pressed',String(btn.dataset.id===row?.id));
  reference.open=false;
  reference.hidden=!recorded;
  custom.hidden=!recorded;
  document.querySelector('#mode-status-label').textContent=recorded?'Recorded Param 2 · Offline':'Custom search · Offline';
  document.querySelector('#engine-help').textContent=recorded?'Compare recorded Param 2 results with keyword search on the same report.':'Offline search averages saved Param 2 scores for known words across the original 48 items. Keyword includes your additions. Run the local server for live sentence embeddings.';
  document.querySelector('#pick-label').textContent=recorded?'Recorded report':'Return to a recorded report';
  if (!row) {queryInput.focus({preventScroll:true}); return;}
  queryInput.lang=row.lang==='hinglish'?'hi-Latn':row.lang;
  const split=row.id==='D01'?'Walkthrough only':row.id.startsWith('S')?'Short':row.id.startsWith('L')?'Additional language':row.id.startsWith('C') || /^Q0[1-6]$/.test(row.id)?'Development':'Main';
  reference.querySelector('summary').textContent=row.kind==='desk'?'Reveal human check':'Reveal expected record';
  const deskNotes=${JSON.stringify(Object.fromEntries(desk.rows.map(q=>[q.id,q.unverified]))).replaceAll('<','\\u003c')};
  referenceText.textContent=row.kind==='desk'?'Human-written · No target ID. '+deskNotes[row.id]:split+' · '+(row.expected.length?'Expected '+row.expected.join(' or '):'Absent from this register');
  search(formValues(),semanticMode.checked?'semantic':'keyword',false);
}
variant.addEventListener('change',()=>switchDeskMode(saved.find(q=>q.id===picker.value)));
document.addEventListener('nishaan:custom-search',()=>switchDeskMode(null,true));
picker.addEventListener('change',()=>switchDeskMode(saved.find(q=>q.id===picker.value)));
custom.addEventListener('click',()=>switchDeskMode(null));
for (const key of Object.keys(exampleNames)) {
  const one=make('button','outline',exampleNames[key]);
  one.type='button';one.dataset.id=key;
  one.addEventListener('click',()=>switchDeskMode(saved.find(row=>row.id===key)));
  document.querySelector('#quick-cases').append(one);
}
initialize().then(()=>{
  const params=new URLSearchParams(location.search);
  const chosen=params.get('case');
  const initial=chosen===null?saved[0]:saved.find(q=>q.id===chosen);
  const mode=params.get('mode');
  const badMode=mode!==null && !['semantic','keyword','terms'].includes(mode);
  if ((chosen!==null && !initial) || badMode || (mode==='terms' && chosen!==null)) {
    switchDeskMode(null);
    linkError.hidden=false;
    linkError.focus();
    return;
  }
  switchDeskMode(mode==='terms'?null:initial,mode==='keyword');
});
`
const script = liveUI.replaceAll('await fetch(', 'await localRequest(').replace('initialize();',()=>offline)
const controls = `<section class="replay-block" aria-label="Explore the evaluation">
  <p id="link-error" class="detail-alert" role="alert" tabindex="-1" hidden>Unknown case or search mode. Choose a recorded report or type your own search.</p>
  <strong>Cross-language · Synthetic top three<br>Param 2 ${groupHits(finalRun,true)} · BM25 ${groupHits(keyTest,true)}</strong>
  <details id="results-breakdown">
    <summary>Compare all results and the volunteer trial</summary>
    <p>Correct item in the first three, before staff checks. Different languages means the report and the original note used different languages.</p>
    <table>
      <thead><tr><th scope="col">Synthetic cases</th><th scope="col">Param 2</th><th scope="col">BM25</th></tr></thead>
      <tbody>
        <tr><th scope="row">Main · all</th><td>${top3(finalRun)}</td><td>${top3(keyTest)}</td></tr>
        <tr><th scope="row">Different languages</th><td>${groupHits(finalRun,true)}</td><td>${groupHits(keyTest,true)}</td></tr>
        <tr><th scope="row">Same language</th><td>${groupHits(finalRun,false)}</td><td>${groupHits(keyTest,false)}</td></tr>
        <tr><th scope="row">Short · all</th><td>${top3(stress)}</td><td>${top3(shortKeyword)}</td></tr>
        <tr><th scope="row">Different languages</th><td>${groupHits(stress,true)}</td><td>${groupHits(shortKeyword,true)}</td></tr>
        <tr><th scope="row">Same language</th><td>${groupHits(stress,false)}</td><td>${groupHits(shortKeyword,false)}</td></tr>
      </tbody>
    </table>
    <p>Adding multilingual aliases to BM25 raised its cross-language result from 5/24 to 12/24. In the eight Hindi ↔ Marathi cases, Param 2 found 8, dictionary BM25 found 4 and plain BM25 found 0.</p>
    <p>With the optional instruction, full-sentence Param 2 found 35/36 main targets in the first three, up from 34. First-place hits fell from 30 to 28. These small differences may not generalise. Choose the two paired runs on Q42 to see a gain and on Q22 to see a loss at rank one.</p>
    <p>Custom offline search scored 19/36 using a vocabulary chosen with knowledge of these examples. Unknown words are ignored.</p>
    <p><b>One Marathi volunteer</b> · Param 2 ${pilot.methods.semantic.top3}/${pilot.present} · BM25 ${pilot.methods.keyword.top3}/${pilot.present}. Two absent controls were scored separately. All drawings were fictional.</p>
  </details>
  <div id="quick-cases"></div>
  <label id="pick-label" for="replay-picker">Recorded report</label>
  <select id="replay-picker"><option value="" disabled>Choose a saved case</option></select>
  <label class="variant" hidden>Param 2 run
    <select id="instruction-toggle">
      <option value="original">Original evaluation</option>
      <option value="plain">Paired test · No instruction</option>
      <option value="instructed">Paired test · Query instruction</option>
    </select>
  </label>
  <details id="reference"><summary>Reveal expected record</summary><span id="replay-truth"></span></details>
  <button type="button" id="custom-search" class="outline">Type your own search</button>
  <div id="offline-terms" hidden>
    <p><b>Try a new phrase</b> · e.g. நீல மீன் டிபன் or blue fish lunchbox. Only listed terms count. No live API call.</p>
    <details><summary>Browse ${terms.rows.length} saved terms</summary>
    ${Object.entries(glossary).map(([lang,list])=>'<p lang="'+(lang==='hinglish'?'hi-Latn':lang)+'"><b>'+lang+'</b> · '+list.join(' · ').replaceAll('&','&amp;').replaceAll('<','&lt;')+'</p>').join('')}
    </details>
  </div>
</section>`
const styles = `
.replay-block {contain:inline-size; margin:0 0 16px; font-size:13px; line-height:1.45}
.replay-block strong{color:#175749}
.replay-block select{display:block;width:100%;min-width:0;max-width:100%;margin:6px 0 10px;text-overflow:ellipsis}
.replay-block summary{cursor:pointer}
#results-breakdown{margin-top:5px;color:#175149}
#results-breakdown table{width:100%;border-collapse:collapse;font-size:12px}
#results-breakdown th,#results-breakdown td{text-align:right;padding:5px 2px;border-bottom:1px solid #d5e2dd}
#results-breakdown th:first-child{text-align:left}
#results-breakdown p{font-size:13px;line-height:1.45;margin:8px 0}
.replay-block .outline{font-size:12px;padding:8px 10px}
#quick-cases button{border:1px solid var(--border);border-radius:6px;background:white;color:var(--teal);font-weight:600;padding:6px 9px;font-size:12px;cursor:pointer}
#quick-cases button:hover{background:var(--teal-soft)}
#quick-cases button[aria-pressed=true]{background:var(--teal);color:white;border-color:var(--teal)}
#quick-cases{display:flex;gap:6px;flex-wrap:wrap;margin:12px 0}
#custom-search{margin-top:10px;background:#175749;color:white;font-size:14px}
.replay-block .variant:not([hidden]){display:flex;align-items:center;gap:.5rem;font-weight:500;margin:8px 0}
.replay-block .variant select{width:auto;flex:1;margin:0;min-width:0}
#offline-terms p{font-size:13px;line-height:1.5;margin:8px 0}
#offline-terms details[open]{max-height:205px;overflow:auto}
#offline-terms summary{color:#175749}
#query:read-only{background:#f8f3e9}
.search-panel,#search-form{min-width:0}
.sample-row{display:none}
`
const page = safePage
  .replace('<link rel="stylesheet" href="/style.css">',()=>'<style>'+css+styles+'</style>')
  .replace('<script src="/coverage.js" defer></script>','')
  .replace('<script src="/app.js" defer></script>','')
  .replace('href="/"','href="#"')
  .replace('Use fictional details only. Param 2 receives the search text.', 'Offline demo · '+(rows.length-1-deskRows.length)+' evaluation reports + 2 human checks + 1 walkthrough. Your input stays on this device.')
  .replace('<label for="query">',()=>controls+'<label for="query">')
  .replace('</body>',()=>'<script>\n'+coverage+'\n'+script+'\n</script></body>')
if (/\bfetch\(|BHARATGEN_API_KEY|script src=/.test(page) || !page.includes('function switchDeskMode')) {
  throw Error('Replay generation failed its offline checks')
}
await writeP('extra/replay.html',page.replace(/^[ \t]+$/gm,''))
