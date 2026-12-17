'use strict';

var coverageCheck = (() => {
  // The first column describes the passenger's term. The second contains
  // compatible structured categories, including names for a future register.
  const objectTerms = [
    ['backpack', 'backpack', 'backpacks|rucksack|rucksacks|school bag|hiking bag|pithu bag|बैकपैक|बॅकपॅक|स्कूल बैग|दप्तर|दप्तरात|पाठीवरची पिशवी|पाठीवरच्या पिशवीची|முதுகுப்பை|ব্যাকপ্যাক|બેકપેક|వీపు సంచి'],
    ['bag', 'backpack handbag', 'bags|बैग|बैगों|बॅग|बॅगेत|बॅगेचा|बॅगेची|बॅगचा|बॅगची|पिशवी|पिशवीची|पिशवीत|thaila|थैला|झोला|பை|ব্যাগ|બેગ|బ్యాగ్'],
    ['suitcase', 'suitcase', 'suitcases|roller case|roller bag|rolling case|rolling bag|spinner case|trolley bag|trolley suitcase|travel case|carry on|carry on bag|briefcase|सूटकेस|सूटकेसचा|सूटकेसची|सुटकेस|सुटकेसची|सुटकेसचा|अटैची|अटॅची|ट्रॉली बैग|ट्रॉली बॅग|attache|suitcse|suitcas|suitase|சூட்கேஸ்|স্যুটকেস|સૂટકેસ|సూట్‌కేస్'],
    ['lunchbox', 'lunchbox', 'lunchboxes|lunch box|lunch boxes|tiffin|tiffin box|tiffin dabba|food carrier|lunch carrier|dabba|dabbā|टिफिन|टिफ़िन|टिफिन बॉक्स|डबा|डब्याचा|डब्याची|डब्याला|डब्यात|डब्बा|खाने का डब्बा|जेवणाचा डबा'],
    ['umbrella', 'umbrella', 'umbrellas|brolly|chhatri|chatri|chhata|chata|छाता|छाते|छतरी|छतरीचा|छतरीची|छत्री|छत्रीचा|छत्रीची|छत्रीत|छत्रीला|छतरीला|குடை|ছাতা|છત્રી|గొడుగు'],
    ['wallet', 'wallet', 'wallets|billfold|cardholder|card holder|batua|batuwa|बटुआ|बटुए|पाकीट|पाकिटाचा|पाकिटाची|पाकिटात|पाकिटाला|பணப்பை|মানিব্যাগ|પાકીટ|పర్సు'],
    ['headphones', 'headphones', 'headphone|headset|headsets|हेडफोन|हेडफ़ोन|हेडफोन्स|हेडफोनचा|हेडफोनची|हेडफोनला|हेडफोनच्या|हेडसेट'],
    ['bottle', 'bottle', 'bottles|water bottle|water bottles|thermos|vacuum flask|water flask|flask|pani ki bottle|पानी की बोतल|पानी की बॉटल|पाण्याची बाटली|बोतल|बोतलें|बॉटल|बॉटलचा|बॉटलची|बाटली|बाटलीत|बाटलीचा|बाटलीची|बाटलीला|பாட்டில்|বোতল|બોટલ|సీసా'],
    ['handbag', 'handbag', 'handbags|hand bag|shoulder bag|tote bag|tote|हैंडबैग|हँडबॅग|हैंड बैग|हँड बॅग|हाताची पिशवी'],
    ['purse', 'wallet handbag', 'purses|pouch purse|पर्स|पर्सचा|पर्सची|पर्सला|पर्समध्ये'],
    ['phone', 'phone', 'phones|smartphone|smartphones|mobile|mobile phone|cell phone|iphone|फोन|फ़ोन|मोबाइल|मोबाईल|मोबाइल फोन|मोबाईल फोन|मोबाईलचा|मोबाइलचा|தொலைபேசி|ফোন|ફોન|ఫోన్'],
    ['tablet', 'tablet', 'tablets|ipad|टैबलेट|टॅबलेट|टैब'],
    ['laptop', 'laptop', 'laptops|notebook computer|लैपटॉप|लॅपटॉप|लॅपटॉपचा'],
    ['laptop bag', 'laptop-bag', 'laptop case|laptop sleeve|लैपटॉप बैग|लॅपटॉप बॅग'],
    ['camera', 'camera', 'cameras|digital camera|कैमरा|कॅमेरा|कैमरे'],
    ['camera case', 'camera-case', 'camera bag|camera pouch|कैमरा बैग|कॅमेरा बॅग'],
    ['charger', 'charger', 'chargers|phone charger|mobile charger|laptop charger|charging cable|power adapter|चार्जर|फोन चार्जर|मोबाइल चार्जर|चार्जिंग केबल'],
    ['power bank', 'power-bank', 'powerbank|portable charger|पावर बैंक|पॉवर बँक|पावरबैंक'],
    ['earbuds', 'earbuds earphones', 'earbud|earphones|earphone|airpods|airpod|wireless buds|ईयरबड|ईयरबड्स|इयरबड्स|ईयरफोन|इयरफोन|एअरपॉड्स'],
    ['watch', 'watch', 'watches|wristwatch|wrist watch|smartwatch|smart watch|ghadi|ghadiyal|घड़ी|घडी|घड्याळ|घड्याळाचा|घड्याळाची|घड्याळाला'],
    ['helmet', 'helmet', 'helmets|bicycle helmet|bike helmet|motorcycle helmet|हेलमेट|हेल्मेट|शिरस्त्राण'],
    ['jacket', 'jacket', 'jackets|coat|coats|blazer|raincoat|rain coat|windbreaker|जैकेट|जॅकेट|जाकीट|कोट|रेनकोट'],
    ['sweater', 'sweater', 'sweaters|jumper|hoodie|sweatshirt|cardigan|स्वेटर|हुडी'],
    ['cap', 'hat cap', 'hat|hats|baseball cap|wool hat|beanie|topi|टोपी|टोपीवर|टोपीचा|टोपीची|टोपीला|टोप'],
    ['scarf', 'scarf', 'scarves|shawl|dupatta|stole|muffler|दुपट्टा|ओढणी|ओढणीचा|स्कार्फ|शाल|मफलर'],
    ['shirt', 'shirt', 'shirts|t shirt|tee shirt|kurta|कुर्ता|शर्ट|कमीज|क़मीज़|टी शर्ट'],
    ['shoes', 'shoes', 'shoe|sneakers|trainers|boots|sandals|जूते|जूता|जुते|बूट|चप्पल|सँडल'],
    ['diary', 'diary', 'diaries|journal|notebook|notepad|डायरी|डायरीत|डायरीमध्ये|नोटबुक|वही|वहीत|वहीची'],
    ['book', 'book', 'books|textbook|kitab|किताब|किताबें|पुस्तक|पुस्तकात|புத்தகம்|বই|પુસ્તક|పుస్తకం'],
    ['pen', 'pen', 'pens|pencil|fountain pen|पेन|कलम|पेंसिल|पेन्सिल'],
    ['belt', 'belt', 'belts|waist belt|kamarband|बेल्ट|कमरबंद|कंबरपट्टा'],
    ['radio', 'radio', 'radios|transistor radio|रेडियो|रेडिओ|रेडिओच्या'],
    ['ring', 'ring', 'rings|wedding ring|engagement ring|anguthi|अंगूठी|अंगुठी|अंगठी|अंगठीचा|अंगठीची'],
    ['necklace', 'necklace', 'necklaces|pendant|माला|गळ्यातली साखळी|नेकलेस|हार|लॉकेट'],
    ['earring', 'earring', 'earrings|stud earring|बालियां|बाली|झुमका|झुमके|कानातले|कर्णफूल'],
    ['bracelet', 'bracelet', 'bracelets|bangle|bangles|कंगन|चूड़ी|चूड़ियाँ|बांगडी|ब्रेसलेट'],
    ['jewellery', 'jewellery jewelry', 'jewelry|jewels|गहने|दागिने|आभूषण'],
    ['keys', 'keys key', 'key|keyring|key ring|keychain|key chain|car keys|house keys|chabi|chaabi|चाबी|चाबियाँ|चावी|चाव्या|किल्ली|किल्ल्या|किल्लीचा|சாவி|চাবি|ચાવી|తాళం చెవి'],
    ['glasses', 'glasses', 'eyeglasses|spectacles|sunglasses|goggles|reading glasses|chashma|चश्मा|चश्मे|चष्मा|चष्म्याचा|गॉगल'],
    ['passport', 'passport', 'passports|पासपोर्ट|पारपत्र'],
    ['identity card', 'identity-card', 'id card|aadhaar card|aadhar card|pan card|driver license|driving licence|driving license|आईडी कार्ड|आधार कार्ड|पहचान पत्र|ओळखपत्र'],
    ['ticket', 'ticket', 'tickets|train ticket|travel pass|rail pass|तिकीट|टिकट|तिकिट'],
    ['doll', 'doll', 'dolls|toy|teddy bear|teddy|गुड़िया|गुडिया|बाहुली|खिलौना|खेळणे|टेडी'],
    ['sports racket', 'racket', 'racket|racquet|badminton racket|tennis racket|बॅडमिंटन रॅकेट|रैकेट|रॅकेट'],
    ['cricket bat', 'bat', 'cricket bat|बल्ला|क्रिकेट बैट|क्रिकेट बॅट'],
    ['walking stick', 'walking-stick', 'walking cane|cane|छड़ी|काठी'],
    ['medicines', 'medicine', 'medicine|pill box|medicine box|medicine pouch|दवा|दवाइयाँ|औषध|औषधं'],
    ['document folder', 'document-folder', 'folder|document pouch|file folder|दस्तावेज़ की फाइल|फोल्डर|फोल्डरचा'],
  ];

  // The optional third column is a broader shade that the structured color
  // can satisfy. Specific query shades still require the specific shade.
  const colorTerms = [
    ['black', 'jet black|kaala|kaali|kaale|kala|kali|kale|काला|काली|काले|काळा|काळी|काळे|काळ्या|கருப்பு|কালো|કાળો|నలుపు'],
    ['white', 'off white|safed|pandhra|pandhri|pandhre|सफेद|सफ़ेद|पांढरा|पांढरी|पांढरे|पांढऱ्या|पांढर्‍या|வெள்ளை|সাদা|સફેદ|తెలుపు'],
    ['grey', 'gray|sleti|slate grey|slate gray|सलेटी|धूसर|राखाडी|करडा|करडी|करडे|करड्या'],
    ['charcoal', 'charcoal grey|charcoal gray|गडद राखाडी', 'grey'],
    ['blue', 'neela|neeli|neele|nila|nili|neel|नीला|नीली|नीले|नील|निळा|निळी|निळे|निळ्या|நீலம்|নীল|વાદળી|నీలం'],
    ['navy', 'navy blue|dark blue|नेवी ब्लू|गहरा नीला|गहरी नीली|गहरे नीले|गडद निळा|गडद निळी|गडद निळे|गडद निळ्या', 'blue'],
    ['light blue', 'sky blue|aasmani|आसमानी|आकाशी|फिकट निळा|फिकट निळी|फिकट निळे|फिकट निळ्या', 'blue'],
    ['green', 'hara|hari|hare|hirva|hirvi|hirve|हरा|हरी|हरे|हिरवा|हिरवी|हिरवे|हिरव्या|பச்சை|সবুজ|લીલો|ఆకుపచ్చ'],
    ['red', 'laal|lal|लाल|तांबडा|तांबडी|तांबडे|तांबड्या|சிவப்பு|লাল|લાલ|ఎరుపు'],
    ['yellow', 'peela|peeli|peele|pila|pili|pivla|pivli|पीला|पीली|पीले|पिवळा|पिवळी|पिवळे|पिवळ्या|மஞ்சள்|হলুদ|પીળો|పసుపు'],
    ['orange', 'narangi|keshari|नारंगी|संतरी|केशरी'],
    ['purple', 'violet|baingani|jambhla|jambhli|बैंगनी|जांभळा|जांभळी|जांभळे|जांभळ्या'],
    ['pink', 'gulabi|गुलाबी'],
    ['brown', 'bhaura|bhura|bhuri|tapkiri|भूरा|भूरी|भूरे|कत्थई|तपकिरी|तपकीरी|பழுப்பு|বাদামি|ભૂરો|గోధుమ'],
    ['tan', 'हल्का भूरा|फिकट तपकिरी', 'brown'],
    ['beige', 'बेज|फिकट बदामी'],
    ['cream', 'ivory|क्रीम'],
    ['silver', 'silvery|chandi|chanderi|सिल्वर|चांदी|चाँदी|चांदीचा|चांदीची|चंदेरी|रुपेरी'],
    ['gold', 'golden|sunahra|sunahri|सोनेरी|सुनहरा|सुनहरी|सुनहरे'],
    ['maroon', 'burgundy|मैरून|मरून|गडद लाल|गहरा लाल', 'red'],
    ['turquoise', 'teal|firozi|फ़िरोज़ी|फिरोजी'],
  ];

  const tokens = text => String(text ?? '').normalize('NFKC').toLowerCase()
    .normalize('NFD').replace(/[\u093c\u200c\u200d]/gu, '').normalize('NFC')
    .match(/[\p{L}\p{M}\p{N}]+|[.!?,;:।॥]/gu) ?? [];

  function indexTerms(rows) {
    const index = new Map();
    for (const [term, aliases, value] of rows) {
      for (const name of [term, ...aliases.split('|')].filter(Boolean)) {
        const words = tokens(name);
        const list = index.get(words[0]) ?? [];
        list.push({ term, words, value });
        index.set(words[0], list);
      }
    }
    for (const list of index.values()) list.sort((a, b) => b.words.length - a.words.length);
    return index;
  }

  const objects = indexTerms(objectTerms.map(([term, categories, aliases]) => [term, aliases, categories.split(' ')]));
  const colors = indexTerms(colorTerms);
  const beforeColor = new Set(tokens(
    'color colour colored coloured small large medium big tiny old new leather cotton canvas nylon metal plastic folding rigid hard soft shell hardshell softshell ribbed zippered two wheeled four roller rolling wheeled expandable carry on wired wireless travel hiking steel stainless body base main dark light bright ' +
    'rang ka ki ke wala wali wale chota choti bada badi purana purani chamde ka kagaz ' +
    'रंग की का के वाली वाला वाले छोटा छोटी छोटे बड़ा बड़ी पुराने पुराना पुरानी कपड़े चमड़े ' +
    'रंगाचा रंगाची रंगाचे रंगाच्या रंगात छोटा छोटी छोटे मोठा मोठी मोठे जुनं जुना जुनी गडद फिकट हल्का हलकी'
  ));
  const afterObject = new Set(tokens(
    'is was color colour body base main its ka ki ke rang hai tha thi tha रंग का की के है था थी रंगाचा रंगाची रंगाचे रंगाच्या रंगात आहे होतं होती होता'
  ));
  const afterColor = new Set(tokens(
    '. ! ? , ; : । ॥ is was with and hai tha thi has whose aur par lekin hai है था थी थी और पर जिसमें उसमें आहे होती होता होतं आणि त्यावर त्याला ज्यावर आहे'
  ));
  const negation = new Set(tokens('no not never nahi nahin nako नही नहीं नाही नव्हती नव्हता नको नसलेला नसलेली'));
  const conjunction = new Set(tokens('and or aur ya और या किंवा आणि व'));
  const accentNouns = new Set(tokens(
    'handle grip strap straps lid cap sticker patch ribbon cord tie tassel thread zip zipper lining sleeve loop thread seam cable wire cover buttons button lock buckle clip clasp pocket band trim edge stripe stripes label ' +
    'handle dhakkan patta fita feeta dor tag ' +
    'हैंडल हँडल फीता फीत पट्टा पट्टियाँ पट्टी ढक्कन झाकण झाकणावर तार केबल धागा दोरी कड़ी कडी खिसा खिशात चेन साखळी स्टिकर लेबल बकल'
  ));

  function mentions(words, index) {
    const result = [];
    for (let start = 0; start < words.length; start++) {
      const entry = index.get(words[start])?.find(({ words: phrase }) =>
        phrase.every((word, offset) => word === words[start + offset]));
      if (entry) {
        const end = start + entry.words.length;
        result.push({ term: entry.term, value: entry.value, start, end });
        start = end - 1;
      }
    }
    return result;
  }

  function isNegated(words, start, end) {
    return words.slice(Math.max(0, start - 2), start).some(word => negation.has(word)) || negation.has(words[end]);
  }

  function mainColor(words, object, colorMentions) {
    // A color must modify the object directly or follow a short color
    // predicate. Colors elsewhere in a sentence can describe accessories.
    const matches = colorMentions.filter(color => {
      if (isNegated(words, color.start, color.end)) return false;
      if (color.end <= object.start) {
        const gap = words.slice(color.end, object.start);
        return gap.length <= 5 && gap.every(word => beforeColor.has(word)) && !accentNouns.has(words[object.end]);
      }
      if (color.start >= object.end) {
        const gap = words.slice(object.end, color.start);
        return gap.length <= 5 && gap.every(word => afterObject.has(word)) &&
          (color.end === words.length || afterColor.has(words[color.end]));
      }
      return false;
    });
    if (matches.length !== 1) return null;
    const [match] = matches;
    // A conjunction adjacent to another color can describe either alternatives
    // or a multicolor body, which the one-color register cannot resolve.
    if (colorMentions.some(color => (
      color.end + 1 === match.start && conjunction.has(words[color.end]) ||
      match.end + 1 === color.start && conjunction.has(words[match.end])
    ))) return null;
    return match.term;
  }

  function hasColor(item, requested) {
    const words = tokens(item.color);
    return mentions(words, colors).some(({ term, value, start, end }) =>
      start === 0 && end === words.length && (term === requested || value === requested));
  }

  return function coverageCheck(query, records, inventory) {
    if (!inventory?.length) return null;
    const words = tokens(query);
    const namedObjects = mentions(words, objects).filter(object =>
      !isNegated(words, object.start, object.end) &&
      // A bare cap can be a hat or a component of a bottle.
      !(object.term === 'cap' && object.end - object.start === 1 && words[object.start] === 'cap' &&
        (accentNouns.has(words[object.start - 1]) || mentions(words, objects).some(other => other.term === 'bottle'))));
    const [object] = namedObjects;
    if (!object || namedObjects.some(other => other.term !== object.term)) return null;

    const isCategory = item => object.value.includes(tokens(item.category).join('-'));
    const candidates = (records ?? []).filter(isCategory);
    const registered = inventory.filter(isCategory);
    if (registered.length === 0) {
      return {
        kind: 'category',
        message: `The register has no listed entries for “${object.term}”. Verify the item type with the passenger and check the desk log.`,
      };
    }

    const colorMentions = mentions(words, colors);
    const requested = [...new Set(namedObjects.map(mention => mainColor(words, mention, colorMentions)).filter(Boolean))];
    if (requested.length !== 1 || candidates.some(item => hasColor(item, requested[0]))) return null;

    const source = registered.some(item => hasColor(item, requested[0])) ? 'shortlist' : 'register';
    return {
      kind: 'color',
      message: `No “${object.term}” in this ${source} lists ${requested[0]} as its main color. Verify the body color and identifying details with the passenger.`,
    };
  };
})();
