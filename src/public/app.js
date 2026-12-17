'use strict';

const searchForm = document.querySelector('#search-form');
const queryInput = document.querySelector('#query');
const stationSelect = document.querySelector('#station');
const reportingDesk = document.querySelector('#reporting-desk');
const categorySelect = document.querySelector('#category');
const semanticMode = document.querySelector('#semantic-mode');
const keywordMode = document.querySelector('#keyword-mode');
const searchButton = document.querySelector('#search-button');
const browseButton = document.querySelector('#browse-button');
const resultsTitle = document.querySelector('#results-title');
const resultSummary = document.querySelector('#result-summary');
const resultList = document.querySelector('#result-list');
const resultActions = document.querySelector('#result-actions');
const clarification = document.querySelector('#clarification');
const lookalikes = document.querySelector('#lookalikes');
const passengerQuestion = document.querySelector('#passenger-question');
const languageButtons = [...document.querySelectorAll('[data-script-language]')];
const comparison = document.querySelector('#comparison');
const comparisonLists = document.querySelector('#comparison-lists');
const compareButton = document.querySelector('#compare-button');
const dismissButton = document.querySelector('#dismiss-button');
const ticketDialog = document.querySelector('#verification-dialog');

const languageNames = {
  en: 'English',
  hi: 'Hindi',
  mr: 'Marathi',
};
const bagQuestion = {
  en: 'Where on the bag was anything tied or repaired, if at all? What did that part look like?',
  hi: 'बैग पर अगर कहीं कुछ बँधा था या उसकी मरम्मत हुई थी, तो वह जगह कहाँ थी और कैसी दिखती थी?',
  mr: 'पिशवीवर कुठे काही बांधलेलं होतं किंवा दुरुस्त केलेली जागा होती का? असल्यास तो भाग कुठे होता आणि कसा दिसत होता?',
};
const verificationQuestions = new Map([
  ['Backpack', bagQuestion],
  ['Handbag', bagQuestion],
  ['Suitcase', {
    en: 'What stood out about the suitcase handles, wheels, or surface?',
    hi: 'सूटकेस के हैंडल, पहियों या बाहरी सतह पर क्या खास बात थी?',
    mr: 'सूटकेसच्या हँडलवर, चाकांवर किंवा बाहेरच्या पृष्ठभागावर काही खास दिसत होतं का?',
  }],
  ['Lunchbox', {
    en: 'How many tiers did your lunchbox have, and how did it close?',
    hi: 'आपके टिफ़िन में एक के ऊपर एक कितने डिब्बे थे, और वह कैसे बंद होता था?',
    mr: 'तुमच्या डब्याला किती थर होते आणि तो कसा बंद होत होता?',
  }],
  ['Umbrella', {
    en: 'How did you fasten the strap around your folded umbrella, if it had one?',
    hi: 'अगर आपकी छतरी में पट्टी थी, तो छतरी मोड़ने के बाद आप उसे कैसे बाँधते थे?',
    mr: 'छत्रीला पट्टा होता का? असल्यास, छत्री मिटल्यावर तो कसा लावायचा?',
  }],
  ['Wallet', {
    en: 'What did the inside of your wallet look like, and how did the coin pocket close if it had one?',
    hi: 'आपका बटुआ अंदर से कैसा दिखता था? अगर उसमें सिक्कों की जेब थी, तो वह कैसे बंद होती थी?',
    mr: 'तुमचं पाकीट आतून कसं दिसत होतं? त्यात नाण्यांचा कप्पा असेल, तर तो कसा बंद करायचात?',
  }],
  ['Headphones', {
    en: 'What did the left and right ear cushions look like? Which side, if any, had a cover?',
    hi: 'हेडफ़ोन के बाएँ और दाएँ कुशन कैसे दिखते थे? अगर किसी पर कवर था, तो किस तरफ़?',
    mr: 'हेडफोनचे डावे आणि उजवे कुशन कसे दिसत होते? कव्हर असल्यास ते कोणत्या बाजूला होतं?',
  }],
  ['Bottle', {
    en: 'What did the bottle cap look like, and was there anything attached to it?',
    hi: 'बोतल का ढक्कन कैसा दिखता था, और क्या उस पर कुछ लगा हुआ था?',
    mr: 'बाटलीचं झाकण कसं दिसत होतं आणि त्याला काही जोडलेलं होतं का?',
  }],
]);
const generalVerificationQuestion = {
  en: 'What detail would help you tell your item apart from a similar one?',
  hi: 'ऐसी कौन-सी खास बात है जिससे आप अपनी चीज़ को वैसी ही दूसरी चीज़ से अलग पहचान सकेंगे?',
  mr: 'तुमची वस्तू तशाच दुसऱ्या वस्तूपासून ओळखायला कोणती खूण उपयोगी पडेल?',
};
const searchSamples = {
  semantic: {
    hi: 'मेरे बैग की चेन टूट गई थी, उसकी जगह हरा फीता बाँधा था।',
    en: "I lost a small roller case. One wheel had already fallen off and there's a yellow triangle by the grip.",
    mr: 'हरवलेलं पाकीट चामड्याचं आहे. पुढच्या बाजूला दाबून उमटवलेली पानाची छोटी आकृती आहे.',
  },
  keyword: {
    en: 'Navy backpack with a small brass bell',
    hi: 'सलेटी सूटकेस, पहिया गायब, तिकोना स्टिकर',
    mr: 'निळी पाठीवरची पिशवी, हिरव्या रंगाची फीत',
  },
};
const itemIcons = new Map([
  ['Backpack', 'bag'],
  ['Suitcase', 'case'],
  ['Lunchbox', 'box'],
  ['Umbrella', 'umbrella'],
  ['Wallet', 'wallet'],
  ['Headphones', 'headphones'],
  ['Bottle', 'bottle'],
  ['Handbag', 'bag'],
]);
const modeLabels = { semantic: 'Param 2', keyword: 'Keyword' };
const dateFormatter = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
let configured = false;
let items = [];
let request = null;
let lastSearch = null;
let comparedLists = new Map();
let questionLanguage = 'en';
let currentQuestion = null;

