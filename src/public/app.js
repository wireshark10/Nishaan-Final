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
const refineDetails = document.querySelector('#refine-details');
const refineForm = document.querySelector('#refine-form');
const refineInput = document.querySelector('#refine-text');
const restoreSearchButton = document.querySelector('#restore-search');
const addItemButton = document.querySelector('#add-item-button');
const intakeDialog = document.querySelector('#intake-dialog');
const intakeForm = document.querySelector('#intake-form');
const intakeFields = document.querySelector('#intake-fields');
const intakeStatus = document.querySelector('#intake-status');
const intakeReceipt = document.querySelector('#intake-receipt');
const intakeClear = document.querySelector('#intake-clear');
const clearItemsButton = document.querySelector('#clear-added-items');
const closeIntakeButton = document.querySelector('#close-intake');
const viewAddedButton = document.querySelector('#view-added-item');
const addAnotherButton = document.querySelector('#add-another-item');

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
const detailPrompts = {
  en: 'What else do you remember about the item?',
  hi: 'आपको उस चीज़ के बारे में और क्या याद है?',
  mr: 'त्या वस्तूबद्दल तुम्हाला अजून काय आठवतं?',
};
const baseRecordCount = 48;
const dateFormatter = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
let configured = false;
let items = [];
let request = null;
let lastSearch = null;
let comparedLists = new Map();
let questionLanguage = 'en';
let currentQuestion = null;
let refinement = null;
let replay = false;
let addedCount = 0;
let addedItemId = '';
let intakePending = false;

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
  restoreSearchButton.hidden = true;
  refineDetails.hidden = true;
  refineDetails.open = false;
  refineForm.reset();
  refineInput.setCustomValidity('');
  dismissButton.hidden = true;
  comparison.hidden = true;
  comparison.open = false;
  comparisonLists.replaceChildren();
  currentQuestion = null;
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
  updateSearchButtonLabel();
}

function updateSearchButtonLabel() {
  searchButton.querySelector('span').textContent = exactId(queryInput.value) ? 'Look up record' : 'Search register';
}

