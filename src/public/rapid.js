'use strict';
const find = id => document.getElementById(id);
const sample=find('sample'), phrase=find('phrase'), swap=find('swap'), go=find('go'), browse=find('browse');
const labels={mr:'Marathi',hi:'Hindi',ta:'Tamil',bn:'Bengali',gu:'Gujarati',te:'Telugu'};
// Marathi navigation labels for the human-operated directory only. Never used for retrieval.
const mrNames=[
 'कपड्यांची पिशवी','डबा असलेली पिशवी','बँकेची कार्डे','केबल','टोपी','कापड','संगणकाचा माऊस','बांधकामाची साधने','रोजनिशी','इअर पॉड्स',
 'इअरबड','इअरबड चार्जिंग केस','इअरफोन','कानातले','विजेचा प्लग','गॉगल','सोनेरी रंगाची अंगठी','हेअर बँड','केसांची क्लिप','हॅट',
 'हेल्मेट','जॅकेट','ज्यूटची पिशवी','किंडल','लॅपटॉप चार्जर','एलईडी दिवा','जेवणाचा डबा','सभासद कार्ड','पुरुषांचे पाकीट','विविध वस्तू',
 'मोबाइल चार्जर','मोबाइल फोन','मफलर','नेकबँड','हार','पेन','लॉकेट','अत्तराची बाटली','प्लास्टिकचा डबा','वीज केबल',
 'अंगठी','चप्पल','स्क्रूड्रायव्हर संच','छोटी पिशवी','चष्मा','खेळाच्या कपड्यांची पिशवी','गॉगलचे कव्हर','उन्हाचा चष्मा','छत्री','पाकीट',
 'पाकिटाचा बॉक्स','घड्याळ','पाण्याची बाटली','वायफाय उपकरण','महिलांचे पाकीट'
];
function directChoice(){
  const choice=find('directory');
  if(!choice.value) return;
  generation++;
  controls();
  const item=groups.find(g=>g.id===choice.value);
  find('title').textContent='Selected by hand';
  render([{item}],'Manual directory · '+mrNames[Number(item.id.slice(3))-1]+' · No search score.');
}
const archiveData=window.nishaanArchive;
let groups=[], rows=[], selected, live=false, mode='semantic', generation=0;
const elem=(tag,content,cls)=>{
  const el=document.createElement(tag);
  if(cls) el.className=cls;
  if(content) el.textContent=content;
  return el;
};
function render(results,caption){
  find('summary').textContent=caption;
  const cards=results.map(({item},index)=>{
    const records=new Map();
    for(const [row,station,year] of item.rows){
      const key=station+'|'+year;
      if(!records.has(key)) records.set(key,[]);
      records.get(key).push(row);
    }
    const count=item.rows.length, stations=new Set(item.rows.map(r=>r[1])).size;
    const card=elem('details','','archive-record');
    const summary=elem('summary');
    summary.append(elem('strong',item.text),elem('small',count+(count===1?' entry':' entries')+' · '+stations+(stations===1?' station':' stations')));
    card.append(summary);
    for(const [key,refs] of [...records].sort(([a],[b])=>a.localeCompare(b))){
      const [station,year]=key.split('|');
      const line=elem('div','','source-line');
      line.append(elem('b',station),elem('span',year),elem('span',refs.map(r=>'#'+r).join(', ')));
      card.append(line);
    }
    card.open=index===0 && results.length<=5;
    return card;
  });
  if(!cards.length) cards.push(elem('p','No matching item type. Try a different description or browse the archive.','detail-alert'));
  find('matches').replaceChildren(...cards);
}
function controls(){
  phrase.readOnly=Boolean(selected);
  find('type-own').hidden=!selected;
  go.disabled=false;
  swap.hidden=!selected&&!live;
  swap.disabled=false;
  swap.textContent=mode==='semantic'?'Try keyword':'Try Param 2';
  go.textContent=mode==='semantic'?(selected?'Replay Param 2':'Search Param 2'):'Search keywords';
  find('status').textContent=mode==='keyword'?'Local keyword search':selected?'Recorded Param 2':'Live Param 2';
  find('help').textContent=selected?'Choose a saved example or try your own description.':live?'Fictional text only. Live Param 2 receives your query.':'New text uses local keywords. Try “lunch box” or “umbrella”. Live Param 2 requires the configured server.';
}
async function search(){
  const query=phrase.value.trim();
  if(!query){controls();phrase.focus();return;}
  find('directory').value='';
  const serial=++generation;
  go.disabled=swap.disabled=true;
  find('matches').replaceChildren();
  find('summary').textContent='Searching…';
  find('title').textContent='Likely item types';
  try{
    let results;
    if(selected){
      results=selected[mode].map(([id,score])=>({item:groups.find(g=>g.id===id),score}));
    }else if(archiveData) {
      results=keywords(query,groups).slice(0,5);
    }else{
      const response=await fetch('/api/rapid',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({query,mode})});
      if(!response.ok) throw Error();
      results=(await response.json()).results;
    }
    if(serial!==generation)return;
    const method=mode==='keyword'?'BM25':selected?'Recorded Param 2':'Live Param 2';
    let note=method+' · '+results.length+' of 55 types shown.';
    if(selected){
      const rank=results.findIndex(r=>r.item.id===selected.target);
      note+=' Intended type “'+groups.find(g=>g.id===selected.target).text+'” '+(rank<0?'outside the first five.':'at rank '+(rank+1)+'.');
    }
    render(results,note);
  }catch{
    if(serial===generation) render([],'Could not complete the search. Try the saved reports.');
  }finally{if(serial===generation)controls();}
}
function selectReport(){
  find('directory').value='';
  selected=rows.find(r=>r.id===sample.value);
  mode=selected||live?'semantic':'keyword';
  phrase.value=selected?.text||'';
  phrase.lang=selected?.lang||'';
  controls();
  if(selected) search();else{
    generation++;find('matches').replaceChildren();find('summary').textContent='Enter a new description to search all types.';phrase.focus();
  }
}
async function setup(){
  const data=archiveData||await (await fetch('/api/rapid-info')).json();
  groups=data.groups;rows=data.rows;live=Boolean(data.configured);
  const directory=find('directory');
  groups.forEach((g,i)=>directory.append(new Option(mrNames[i]+' · '+g.text,g.id)));
  directory.onchange=directChoice;
  directory.disabled=false;
  sample.append(new Option('Custom description',''));
  for(const row of rows) sample.append(new Option(row.id+' · '+labels[row.lang]+' · '+row.text,row.id));
  const hits=method=>rows.filter(r=>r[method].slice(0,3).some(([id])=>id===r.target)).length;
  find('score').textContent='Top three on '+rows.length+' reports · Param 2 '+hits('semantic')+' · BM25 '+hits('keyword')+'.';
  const params=new URLSearchParams(location.search);
  const requested=params.get('case');
  const initial=requested===null ? rows[0] : rows.find(row=>row.id===requested);
  sample.value=initial?.id || '';
  sample.disabled=browse.disabled=false;
  sample.onchange=selectReport;
  find('type-own').onclick=()=>{sample.value='';selectReport();};
  find('archive-form').onsubmit=e=>{e.preventDefault();search();};
  swap.onclick=()=>{mode=mode==='semantic'?'keyword':'semantic';controls();search();};
  browse.onclick=()=>{find('directory').value='';generation++;controls();find('title').textContent='All item types';render(groups.map(item=>({item})),'Alphabetical order · Expand a type to inspect its original row numbers.');};
  selectReport();
  if(!initial) find('summary').textContent='Unknown archive report. Select a saved case or enter a new description.';
}
setup().catch(()=>{find('status').textContent='Archive unavailable';find('summary').textContent='Unable to load the historical records.';});