function make(tag, className, content) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (content !== undefined) element.textContent = content;
  return element;
}

function icon(name) {
  const namespace = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(namespace, 'svg');
  const use = document.createElementNS(namespace, 'use');
  svg.setAttribute('class', 'icon');
  svg.setAttribute('aria-hidden', 'true');
  use.setAttribute('href', `#i-${name}`);
  svg.append(use);
  return svg;
}

function foundDate(item) {
  const date = new Date(item.date);
  return Number.isNaN(date.valueOf()) ? item.date : dateFormatter.format(date);
}

function dataField(label, value) {
  const field = make('div');
  field.append(make('dt', '', label), make('dd', '', value));
  return field;
}

function showTicket(item) {
  const desk = reportingDesk.value;
  document.querySelector('#ticket-code').textContent = item.id;
  const route = document.querySelector('#ticket-route');
  route.textContent = desk === item.station ? 'Same-desk verification' : 'Cross-station handoff';
  route.hidden = !desk;
  document.querySelector('#ticket-fields').replaceChildren(
    dataField('Date logged', foundDate(item)),
    dataField('Desk of enquiry', desk || 'Unspecified'),
    dataField('Holding desk', item.station),
  );
  document.querySelector('#ticket-travel').textContent = `Verify with ${item.station} desk before travel.`;
  ticketDialog.showModal();
}

function updateDeskBadge(badge) {
  const desk = reportingDesk.value;
  const isRemote = desk !== badge.dataset.holdingDesk;
  badge.hidden = !desk;
  badge.classList.toggle('is-remote', isRemote);
  badge.textContent = desk ? (isRemote ? 'Remote desk' : 'Same desk') : '';
}