function showRegister(all, moveFocus = false) {
  stopSearch();
  clearTools();
  lastSearch = null;
  refinement = null;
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
  if (!currentQuestion) return;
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

  const scoreLabel = mode === 'keyword' ? 'BM25 score' : replay && !queryInput.readOnly ? 'Mean term similarity' : 'Cosine similarity';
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


function showRefinePrompt() {
  const label = document.querySelector('#refine-label');
  label.lang = questionLanguage;
  label.textContent = detailPrompts[questionLanguage];
}

for (const button of languageButtons) {
  button.addEventListener('click', () => {
    questionLanguage = button.dataset.scriptLanguage;
    const picker=document.querySelector('#narrow:not([hidden]) select');
    if(picker) {picker.value=questionLanguage;picker.dispatchEvent(new Event('change'));}
    else showPassengerQuestion();
    showRefinePrompt();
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
      chip.textContent=category ? (lang==='en' || !local ? category : local+' · '+category) : lang==='mr'?'सर्व':lang==='hi'?'सभी':'All';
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
    showRefinePrompt();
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
  refineDetails.hidden = queryInput.readOnly;
  showRefinePrompt();
  compareShortlists(mode);
}

function exactId(value) {
  return /^NS-\d{3,9}$/i.test(value.trim());
}

function showExactRecord(values, records) {
  const record = records[0];
  const id = values.query.toUpperCase();
  resultsTitle.textContent = 'Record lookup';
  if (!record) {
    const filtersApplied = values.station || values.category;
    report(filtersApplied ? `No record ${id} under these filters.` : `No record ${id} in this register.`, true);
    showNoMatch(filtersApplied ? 'Clear the station and category filters and try again.' : 'Check the record ID or browse the register.');
    return;
  }
  report(`Record ${record.id} · Found by ID · Verify ownership in person.`);
  const [card] = renderRecords([record]);
  card.open = true;
}

function unratedMessage(mode, values) {
  if (values.station || values.category) {
    return `${modeLabels[mode]} · Score warnings are unavailable with station or category filters. Review the leads and verify in person.`;
  }
  if (items.length > baseRecordCount) {
    return `${modeLabels[mode]} · Score warnings were calibrated on the original ${baseRecordCount} records. Review leads from the expanded register and verify in person.`;
  }
  return `${modeLabels[mode]} · Score warnings are unavailable for this search. The item may be absent.`;
}

async function search(values, mode, focusResults = true) {
  request?.abort();
  const activeRequest = new AbortController();
  if (queryInput.lang==='mr' || queryInput.lang==='hi') questionLanguage=queryInput.lang;
  request = activeRequest;
  if (!hasSameFilters(lastSearch, values)) comparedLists = new Map();
  lastSearch = { ...values, mode };
  clearTools();
  if (refinement) {
    resultActions.hidden = false;
    restoreSearchButton.hidden = false;
  }
  browseButton.disabled = !items.length;
  searchButton.disabled = true;
  const lookingUpId = exactId(values.query);
  searchButton.querySelector('span').textContent = lookingUpId ? 'Looking up record…' : 'Searching…';
  resultsTitle.textContent = lookingUpId ? 'Record lookup' : 'Search shortlist';
  report(lookingUpId ? `Looking up ${values.query.toUpperCase()}…` : `Searching with ${modeLabels[mode]}…`);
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
    if (!response.ok) {
      report(typeof payload.error === 'string' ? payload.error : 'Search could not be completed.', true);
      showNoMatch('Check the query and filters, or browse the register.');
      return;
    }
    if (!Array.isArray(payload.results) || !Object.hasOwn(modeLabels, payload.mode)) throw new Error('Search unavailable');
    if (payload.storageWarning) {
      showStorageWarning(payload.storageWarning);
      applyInventory(items.slice(0, baseRecordCount));
    }
    const records = payload.results.map(result => result.item);
    if (payload.exact) {
      showExactRecord(values, records);
      return;
    }
    const preview = typeof payload.previewNote === 'string' ? payload.previewNote : '';
    const previewStatus = message => preview ? `${preview} ${message}` : message;
    comparedLists.set(payload.mode, records);
    showShortlist(payload.results, records, payload.mode);
    if (payload.signal === 'review' && records.length) {
      if(document.querySelector('#coverage').hidden) report(previewStatus('Check a detail the passenger states before releasing anything.'));
      else {resultsTitle.textContent='Check the description';report(previewStatus('The shortlist may be misleading. Ask for another detail before proceeding.'),true);}
    } else if (payload.signal === 'weak') {
      resultsTitle.textContent = 'No strong match';
      report(previewStatus('Weak evidence. The item may be absent. Ask for another detail before using the leads below.'), true);
    } else if (payload.signal === 'unrated') {
      const message = preview || unratedMessage(payload.mode, values);
      const warning = 'Below the original register’s warning threshold. This list has changed, so ask for another detail and verify independently.';
      report(payload.referenceWeak === true ? `${message} ${warning}` : message, payload.referenceWeak === true);
    } else if (preview) {
      report(preview);
    }
  } catch {
    if (request !== activeRequest) return;
    report(lookingUpId ? 'Record lookup could not be completed.' : `${modeLabels[mode]} could not complete this search.`, true);
    showNoMatch(!lookingUpId && mode === 'semantic' ? 'Try Keyword, refine the description, or browse the register.' : 'Try searching again or browse the register.');
    if (!lookingUpId) compareShortlists(mode);
  } finally {
    if (request === activeRequest) {
      stopSearch();
      if (focusResults && !ticketDialog.open && !intakeDialog.open) {
        resultSummary.focus({ preventScroll: !matchMedia('(max-width: 700px)').matches });
      }
    }
  }
}

function updateFilterOptions(select, property) {
  const chosen = select.value;
  const options = [...new Set(items.map(item => item[property]))].sort((a, b) => a.localeCompare(b));
  select.replaceChildren(select.options[0], ...options.map(value => new Option(value, value)));
  if (options.includes(chosen)) select.value = chosen;
}

function applyInventory(records) {
  items = records;
  updateFilterOptions(stationSelect, 'station');
  updateFilterOptions(reportingDesk, 'station');
  updateFilterOptions(categorySelect, 'category');
  updateFilterOptions(intakeForm.elements.station, 'station');
  updateFilterOptions(intakeForm.elements.category, 'category');
  document.querySelector('#record-count').textContent = `${items.length} fictional ${items.length === 1 ? 'record' : 'records'}`;
}

function showStorageWarning(message) {
  const banner = document.querySelector('#storage-warning');
  banner.hidden = false;
  banner.textContent = message;
  addItemButton.disabled = true;
}

async function getRegister() {
  const response = await fetch('/api/info');
  const info = await response.json();
  if (!response.ok || !Array.isArray(info.items)) throw new Error('Register unavailable');
  return info;
}

async function initialize() {
  try {
    const info = await getRegister();
    applyInventory(info.items);
    replay = info.replay === true;
    addedCount = info.addedCount ?? 0;
    addItemButton.disabled = false;
    if (info.storageWarning) showStorageWarning(info.storageWarning);
    document.querySelector('#intake-storage').textContent = replay
      ? 'Entries are stored in this browser and are searchable in custom keyword mode.'
      : 'Entries are saved on this computer. Live semantic searches send uncached item names, details and descriptions to Param 2.';
    configured = info.configured === true;
    semanticMode.disabled = !configured;
    semanticMode.checked = configured;
    keywordMode.checked = !configured;
    document.querySelector('#mode-status').classList.toggle('is-online', configured);
    document.querySelector('#mode-status-label').textContent = configured ? (info.instructed ? 'Param 2 · Query instruction on' : 'Param 2 configured') : 'Keyword preview • Param 2 offline';
    document.querySelector('#engine-help').textContent = configured
      ? 'Switch engines to compare the same description.'
      : 'Keyword search is available. For live Param 2, configure event access as described in the README, then run npm start.';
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

function reportIntake(message, error = false) {
  intakeStatus.textContent = message;
  intakeStatus.classList.toggle('is-error', error);
}

function setIntakePending(pending) {
  intakePending = pending;
  intakeFields.disabled = pending;
  closeIntakeButton.disabled = pending;
  clearItemsButton.disabled = pending;
  viewAddedButton.disabled = pending;
  addAnotherButton.disabled = pending;
  intakeClear.hidden = !replay || addedCount === 0;
}

function resetIntake() {
  addedItemId = '';
  intakeForm.reset();
  for (const field of intakeForm.querySelectorAll('input, select, textarea')) field.setCustomValidity('');
  intakeForm.hidden = false;
  intakeReceipt.hidden = true;
  reportIntake('');
  setIntakePending(false);
  const now = new Date();
  const localTime = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
  intakeForm.elements.date.value = localTime.toISOString().slice(0, 10);
  intakeForm.elements.station.value = reportingDesk.value;
}

async function refreshAfterChange(fallbackRecords) {
  if (replay) document.dispatchEvent(new Event('nishaan:custom-search'));
  try {
    const info = await getRegister();
    applyInventory(info.items);
    addedCount = info.addedCount ?? addedCount;
  } catch {
    applyInventory(fallbackRecords);
  }
  showRegister(false);
}

addItemButton.addEventListener('click', () => {
  resetIntake();
  intakeDialog.showModal();
});
closeIntakeButton.addEventListener('click', () => intakeDialog.close());
intakeDialog.addEventListener('cancel', event => {
  if (intakePending) event.preventDefault();
});
intakeForm.addEventListener('input', event => event.target.setCustomValidity(''));
intakeForm.addEventListener('submit', async event => {
  event.preventDefault();
  if (intakePending) return;
  const itemFields = {};
  for (const [key, raw] of new FormData(intakeForm)) {
    const value = raw.trim();
    if (!value) {
      const field = intakeForm.elements[key];
      field.setCustomValidity('Enter a value for this field.');
      field.reportValidity();
      return;
    }
    itemFields[key] = value;
  }

  setIntakePending(true);
  reportIntake('Saving found item…');
  try {
    const response = await fetch('/api/items', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(itemFields),
    });
    const payload = await response.json();
    if (!response.ok || !payload.item?.id) throw new Error(payload.error || 'Could not save the found item.');
    const { item } = payload;
    const fallbackRecords = [...items.filter(record => record.id !== item.id), item];
    addedCount += 1;
    await refreshAfterChange(fallbackRecords);
    addedItemId = item.id;
    intakeForm.hidden = true;
    intakeReceipt.hidden = false;
    reportIntake(`Record ${item.id} saved. Use this ID to look it up directly.`);
    intakeStatus.focus();
  } catch (error) {
    reportIntake(error.message || 'Could not save the found item.', true);
    intakeStatus.focus();
  } finally {
    setIntakePending(false);
  }
});

addAnotherButton.addEventListener('click', () => {
  resetIntake();
  intakeForm.elements.title.focus();
});

viewAddedButton.addEventListener('click', () => {
  intakeDialog.close();
  queryInput.value = addedItemId;
  queryInput.setCustomValidity('');
  queryInput.removeAttribute('lang');
  stationSelect.value = '';
  categorySelect.value = '';
  search(formValues(), keywordMode.checked ? 'keyword' : 'semantic');
});

clearItemsButton.addEventListener('click', async () => {
  if (!replay || !addedCount || intakePending) return;
  if (!window.confirm('Remove all found items added in this browser? The original 48 records will stay.')) return;
  setIntakePending(true);
  reportIntake('Clearing added records…');
  try {
    const response = await fetch('/api/items', { method: 'DELETE' });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error || 'Could not clear added records.');
    addedCount = 0;
    await refreshAfterChange(payload.items ?? items.slice(0, baseRecordCount));
    resetIntake();
    reportIntake('Added records cleared. The original register is available.');
    intakeStatus.focus();
  } catch (error) {
    reportIntake(error.message || 'Could not clear added records.', true);
    intakeStatus.focus();
  } finally {
    setIntakePending(false);
  }
});

function clearStaleSearch() {
  if (lastSearch && !hasSameFilters(lastSearch, formValues())) showRegister(false);
  updateSearchButtonLabel();
}

queryInput.addEventListener('input', () => {
  queryInput.setCustomValidity('');
  queryInput.removeAttribute('lang');
  clearStaleSearch();
});
stationSelect.addEventListener('change', clearStaleSearch);
reportingDesk.addEventListener('change', () => {
  for (const badge of resultList.querySelectorAll('.desk-badge')) updateDeskBadge(badge);
});
categorySelect.addEventListener('change', clearStaleSearch);
searchForm.addEventListener('submit', event => {
  event.preventDefault();
  const values = formValues();
  if (!values.query) {
    queryInput.setCustomValidity('Enter a description or a record ID.');
    queryInput.reportValidity();
    return;
  }
  if (/^NS-\d+$/i.test(values.query) && !exactId(values.query)) {
    queryInput.setCustomValidity('Enter a record ID such as NS-003.');
    queryInput.reportValidity();
    return;
  }
  search(values, semanticMode.checked ? 'semantic' : 'keyword');
});

refineInput.addEventListener('input', () => refineInput.setCustomValidity(''));
refineForm.addEventListener('submit', event => {
  event.preventDefault();
  if (!lastSearch || queryInput.readOnly || exactId(lastSearch.query)) return;
  const detail = refineInput.value.trim();
  if (!detail) {
    refineInput.setCustomValidity('Enter one detail you remember.');
    refineInput.reportValidity();
    return;
  }
  const combined = `${lastSearch.query}\n${detail}`;
  if (combined.length > queryInput.maxLength) {
    refineInput.setCustomValidity('Keep the full description within 500 characters.');
    refineInput.reportValidity();
    return;
  }
  const { mode, ...values } = lastSearch;
  refinement ??= { values, mode, lang: queryInput.lang };
  queryInput.setCustomValidity('');
  queryInput.value = combined;
  search({ ...values, query: combined }, mode);
});

restoreSearchButton.addEventListener('click', () => {
  if (!refinement) return;
  const { values, mode, lang } = refinement;
  refinement = null;
  queryInput.value = values.query;
  queryInput.lang = lang;
  queryInput.setCustomValidity('');
  semanticMode.checked = mode === 'semantic';
  keywordMode.checked = mode === 'keyword';
  search(values, mode);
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
    clearStaleSearch();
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
  refinement = null;
  comparedLists.clear();
  resultsTitle.textContent = 'Property register';
  report('Shortlist cleared.');
  showNoMatch('Ask the passenger for another identifying detail or browse the register.');
  resultSummary.focus({ preventScroll: true });
});
document.querySelector('#print-button').addEventListener('click', () => window.print());

initialize();