function resultCard(item, index) {
  const card = make('details', `result-card turn-${index % 3 + 1}`);
  const summary = make('summary');
  const mark = make('span', 'item-mark');
  mark.append(icon(itemIcons.get(item.category) ?? 'box'));
  const content = make('span', 'item-content');
  const meta = make('span', 'item-meta');
  const station = make('span', 'item-station');
  station.append(icon('pin'), make('span', '', item.station));
  const separator = make('i');
  separator.setAttribute('aria-hidden', 'true');
  meta.append(station, separator, make('span', 'item-meta-tag', languageNames[item.lang] ?? item.lang));
  const deskBadge = make('span', 'desk-badge');
  deskBadge.dataset.holdingDesk = item.station;
  updateDeskBadge(deskBadge);
  meta.append(deskBadge);
  content.append(make('span', 'item-title', item.title), meta);
  const aside = make('span', 'item-aside');
  aside.append(make('span', 'item-id', item.id), icon('chevron'));
  summary.append(mark, content, aside);

  const detail = make('div', 'item-detail');
  const description = make('p', 'item-text', item.text);
  description.lang = item.lang;
  const fields = make('dl', 'detail-data');
  fields.append(dataField('Category', item.category), dataField('Color', item.color), dataField('Date logged', foundDate(item)));
  const identifier = make('p', 'item-text', item.feature);
  const identifierLabel = make('strong', '', 'Distinguishing detail. ');
  identifier.prepend(identifierLabel);
  const handoffButton = make('button', 'outline', 'Open verification ticket');
  handoffButton.type = 'button';
  handoffButton.prepend(icon('ticket'));
  handoffButton.addEventListener('click', () => showTicket(item));
  detail.append(description, fields, identifier, handoffButton);
  card.append(summary, detail);
  return card;
}

function emptyState(message) {
  const empty = make('div', 'empty-state', message);
  empty.prepend(icon('search'));
  return empty;
}

function renderRecords(records) {
  const cards = records.map(resultCard);
  resultList.replaceChildren(...cards);
  return cards;
}

function report(text, error = false) {
  resultSummary.textContent = text;
  resultSummary.classList.toggle('is-error', error);
}

function clearTools() {
  document.querySelector('#coverage').hidden = true;
  document.querySelector('#narrow').hidden = true;
  document.querySelector('#detail-check').hidden = true;
  clarification.hidden = true;
  lookalikes.hidden = true;
  document.querySelector('.lookalike-reveal')?.remove();
  resultActions.hidden = true;
  compareButton.hidden = true;
  dismissButton.hidden = true;
  comparison.hidden = true;
  comparison.open = false;
}

function refineButton() {
  const button = make('button', 'outline', 'Refine search');
  button.type = 'button';
  button.addEventListener('click', () => queryInput.focus());
  return button;
}

function showNoMatch(message) {
  const state = emptyState(message);
  const controls = make('div', 'empty-actions');
  const browse = make('button', 'outline', 'Browse all records');
  browse.type = 'button';
  browse.disabled = items.length === 0;
  browse.addEventListener('click', () => showRegister(true, true));
  controls.append(refineButton(), browse);
  state.append(controls);
  resultList.replaceChildren(state);
}

function stopSearch() {
  request?.abort();
  request = null;
  resultList.setAttribute('aria-busy', 'false');
  searchButton.disabled = false;
  searchButton.querySelector('span').textContent = 'Search register';
}

function showRegister(all, moveFocus = false) {
  stopSearch();
  clearTools();
  lastSearch = null;
  comparedLists.clear();
  resultsTitle.textContent = 'Property register';
  const exampleIds = ['NS-003', 'NS-011', 'NS-019'];
  const preview = exampleIds.map(id => items.find(item => item.id === id)).filter(Boolean);
  const records = all ? items : [...new Set([...preview, ...items])].slice(0, 3);
  browseButton.disabled = !items.length || all;
  report(records.length
    ? `${all ? records.length : `${records.length} of ${items.length}`} fictional records`
    : 'The register is empty.');
  renderRecords(records);
  if (!records.length) resultList.replaceChildren(emptyState('No property records available.'));
  if (moveFocus) resultSummary.focus({ preventScroll: !matchMedia('(max-width: 700px)').matches });
}

function clarify(records) {
  const [first, second] = records;
  if (!second) return;
  let question;
  if (first.category !== second.category) {
    question = 'What kind of item was it? Ask the passenger to describe its shape or purpose.';
  } else if (first.color !== second.color) {
    question = 'What was the main color of the item?';
  }
  if (question) {
    document.querySelector('#clarification-text').textContent = question;
    clarification.hidden = false;
  }
}

function showPassengerQuestion() {
  passengerQuestion.lang = questionLanguage;
  passengerQuestion.textContent = currentQuestion[questionLanguage];
  for (const button of languageButtons) {
    button.setAttribute('aria-pressed', String(button.dataset.scriptLanguage === questionLanguage));
  }
}

function showLookalikes(matches, mode, cards) {
  const [first] = matches;
  if (!first) return false;
  const category = first.item.category;
  let indices = matches.slice(0, 3).map((match, index) => index)
    .filter(index => matches[index].item.category === category);
  if (indices.length < 2) {
    const challengerIndex = matches.slice(0, 5).findIndex((match, index) =>
      index > 0 && match.item.category === category);
    if (challengerIndex < 0) return false;
    indices = [0, challengerIndex];
  }

  const scoreLabel = mode === 'semantic' ? 'Cosine similarity' : 'BM25 score';
  document.querySelector('#lookalikes-metric').textContent = `${category} · ${scoreLabel}`;
  currentQuestion = verificationQuestions.get(category) ?? generalVerificationQuestion;
  showPassengerQuestion();

  const featureLines = [];
  const entries = indices.map(index => {
    const { item, score } = matches[index];
    const entry = make('div', 'lookalike-record');
    const heading = make('div', 'lookalike-record-heading');
    heading.append(
      make('strong', '', item.id),
      make('span', 'lookalike-score', Number.isFinite(score) ? score.toFixed(4) : 'Score unavailable'),
    );
    const open = make('button', 'text-button', 'View record');
    open.type = 'button';
    open.setAttribute('aria-label', `View record ${item.id}`);
    open.addEventListener('click', () => {
      const card = cards[index];
      card.open = true;
      card.querySelector('summary').focus();
    });
    const feature = make('p', 'lookalike-feature', item.feature);
    feature.hidden = true;
    featureLines.push(feature);
    entry.append(heading, make('span','holding-hint',item.station+' · '+item.title), feature, open);
    return entry;
  });
  const reveal = make('div', 'lookalike-reveal');
  const revealButton = make('button', 'outline', 'Show distinguishing details');
  revealButton.type = 'button';
  revealButton.addEventListener('click', () => {
    for (const line of featureLines) line.hidden = false;
    reveal.hidden = true;
    featureLines[0].tabIndex = -1;
    featureLines[0].focus();
  });
  reveal.append(revealButton, make('span', '', 'Ask the passenger the question first.'));
  const records = document.querySelector('#lookalikes-records');
  records.dataset.count = String(entries.length);
  records.replaceChildren(...entries);
  records.after(reveal);
  lookalikes.hidden = false;
  return true;
}


for (const button of languageButtons) {
  button.addEventListener('click', () => {
    questionLanguage = button.dataset.scriptLanguage;
    const picker=document.querySelector('#narrow:not([hidden]) select');
    if(picker) {picker.value=questionLanguage;picker.dispatchEvent(new Event('change'));}
    else showPassengerQuestion();
  });
}

function compareShortlists(mode) {
  if (!configured) return;
  const alternate = mode === 'semantic' ? 'keyword' : 'semantic';
  compareButton.textContent = `Try ${modeLabels[alternate]}`;
  updateCompareButton();
  compareButton.hidden = false;
  resultActions.hidden = false;
  if (comparedLists.size < 2) return;

  const columns = Object.keys(modeLabels).map(key => {
    const column = make('div');
    const records = comparedLists.get(key);
    column.append(make('strong', '', modeLabels[key]));
    if (!records.length) {
      column.append(make('p', '', 'No records'));
      return column;
    }
    const list = make('ol');
    for (const item of records) list.append(make('li', '', `${item.id} · ${item.title}`));
    column.append(list);
    return column;
  });
  comparisonLists.replaceChildren(...columns);
  comparison.hidden = false;
  comparison.open = true;
}

function formValues() {
  const values = { query: queryInput.value.trim() };
  if (stationSelect.value) values.station = stationSelect.value;
  if (categorySelect.value) values.category = categorySelect.value;
  return values;
}

function hasSameFilters(first, second) {
  return first && second
    && first.query === second.query
    && first.station === second.station
    && first.category === second.category;
}

function updateCompareButton() {
  compareButton.disabled = !hasSameFilters(lastSearch, formValues());
}

// This is a literal reading aid for staff. It never filters or changes a ranking.
function checkDetails(query,records) {
  const panel=document.querySelector('#detail-check');
  const words=text=>(text.normalize('NFC').toLowerCase().match(/[\p{L}\p{M}\p{N}]+(?:[-/][\p{L}\p{M}\p{N}]+)*/gu) || []);
  const terms=[...new Set(words(query))];
  const notes=records.map(item=>new Set(words([item.title,item.feature,item.text].join(' '))));
  const hits=term=>records.filter((_,i)=>notes[i].has(term)).map(record=>record.id);
  const warnings=[];
  for(const term of terms) {
    if(term.length>=5 && /[a-z]/.test(term) && /[0-9]/.test(term) && !hits(term).length)
      warnings.push('No shortlisted record mentions '+term.toUpperCase()+' exactly.');
  }
  for(const [claim,other] of [['wired','wireless'],['wireless','wired']]){
    if(terms.includes(claim) && !terms.includes(other) && notes[0].has(other) && !notes[0].has(claim))
      warnings.push('Your report says “'+claim+'”. The first record ('+records[0].id+') says “'+other+'”.');
  }
  panel.replaceChildren();
  panel.hidden=!terms.length;
  if(warnings.length) panel.append(make('p','detail-alert',warnings.join(' ')+' Check with the holding desk.'));
  const details=make('details');
  details.append(make('summary','','Check a word against the shortlist'));
  const controls=make('div','word-controls');
  const answer=make('p','word-answer','Select a word to check exact wording. Other languages and spellings can differ.');
  answer.setAttribute('aria-live','polite');
  for(const term of terms){
    const chip=make('button','outline',term);
    chip.type='button';
    chip.setAttribute('aria-pressed','false');
    chip.addEventListener('click',()=>{
      for(const button of controls.children) button.setAttribute('aria-pressed',String(button===chip));
      const ids=hits(term);
      answer.textContent=ids.length
        ? '“'+term+'” appears in '+ids.join(', ')+'. Read each note in context and verify in person.'
        : 'No exact “'+term+'” in these records. Check for another language or spelling, then ask staff to inspect the item.';
    });
    controls.append(chip);
  }
  details.append(controls,answer);
  panel.append(details);
}

// Optional, user-directed filtering of the visible results. Scores and full-rank metrics stay intact.
const categoryLabels = {
  Backpack:['दप्तर','पिट्ठू बैग'], Suitcase:['सुटकेस','सूटकेस'], Lunchbox:['डबा','टिफ़िन'],
  Wallet:['पाकीट','बटुआ'], Umbrella:['छत्री','छाता'], Bottle:['बाटली','बोतल'],
  Headphones:['हेडफोन','हेडफ़ोन'],Handbag:['पर्स','हैंडबैग']
};
function narrowResults(matches,mode) {
  const panel=document.querySelector('#narrow');
  const all=matches.map(x=>x.item);
  const choices=[...new Set(all.map(i=>i.category))].sort();
  panel.replaceChildren();
  if(choices.length<2) return;
  panel.hidden=false;
  const line=make('div','choice-line');
  const explanation=make('p','choice-note');
  const question=make('strong','','Confirm item type');
  function renderLabels() {
    const lang=questionLanguage;
    question.textContent=lang==='mr'?'वस्तू कोणती होती?':lang==='hi'?'कौन सी चीज़ खोई थी?':'Confirm item type';
    for(const chip of line.children){
      const category=chip.dataset.type;
      const local=categoryLabels[category]?.[lang==='hi'?1:0];
      chip.textContent=category ? (lang==='en'?category:local+' · '+category) : lang==='mr'?'सर्व':lang==='hi'?'सभी':'All';
    }
  }
  for(const type of ['',...choices]){
    const chip=make('button','category-chip');
    chip.type='button';chip.dataset.type=type;chip.setAttribute('aria-pressed',String(type===''));
    chip.addEventListener('click',()=>{
      for(const btn of line.children) btn.setAttribute('aria-pressed',String(btn===chip));
      const chosen=matches.filter(x=>!type || x.item.category===type);
      clarification.hidden=lookalikes.hidden=true;
      document.querySelector('.lookalike-reveal')?.remove();
      const cards=renderRecords(chosen.map(m=>m.item));
      if(!showLookalikes(chosen,mode,cards)) clarify(chosen.map(m=>m.item));
      if(type && chosen.length===1){
        currentQuestion=verificationQuestions.get(type) ?? generalVerificationQuestion;
        clarification.hidden=false;
        document.querySelector('#clarification-text').textContent=currentQuestion[questionLanguage];
      }
      explanation.textContent=type ? 'Showing '+chosen.length+' of '+all.length+' original leads. Full-list warnings and word checks still apply.' : 'All original leads in ranked order.';
    });
    line.append(chip);
  }
  const locale=make('select','choice-lang');
  locale.setAttribute('aria-label','Shortlist language');
  locale.append(new Option('मराठी','mr'),new Option('हिंदी','hi'),new Option('English','en'));
  locale.value=questionLanguage;
  locale.addEventListener('change',()=>{
    questionLanguage=locale.value;
    renderLabels();
    if(!lookalikes.hidden) showPassengerQuestion();
    if(!clarification.hidden && currentQuestion && line.querySelector('[aria-pressed=true]').dataset.type)
      document.querySelector('#clarification-text').textContent=currentQuestion[questionLanguage];
  });
  const head=make('div','choice-header');
  head.append(question,locale);
  explanation.textContent='Choose a category within these '+all.length+' leads. The original order stays the same.';
  panel.append(head,line,explanation);
  renderLabels();
}

function showShortlist(matches, records, mode) {
  const alertBox = document.querySelector('#coverage');
  const coverage = coverageCheck(lastSearch.query,records,items);
  alertBox.hidden = !coverage;
  alertBox.textContent = coverage?.message || '';
  resultsTitle.textContent = 'Search shortlist';
  report(`${modeLabels[mode]} · ${records.length} possible ${records.length === 1 ? 'record' : 'records'} · The item may be absent. Verify independently.`);
  if (records.length) {
    checkDetails(lastSearch.query,records);
    narrowResults(matches, mode);
    const cards = renderRecords(records);
    if (!showLookalikes(matches, mode, cards)) clarify(records);
  } else {
    showNoMatch('Try another identifying detail or browse the register.');
  }
  dismissButton.hidden = !records.length;
  compareShortlists(mode);
}

async function search(values, mode, focusResults = true) {
  request?.abort();
  const activeRequest = new AbortController();
  if (queryInput.lang==='mr' || queryInput.lang==='hi') questionLanguage=queryInput.lang;
  request = activeRequest;
  if (!hasSameFilters(lastSearch, values)) comparedLists = new Map();
  lastSearch = { ...values, mode };
  clearTools();
  browseButton.disabled = !items.length;
  searchButton.disabled = true;
  searchButton.querySelector('span').textContent = 'Searching…';
  resultsTitle.textContent = 'Search shortlist';
  report(`Searching with ${modeLabels[mode]}…`);
  resultList.setAttribute('aria-busy', 'true');
  resultList.replaceChildren();
  try {
    const response = await fetch('/api/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...values, mode }),
      signal: activeRequest.signal,
    });
    if (request !== activeRequest) return;
    const payload = await response.json();
    if (request !== activeRequest) return;
    if (!response.ok || !Array.isArray(payload.results) || !Object.hasOwn(modeLabels, payload.mode)) throw new Error('Search unavailable');
    const records = payload.results.map(result => result.item);
    comparedLists.set(payload.mode, records);
    showShortlist(payload.results, records, payload.mode);
    if (payload.signal === 'review' && records.length) {
      if(document.querySelector('#coverage').hidden) report('Possible matches only — none confirmed. Check a detail the passenger states before releasing anything.');
      else {resultsTitle.textContent='Check the description';report('The shortlist may be misleading. Ask for another detail before proceeding.',true);}
    } else if (payload.signal === 'weak') {
      resultsTitle.textContent = 'No strong match';
      report('Weak evidence. The item may be absent. Ask for another detail before using the leads below.', true);
    } else if (payload.signal === 'unrated') {
      report(modeLabels[payload.mode] + ' · Unverified leads. The item may be absent.');
    }
  } catch {
    if (request !== activeRequest) return;
    report(mode === 'semantic' ? 'Param 2 could not complete this search.' : 'Keyword search could not be completed.', true);
    showNoMatch(mode === 'semantic' ? 'Try Keyword, refine the description, or browse the register.' : 'Try searching again or browse the register.');
    compareShortlists(mode);
  } finally {
    if (request === activeRequest) {
      stopSearch();
      if (focusResults && !ticketDialog.open) resultSummary.focus({ preventScroll: !matchMedia('(max-width: 700px)').matches });
    }
  }
}

function addFilterOptions(select, property) {
  const options = [...new Set(items.map(item => item[property]))].sort((a, b) => a.localeCompare(b));
  select.append(...options.map(value => new Option(value, value)));
}

async function initialize() {
  try {
    const response = await fetch('/api/info');
    const info = await response.json();
    if (!response.ok || !Array.isArray(info.items)) throw new Error('Register unavailable');
    items = info.items;
    configured = info.configured === true;
    addFilterOptions(stationSelect, 'station');
    addFilterOptions(reportingDesk, 'station');
    addFilterOptions(categorySelect, 'category');
    semanticMode.disabled = !configured;
    semanticMode.checked = configured;
    keywordMode.checked = !configured;
    document.querySelector('#mode-status').classList.toggle('is-online', configured);
    document.querySelector('#mode-status-label').textContent = configured ? 'Param 2 configured' : 'Keyword preview • Param 2 offline';
    document.querySelector('#engine-help').textContent = configured
      ? 'Switch engines to compare the same description.'
      : 'Keyword preview matches terms in the original text.';
    for (const button of document.querySelectorAll('[data-sample]')) button.disabled = false;
    showRegister(false);
  } catch {
    resultList.setAttribute('aria-busy', 'false');
    document.querySelector('#mode-status-label').textContent = 'Register unavailable';
    document.querySelector('#engine-help').textContent = 'Search is unavailable while the register is offline.';
    report('The property register could not load.', true);
    const state = emptyState('Retry loading the register.');
    const retryWrap = make('div', 'empty-actions');
    const retry = make('button', 'outline', 'Retry');
    retry.type = 'button';
    retry.addEventListener('click', initialize, { once: true });
    retryWrap.append(retry);
    state.append(retryWrap);
    resultList.replaceChildren(state);
  }
}

queryInput.addEventListener('input', () => {
  queryInput.setCustomValidity('');
  queryInput.removeAttribute('lang');
  updateCompareButton();
});
stationSelect.addEventListener('change', updateCompareButton);
reportingDesk.addEventListener('change', () => {
  for (const badge of resultList.querySelectorAll('.desk-badge')) updateDeskBadge(badge);
});
categorySelect.addEventListener('change', updateCompareButton);
searchForm.addEventListener('submit', event => {
  event.preventDefault();
  const values = formValues();
  if (!values.query) {
    queryInput.setCustomValidity('Enter a description to search.');
    queryInput.reportValidity();
    return;
  }
  search(values, semanticMode.checked ? 'semantic' : 'keyword');
});

for (const button of document.querySelectorAll('[data-sample]')) {
  button.addEventListener('click', () => {
    const language = button.dataset.sample;
    queryInput.setCustomValidity('');
    questionLanguage=language;
    queryInput.value = searchSamples[semanticMode.checked ? 'semantic' : 'keyword'][language];
    queryInput.lang = language;
    stationSelect.value = '';
    categorySelect.value = '';
    updateCompareButton();
    queryInput.focus();
  });
}

for (const radio of [semanticMode, keywordMode]) {
  radio.addEventListener('change', () => {
    const values = formValues();
    if (hasSameFilters(lastSearch, values)) search(values, radio.value, false);
  });
}

compareButton.addEventListener('click', () => {
  const { mode, ...values } = lastSearch;
  const next = mode === 'semantic' ? keywordMode : semanticMode;
  next.checked = true;
  search(values, next.value);
});

browseButton.addEventListener('click', () => showRegister(true, true));
dismissButton.addEventListener('click', () => {
  stopSearch();
  clearTools();
  lastSearch = null;
  comparedLists.clear();
  report('Shortlist cleared.');
  showNoMatch('Ask the passenger for another identifying detail or browse the register.');
  resultSummary.focus({ preventScroll: true });
});
document.querySelector('#print-button').addEventListener('click', () => window.print());

initialize();
