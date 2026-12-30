export const menu = [{ id: 'nasi_lemak', name: 'nasi lemak', price: 300, type: 'food', file: 'food/food_nasi_lemak' }, { id: 'burger', name: 'burger', price: 400, type: 'food', file: 'food/food_burger' }, { id: 'sandwich', name: 'sandwich', price: 250, type: 'food', file: 'food/food_sandwich' }, { id: 'fried_noodles', name: 'fried noodles', price: 350, type: 'food', file: 'food/food_fried_noodles' }, { id: 'orange_juice', name: 'orange juice', price: 200, type: 'drink', file: 'drinks/drink_orange_juice' }, { id: 'mineral_water', name: 'mineral water', price: 100, type: 'drink', file: 'drinks/drink_mineral_water' }, { id: 'chocolate_milk', name: 'chocolate milk', price: 250, type: 'drink', file: 'drinks/drink_chocolate_milk' }, { id: 'iced_tea', name: 'iced tea', price: 150, type: 'drink', file: 'drinks/drink_iced_tea' }];
export const rm = (n) => `RM${(n / 100).toFixed(2)}`;
export const titles = ['Say hello', 'Ask & confirm the price', 'Order your food', 'Order your drink'];
export const max = 40;
export const titles2 = ['Ask & confirm the price', 'Order your meal', 'Ask for the total', 'Make a payment', 'Ask for change & thank Fara'];
export const titles3 = ['Compare prices', 'Check understanding', 'Solve the budget problem', 'Change the order', 'Recommend a meal', 'Explain your reason'];
export const levelTitles = (level) => level === 3 ? titles3 : level === 2 ? titles2 : titles;
export const turnCount = (level, m) => level === 3 ? 1 : level === 2 ? ([0, 4].includes(m) ? 2 : 1) : (m === 1 ? 2 : 1);
export const totalCost = (x) => x.food.price + x.drink.price;
export const changeDue = (x) => x.tender - totalCost(x);
export const defaultTransaction = () => ({ food: menu[1], drink: menu[4], tender: 0, paid: false, collected: false });
export function example2(m, t, item, x) { if (m === 0)
    return example(1, t, item); if (m === 1)
    return `I'd like ${['burger', 'sandwich'].includes(x.food.id) ? 'a ' : ''}${x.food.name} and ${x.drink.name}, please.`; if (m === 2)
    return 'How much is it altogether?'; if (m === 3)
    return `Here is ${rm(x.tender || 1000)}.`; return t === 0 ? `Can I have my change, please?` : 'Thank you! Have a nice day.'; }
export function evaluate2(m, t, raw, item, x, mode) {
    if (m === 0)
        return evaluate(1, t, raw, item, mode);
    const text = normalizeMoney(raw, true), n = normalize(text), correction = example2(m, t, item, x), errors = [];
    let grammar = 2, structure = 2, vocab = 1, expression = 1, completion = 2;
    const refusal = /\b(?:i (?:do not|don't|dont|cannot|can't|won't) (?:want|need|know|have|pay|order|buy)|no thanks|no thank you|not interested)\b/.test(n);
    const courtesy = /\bplease\b/.test(n), thanks = /\b(?:thank you|thanks)\b/.test(n);
    let valid = false;
    let recognitionNotes = [];
    if (m === 1) {
        const f = evaluate(2, 0, raw, x.food, mode), d = evaluate(3, 0, raw, x.drink, mode);
        valid = f.valid && d.valid && !/\b(?:not|without|instead of)\b/.test(n);
        grammar = Math.min(f.rubric[0], d.rubric[0]);
        structure = Math.min(f.rubric[1], d.rubric[1]);
        vocab = Math.min(f.rubric[2], d.rubric[2]);
        expression = courtesy ? 1 : 0;
        errors.push(...new Set([...f.errors, ...d.errors]));
        recognitionNotes = [...new Set([...(f.recognitionNotes || []), ...(d.recognitionNotes || [])])];
    }
    if (m === 2) {
        valid = /\b(?:how much|what(?:'s| is)|tell me)\b/.test(n) && /\b(?:total|altogether|all together|it|everything|both|cost|price|bill|that|they)\b/.test(n);
        if (valid && /^how much (?:it|the total|everything|that) (?:is|costs?)\b/.test(n)) {
            structure = 1;
            errors.push('Word order: ask “How much is it altogether?”');
        }
    }
    if (m === 3) {
        const paymentIntent = /\b(?:here|pay|paying|paid|give|giving|take|hand|handing|have|tender)\b/.test(n);
        valid = !x.paid && x.tender === 1000 && x.tender >= totalCost(x) && moneyMatches(text, x.tender) && paymentIntent && !/\b(?:not|never|won't|cannot|can't|don't|dont|no)\b/.test(n);
        if (valid) {
            const full = /\b(?:here(?:'s| is| are| be)|here you go|here you are|i (?:am paying|am giving|am handing|will pay|will give|will hand|pay|give)|i(?:'m paying|'m giving|'ll pay|'ll give)|(?:please )?(?:take|accept|have) (?:my |this |the )?(?:rm|ten|10))/.test(n);
            if (!full) {
                structure = 0;
                expression = 0;
                errors.push('Sentence structure: the payment is understandable, but use a complete payment expression, such as “Here is RM10.”');
            }
            if (/\bhere (?:are|be)\b/.test(n)) {
                grammar = 1;
                errors.push('Verb form: use “Here is” for the banknote.');
            }
        }
    }
    if (m === 4 && t === 0) {
        const asks = /\bchange\b/.test(n) && /\b(?:can|could|may|where|what|how much|give|have|my|is|check|please|want|need)\b/.test(n);
        const mentionsAmount = /\bRM\d/i.test(text) || /\b(?:\d+|zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifty|twenty|thirty|forty)\b/i.test(n);
        const confirms = moneyMatches(text, changeDue(x)) && /\b(?:is|that|did|right|correct|you said|so)\b/.test(n);
        valid = x.paid && !x.collected && ((asks && !mentionsAmount) || confirms) && !/\b(?:not|never|won't|cannot|can't|don't|dont|no)\b/.test(n);
        if (valid) {
            const completeRequest = /\b(?:(?:can|could|may|would) (?:i|you) (?:have|get|give|pass|receive|check|tell)|(?:where|what|how much) (?:is|are|will|do|does)|i (?:want|need|would like)|i'd like|(?:please )?give me)\b/.test(n);
            const completeCheck = confirms && /\b(?:is (?:that|it|my change)|did you say|do you mean|my change is|you said)\b/.test(n);
            if (!completeRequest && !completeCheck) {
                structure = 0;
                completion = 1;
                errors.push('Sentence structure: this is a short fragment, not a complete request or confirmation. Try asking for your change in a full sentence.');
            }
            if (!courtesy && !confirms) {
                expression = 0;
                errors.push('Task expression: include “please” when asking for change.');
            }
        }
    }
    if (m === 4 && t === 1) {
        valid = x.paid && x.collected && thanks;
        if (valid && /^thanks[.!? ]*$/.test(n)) {
            expression = 0;
            completion = 1;
            errors.push('Task expression: “Thanks” is acceptable informal English, but this lesson practises a fuller polite closing such as “Thank you!” or “Thank you. Have a nice day.”');
        }
    }
    if (refusal)
        valid = false;
    if (!valid)
        return { text, mode, score: 0, rubric: [0, 0, 0, 0, 0, 0], valid: false, correction, note: m === 1 ? 'Order both selected food and drink in one request.' : m === 3 ? 'Place the RM10 note and say the amount you are paying.' : m === 4 && t === 0 ? 'Ask for your change or confirm the correct change amount.' : m === 4 ? 'Collect the change and thank Fara.' : 'Ask for the total cost of your meal.', errors: ['Task relevance: the response does not fulfil this mission.'], courtesy, clarification: false, item: null };
    const rubric = [grammar, structure, vocab, 2, expression, completion];
    return { text, mode, score: rubric.reduce((a, b) => a + b, 0), rubric, valid, correction: errors.length || recognitionNotes.length ? correction : text, note: [...errors, ...recognitionNotes].join(' ') || 'Your response matches this task. No issue found by the limited practice checks.', errors, courtesy: m === 4 && t === 1 ? thanks : courtesy, clarification: false, item: m === 1 ? x.food.id + '+' + x.drink.id : null, recognitionNotes };
}
export function newChallenge(variant = 0) { const [f, d, c] = variant % 2 ? [menu[3], menu[6], menu[2]] : [menu[1], menu[4], menu[2]]; return { originalFood: f, originalDrink: d, cheaper: c, food: f, drink: d, budget: 500 }; }
export const budgetTotal = (b) => b.food.price + b.drink.price;
export const affordable = (b) => budgetTotal(b) <= b.budget;
const foodLabel = (i) => `${['burger', 'sandwich'].includes(i.id) ? 'a ' : ''}${i.name}`;
export function example3(m, b) { const meal = `${foodLabel(b.food)} and ${b.drink.name}`, safe = affordable(b) ? meal : 'a sandwich and mineral water'; return [`The ${b.cheaper.name} is cheaper than the ${b.originalFood.name}.`, `Did you say ${rm(b.budget)}?`, `I can choose ${safe} to stay within the budget.`, `Can I change my order to ${safe}, please?`, `You should buy ${safe}.`, affordable(b) ? `Because they cost ${rm(budgetTotal(b))}, which is within the budget.` : `Choose a meal within ${rm(b.budget)} first.`][m]; }
const itemMention = (t, i) => new RegExp(`\\b${i.id === 'iced_tea' ? '(?:iced|ice) tea' : i.id === 'mineral_water' ? '(?:mineral )?water' : i.id === 'fried_noodles' ? '(?:fried )?noodles' : i.name}\\b`).test(t);
export function evaluate3(m, raw, b, mode) {
    const text = normalizeMoney(raw, m === 1), n = normalize(text), errors = [], recognitionNotes = [];
    let grammar = 2, structure = 2, vocab = 1, expression = 1, completion = 2, valid = false, clarification = false;
    const courtesy = /\bplease\b/.test(n), namesBoth = itemMention(n, b.food) && itemMention(n, b.drink), other = menu.some(i => i.id !== b.food.id && i.id !== b.drink.id && itemMention(n, i)), hasAmount = /\bRM\d/i.test(text);
    // Verify stated monetary facts without replacing the student's amount with the expected value.
    const amounts = [...text.matchAll(/\bRM(\d+(?:\.\d{1,2})?)\b/gi)];
    const priceOk = amounts.every(a => { const amount = Math.round(Number(a[1]) * 100), before = text.slice(0, a.index).toLowerCase(), after = text.slice(a.index + a[0].length).toLowerCase(); const budgetContext = /(?:within|under|less than|not more than|at most|up to|budget(?: is| of)?|only ha(?:s|ve)|ha(?:s|ve))\s*$/.test(before) || /^\s*(?:budget|limit)\b/.test(after); const remainingContext = /(?:save|saves|left|remaining)\s*$/.test(before) || /^\s*(?:left|remaining)\b/.test(after); return budgetContext ? amount === b.budget : remainingContext ? amount === b.budget - budgetTotal(b) : amount === budgetTotal(b); });
    const negative = /\b(?:i (?:do not|don't|dont) (?:know|want|need)|no thanks|not interested|should not|shouldn't|cannot recommend)\b/.test(n);
    if (m === 0) {
        const a = b.cheaper.name, z = b.originalFood.name;
        const low = new RegExp(`\\b${a}\\b.*\\b(?:cheaper|less expensive|costs less)\\b.*\\b${z}\\b`), high = new RegExp(`\\b${z}\\b.*\\b(?:more expensive|costs more)\\b.*\\b${a}\\b`);
        valid = low.test(n) || high.test(n);
        if (valid && (!/\b(?:is|are|costs?)\b/.test(n) || !/\bthan\b/.test(n) && !/\b(?:costs less|costs more)\b/.test(n))) {
            structure = 0;
            completion = 1;
            errors.push('Sentence structure: use a complete comparison with “is” or “costs”.');
        }
        if (valid && /\b(?:more cheaper|more less expensive)\b/.test(n)) {
            grammar = 1;
            errors.push('Grammar: use “cheaper”, not “more cheaper”.');
        }
    }
    if (m === 1) {
        const e = evaluate(1, 1, raw, { ...b.food, price: b.budget }, mode);
        return { ...e, correction: e.errors.length || !e.valid ? example3(m, b) : e.correction, item: null };
    }
    if (m === 2) {
        valid = affordable(b) && namesBoth && !other && priceOk && /\b(?:choose|buy|get|have|order|pick|switch|instead|afford|within|budget|cheap)\b/.test(n);
        if (valid && !/\b(?:i|we|you|my friend) (?:can|could|should|will|would|want|need|choose|buy|couldn't|can’t)\b/.test(n)) {
            structure = 0;
            completion = 1;
            errors.push('Sentence structure: explain your solution using a complete sentence.');
        }
    }
    if (m === 3) {
        valid = affordable(b) && namesBoth && !other && priceOk && /\b(?:change|switch|replace|instead|rather|can i have|could i have|i want|i would like|i'd like)\b/.test(n);
        if (valid && !/\b(?:can|could|may) i (?:change|switch|have|get)|\b(?:i want|i would like|i'd like|i will change|i can change|i need to change)\b/.test(n)) {
            structure = 0;
            completion = 1;
            errors.push('Sentence structure: ask for the change in a complete request.');
        }
        if (valid && !courtesy) {
            expression = 0;
            errors.push('Task expression: include “please” when changing your order.');
        }
    }
    if (m === 4) {
        valid = affordable(b) && namesBoth && !other && priceOk && /\b(?:should|could|recommend|suggest|buy|choose|try|have)\b/.test(n);
        if (valid && !/\b(?:you|your friend|my friend|they|he|she) (?:should|could|can|ought to)\b|\bi (?:recommend|suggest)\b/.test(n)) {
            structure = 0;
            completion = 1;
            errors.push('Sentence structure: give your friend advice in a complete expression.');
        }
        if (valid && !/\bshould\b/.test(n)) {
            expression = 0;
            errors.push('Task expression: practise giving advice with “should”.');
        }
    }
    if (m === 5) {
        const reason = /\b(?:affordable|within (?:the|my|your|their|his|her) budget|within budget|under|less than|not more than|enough money|save(?:s| money)?|cheap(?:er)?|cost(?:s)? only|only cost(?:s)?|cost(?:s)?|can afford|fit(?:s)? (?:the|my|your|their) budget)\b/.test(n);
        valid = affordable(b) && reason && priceOk && (!/\b(?:costs?|costs? only|only costs?)\s*[.!?]*$/.test(n) || hasAmount) && !other && !/\b(?:too expensive|over budget|cannot afford|can't afford|not affordable)\b/.test(n);
        if (valid && !/\bbecause\b/.test(n)) {
            expression = 0;
            errors.push('Task expression: use “because” to explain your reason.');
        }
        if (valid && !/\b(?:they|it|the meal|the food|the food and drink|this meal|these items|both|you|your friend|my friend|we|i)\s+(?:are|is|cost|costs|can|will|fit|fits|save|saves|have|has|only)\b/.test(n)) {
            structure = 0;
            completion = 1;
            errors.push('Sentence structure: explain the reason using a complete clause, such as “because they cost …”.');
        }
    }
    if (negative || /\b(?:not cheaper|not more expensive|not less expensive)\b/.test(n))
        valid = false;
    if (!valid)
        return { text, mode, score: 0, rubric: [0, 0, 0, 0, 0, 0], valid: false, correction: example3(m, b), note: !affordable(b) && m >= 2 ? 'Choose a food and drink costing RM5 or less before answering.' : 'Your answer does not match the current challenge. Use the correct menu prices and explain your choice. Try again.', errors: ['Task relevance: the response does not fulfil the mission.'], courtesy, clarification: false, item: null };
    if (/\b(?:should|could|can)\s+(?:buys|chooses|gets|has|buying|choosing)\b|\b(?:they costs|it cost|you buys|i wants|i am want)\b/.test(n)) {
        grammar = 1;
        errors.push('Grammar: use the correct verb form, for example “should buy” or “they cost”.');
    }
    if (m >= 2 && ['burger', 'sandwich'].includes(b.food.id) && new RegExp(`\\b(?:buy|choose|get|have|want|to) ${b.food.name}\\b`).test(n)) {
        grammar = 1;
        errors.push('Article: use “a” before a singular burger or sandwich.');
    }
    if (b.drink.id === 'iced_tea' && /\bice tea\b/.test(n)) {
        if (mode === 'typed') {
            vocab = 0;
            errors.push('Vocabulary: the standard menu name is “iced tea”.');
        }
        else
            recognitionNotes.push('Possible speech recognition variation: “ice tea” means “iced tea”.');
    }
    const rubric = [grammar, structure, vocab, 2, expression, completion];
    return { text, mode, score: rubric.reduce((a, c) => a + c, 0), rubric, valid, correction: errors.length || recognitionNotes.length ? example3(m, b) : text, note: [...errors, ...recognitionNotes].join(' ') || 'Your response matches this task. No issue found by the limited practice checks.', errors, courtesy, clarification, item: m >= 2 ? b.food.id + '+' + b.drink.id : null, recognitionNotes };
}
export function empty(id, level = 1) { return { version: 1, level, id, best: {}, practice: {}, history: [], coins: 0, runId: 0, attempts: [], unlocked: false }; }
export function normalize(s) { return s.toLowerCase().replace(/[’‘]/g, "'").replace(/[^a-z0-9.\s']/g, ' ').replace(/\s+/g, ' ').trim(); }
const num = { zero: '0', one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9', ten: '10', eleven: '11', twelve: '12', thirteen: '13', fourteen: '14', fifteen: '15', sixteen: '16', seventeen: '17', eighteen: '18', nineteen: '19', twenty: '20', thirty: '30', forty: '40', fifty: '50', sixty: '60', seventy: '70', eighty: '80', ninety: '90' };
const numberPattern = '(?:' + Object.keys(num).join('|') + '|\\d+)';
const digits = (x) => Number(num[x.toLowerCase()] ?? x);
const formatMoney = (c) => 'RM' + (c % 100 ? (c / 100).toFixed(2) : String(c / 100));
// Convert only amounts explicitly expressed as currency. Homophones are resolved
// in monetary context, never by substituting the expected mission price.
const amountPattern = '(?:' + Object.keys(num).join('|') + '|to|too|for|\\d+(?:\\.\\d{1,2})?)';
const unitPattern = '(?:ringgits?|ring\\s+(?:gate|gets?|it|git))';
const centsPattern = '(?:sen|cents?)';
const amountValue = (x) => digits({ to: 'two', too: 'two', for: 'four' }[x.toLowerCase()] ?? x);
export function normalizeMoney(raw, priceContext = false) {
    let s = raw.trim();
    if (priceContext)
        s = s.replace(/\bforeign gate\b/gi, 'four ringgit');
    const n = amountPattern, u = unitPattern, c = centsPattern;
    // Handle explicit ringgit + cents before the whole-ringgit case.
    s = s.replace(new RegExp(`\\b(${n})\\s+${u}\\s*(?:and\\s+)?(${n})(?:[ -](${n}))?\\s+${c}\\b`, 'gi'), (match, r, a, b) => {
        const whole = amountValue(r), first = amountValue(a), second = b ? amountValue(b) : 0;
        const cents = first + second;
        return Number.isInteger(whole) && whole >= 0 && Number.isInteger(cents) && cents >= 0 && cents < 100 && (!b || (first >= 20 && first % 10 === 0 && second < 10)) ? formatMoney(whole * 100 + cents) : match;
    });
    s = s.replace(new RegExp(`\\b(${n})\\s+${u}\\s+and\\s+(?:a\\s+)?half\\b`, 'gi'), (match, a) => Number.isInteger(amountValue(a)) ? formatMoney(amountValue(a) * 100 + 50) : match);
    s = s.replace(new RegExp(`\\b(${n})\\s+${u}\\b(?!\\s+(?:and\\s+)?${n}(?:[ -]${n})?\\s+${c}\\b)`, 'gi'), (_, a) => formatMoney(Math.round(amountValue(a) * 100)));
    // Standalone sen/cents (without a preceding unresolved ringgit phrase).
    s = s.replace(new RegExp(`\\b(${n})(?:[ -](${n}))?\\s+${c}\\b`, 'gi'), (match, a, b, offset, full) => {
        if (/(?:ringgits?|ring\s+(?:gate|gets?|it|git))\s*(?:and\s+)?$/i.test(full.slice(0, offset)))
            return match;
        const first = amountValue(a), second = b ? amountValue(b) : 0, cents = first + second;
        return Number.isInteger(cents) && cents >= 0 && cents < 100 && (!b || (first >= 20 && first % 10 === 0 && second < 10)) ? formatMoney(cents) : match;
    });
    s = s.replace(/\bRM\s*(\d+(?:\.\d{1,2})?)(?!\d|\.\d)/gi, (_, a) => formatMoney(Math.round(Number(a) * 100)));
    return s;
}
const smallWords = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const tensWords = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
function numberWords(n) { if (n < 20)
    return smallWords[n]; if (n < 100)
    return tensWords[Math.floor(n / 10)] + (n % 10 ? ' ' + smallWords[n % 10] : ''); if (n < 1000)
    return smallWords[Math.floor(n / 100)] + ' hundred' + (n % 100 ? ' and ' + numberWords(n % 100) : ''); return String(n); }
export function moneySpeech(text) { return text.replace(/\bRM\s*(\d+(?:\.\d{1,2})?)(?!\d|\.\d)/gi, (_, a) => { const amount = Math.round(Number(a) * 100), whole = Math.floor(amount / 100), cents = amount % 100; return (whole || !cents ? `${numberWords(whole)} ringgit` : '') + (cents ? `${whole ? ' and ' : ''}${numberWords(cents)} ${cents === 1 ? 'cent' : 'cents'}` : ''); }); }
export function moneyMatches(t, p) { const normalized = normalizeMoney(t, true); if (/\bringgits?\b|\b(?:sen|cents?)\b/i.test(normalized))
    return false; const explicit = [...normalized.matchAll(/\bRM(\d+(?:\.\d{1,2})?)\b/gi)]; if (explicit.length)
    return explicit.length === 1 && Math.round(Number(explicit[0][1]) * 100) === p; const s = normalize(normalized).replace(new RegExp(`\\b${numberPattern}\\b`, 'g'), x => num[x] ?? x); const decimal = s.match(/\b(\d+)\.(\d{1,2})\b/); if (decimal)
    return Number(decimal[1]) * 100 + Number(decimal[2].padEnd(2, '0')) === p; const point = s.match(/\b(\d+)\s+point\s+(\d{1,2})(?:\s+(\d))?\b/); if (point)
    return Number(point[1]) * 100 + Number((point[2] + (point[3] || '')).padEnd(2, '0')) === p; const short = s.match(/\b(\d+)\s+(\d{2})\b/); if (short)
    return Number(short[1]) * 100 + Number(short[2]) === p; const values = s.match(/\b\d+\b/g) || []; return p % 100 === 0 && values.length === 1 && Number(values[0]) === p / 100; }
export function example(m, turn, item) { if (m === 0)
    return "I'm good, thank you."; if (m === 1)
    return turn === 0 ? `How much ${item.id === 'fried_noodles' ? 'are' : 'is'} the ${item.name}?` : `Did you say ${rm(item.price)}?`; return `Can I have ${['burger', 'sandwich'].includes(item.id) ? 'a ' : item.type === 'drink' ? 'some ' : ''}${item.name}, please?`; }
export function evaluate(m, turn, raw, item, mode) {
    const displayed = normalizeMoney(raw, m === 1 && turn === 1), t = normalize(displayed), errors = [], recognitionNotes = [];
    let correction = displayed.trim(), grammar = 2, structure = 2;
    const courtesy = /\b(please|thank you|thanks)\b/.test(t);
    const itemPattern = item.id === 'mineral_water' ? '(?:mineral )?water' : item.id === 'fried_noodles' ? '(?:fried )?noodles' : item.id === 'iced_tea' ? '(?:iced|ice) tea' : item.name;
    const named = new RegExp(`\\b${itemPattern}\\b`).test(t);
    let valid = false, clarification = false;
    const refusal = /\b(?:i (?:do not|don't|dont|cannot|can't|can not|won't|will not) (?:want|need|know|have|order|buy)|no thanks|no thank you|not interested|i refuse|nothing for me)\b/.test(t);
    const orderVerb = /\b(?:can i (?:have|has|having|get|gets|getting|order|buy)|could i (?:have|has|having|get|gets|getting|order|buy)|may i (?:have|has|having|get|gets|getting|order|buy)|i wants?|i needs?|i would like|i'd like|i will have|i'll have|give me|i need|i am want|let me have|i want to buy|i would prefer|i'd prefer)\b/.test(t);
    if (m === 0)
        valid = /\b(good|fine|okay|ok|well|great|happy|tired|not bad|alright|all right|hungry|excited|sad|not feeling well)\b/.test(t);
    if (m === 1 && turn === 0)
        valid = named && /\b(how much|price|cost)\b/.test(t);
    if (m === 1 && turn === 1) {
        clarification = moneyMatches(t, item.price) && /\b(did you say|did you said|do you say|do you mean|is (it|that)|was (it|that)|so|you said|right|correct|are you saying)\b/.test(t);
        valid = clarification;
    }
    if (m >= 2) {
        const shortRequest = new RegExp(`^(?:(?:a|an|some|one|the) )?${itemPattern}(?: please| thanks| thank you)?[. ]*$`).test(t);
        valid = named && (orderVerb || shortRequest);
    }
    if (refusal)
        valid = false;
    if (!valid)
        return { text: displayed, mode, score: 0, rubric: [0, 0, 0, 0, 0, 0], valid: false, correction: example(m, turn, item), note: `Your response did not complete this mission. ${m === 0 ? 'Greet Fara and say how you feel.' : m === 1 && turn === 0 ? `Ask the price of the ${item.name}.` : m === 1 ? `Confirm the correct price (${rm(item.price)}) with a question.` : `Order ${item.name} politely.`} Try again.`, errors: ['Task relevance: no marks awarded for an off-task or incorrect response.'], courtesy, clarification: false, item: m === 0 ? null : item.id };
    if (/\bi am want\b/i.test(correction)) {
        correction = correction.replace(/\bI am want\b/gi, 'I want');
        errors.push('Verb form: use “I want”, not “I am want”.');
        grammar = 1;
    }
    if (/\bwant buy\b/i.test(correction)) {
        correction = correction.replace(/\bwant buy\b/gi, 'want to buy');
        errors.push('Verb pattern: use “want to buy”.');
        grammar = 1;
    }
    if (m === 1 && turn === 0 && /^how much (?:the )?.+ is\??$/i.test(correction)) {
        correction = example(m, turn, item);
        errors.push('Question word order: put “is” before the item.');
        structure = 1;
    }
    if (m === 1 && turn === 0 && item.id === 'fried_noodles' && /\bhow much (?:is|does) (?:the )?(?:fried )?noodles\b/.test(t)) {
        grammar = 1;
        correction = example(m, turn, item);
        errors.push('Grammar: use “are” or “do” with plural noodles.');
    }
    if (m === 1 && turn === 1 && /\b(?:do you say|did you said)\b/.test(t)) {
        correction = example(m, turn, item);
        errors.push('Use “Did you say” when checking what Fara has just said.');
        grammar = 1;
    }
    if (m >= 2) {
        const reversed = new RegExp(`\\b${itemPattern}\\b.*\\b(?:i want|i need|i would like|i'd like|can i have|could i have|may i have)\\b`).test(t);
        if (reversed) {
            structure = 0;
            correction = example(m, turn, item);
            errors.push('Word order: put the subject and request verb before the food or drink.');
            if (['burger', 'sandwich'].includes(item.id) && new RegExp(`^${item.name}\\b`).test(t)) {
                grammar = 1;
                errors.push('Article: use “a” before a singular burger or sandwich.');
            }
        }
        else if (!orderVerb) {
            structure = 1;
            correction = example(m, turn, item);
            errors.push('Your short order is understandable. Practise a complete request sentence.');
        }
        else if (!/\b(?:can i|could i|may i|i wants?|i needs?|i would like|i'd like|i will have|i'll have|give me|let me have|i would prefer|i'd prefer|i am want)\b/.test(t)) {
            structure = 1;
            correction = example(m, turn, item);
            errors.push('Use a complete request, with the action before the item.');
        }
        if (['burger', 'sandwich'].includes(item.id) && new RegExp(`\\b(have|want|buy|like|need|get) ${item.name}\\b`, 'i').test(correction)) {
            correction = correction.replace(new RegExp(`\\b(have|want|buy|like|need|get) (${item.name})\\b`, 'gi'), '$1 a $2');
            errors.push('Article: use “a” before a singular burger or sandwich.');
            grammar = 1;
        }
    }
    // A consistent task-specific rubric: ordering missions explicitly practise “please”.
    if (m === 0 && /^(?:i (?:is|are|be) |i (?!am\b|feel\b|have\b)|me )(?:good|fine|okay|ok|well|great|happy|tired|hungry|sad)\b/.test(t)) {
        grammar = Math.min(grammar, 1);
        correction = example(m, turn, item);
        errors.push('Use “I am” or “I feel” before describing how you feel.');
    }
    if (m === 1 && turn === 0 && /\b(?:does|do|did)\b.*\b(?:costs|costed)\b/.test(t)) {
        grammar = Math.min(grammar, 1);
        correction = example(m, turn, item);
        errors.push('After “does” or “did”, use the base verb “cost”.');
    }
    if (m === 1 && turn === 0 && /^how much (?!is\b|are\b|does\b|do\b|did\b).+/.test(t) && structure === 2) {
        structure = 1;
        correction = example(m, turn, item);
        errors.push('Use a question structure such as “How much is the …?”');
    }
    if (m >= 2 && /\b(?:i wants|i needs|i likes)\b/.test(t)) {
        grammar = Math.min(grammar, 1);
        correction = example(m, turn, item);
        errors.push('Use the base verb after “I”, for example “I want”.');
    }
    if (m >= 2 && /\b(?:can|could|may) i (?:has|having|gets|getting)\b/.test(t)) {
        grammar = Math.min(grammar, 1);
        correction = example(m, turn, item);
        errors.push('Use the base verb after a modal: “Can I have …?”');
    }
    const functional = m === 0 ? courtesy : m === 1 ? valid : /\bplease\b/.test(t);
    if (m >= 2 && !functional) {
        errors.push('Task expression: include “please” in your order.');
        if (correction === displayed.trim())
            correction = example(m, turn, item);
    }
    const rubric = [grammar, structure, 1, 2, functional ? 1 : 0, 2];
    const icedTeaVariant = item.id === 'iced_tea' && /\bice tea\b/.test(t);
    if (icedTeaVariant) {
        correction = correction.replace(/\bice tea\b/gi, 'iced tea');
        if (mode === 'typed') {
            rubric[2] = 0;
            errors.push('Vocabulary: the standard menu name is “iced tea”.');
        }
        else
            recognitionNotes.push('Possible speech recognition variation: “ice tea” is understood as “iced tea”; no deduction.');
    }
    const note = [...errors, ...recognitionNotes].join(' ') || 'Your response matches this task. No issue found by the limited practice checks.';
    return { text: displayed, mode, score: rubric.reduce((a, b) => a + b, 0), rubric, valid, correction, note, errors, courtesy: m >= 2 ? functional : courtesy, clarification, item: m === 0 ? null : item.id, recognitionNotes };
}
export const rubricCaps = [2, 2, 1, 2, 1, 2];
const rubricScore = (e) => e.rubric.reduce((a, b) => a + b, 0);
export function result(m, turns, level = 1) { const valid = turns.length === turnCount(level, m) && turns.every(t => t.valid); return { mission: m, turns, score: turns.reduce((s, t) => s + rubricScore(t), 0) / Math.max(1, turns.length), valid, spoken: turns.every(t => t.mode !== 'typed'), item: turns[0]?.item ?? null, date: new Date().toISOString() }; }
export function record(p, r) { p.history.push(r); if (!r.valid)
    return; const k = String(r.mission), dest = r.spoken ? p.best : p.practice; const previous = dest[k]; if (!previous || r.score >= previous.score)
    dest[k] = r; if (r.spoken && !previous)
    p.coins += 10; }
export function summary(p, practice = false) { const records = practice ? Object.fromEntries(Object.entries(p.practice).concat(Object.entries(p.best))) : p.best; const list = Object.values(records); const score = list.reduce((s, r) => s + r.score, 0); const passed = list.length === 4 && score >= 28 && !!records['1']?.turns[1]?.clarification && !!records['2']?.valid; return { score, count: list.length, passed, stars: passed ? (score >= 36 ? 3 : score >= 32 ? 2 : 1) : 0, records }; }
export function beginRun(p) { p.runId++; return p.runId; }
export function logAttempt(p, mission, turn, f, rawTranscript) { const a = { runId: p.runId, mission, turn, date: new Date().toISOString(), eval: f, accepted: false, ...(rawTranscript ? { rawTranscript } : {}) }; p.attempts.push(a); return a; }
export function acceptAttempt(a) { if (a.eval.valid)
    a.accepted = true; }
export function assessment(p, runId = p.runId) {
    const attempts = p.attempts.filter(a => a.runId === runId), spoken = attempts.filter(a => a.eval.mode !== 'typed'), typed = attempts.filter(a => a.eval.mode === 'typed');
    const level = p.level ?? 1;
    const perMission = levelTitles(level).map((title, m) => {
        const slots = Array.from({ length: turnCount(level, m) }, (_, t) => spoken.filter(a => a.mission === m && a.turn === t));
        const aggregate = (select) => { const selected = slots.map(select); return selected.every(a => a !== undefined) ? selected.reduce((n, a) => n + rubricScore(a.eval), 0) / slots.length : null; };
        const finalTurns = slots.map(a => a.filter(x => x.accepted && x.eval.valid).at(-1));
        const practice = attempts.filter(a => a.mission === m && a.eval.mode === 'typed');
        return { mission: m, title, first: aggregate(a => a[0]), latest: aggregate(a => a.at(-1)), best: aggregate(a => a.reduce((best, x) => !best || rubricScore(x.eval) > rubricScore(best.eval) ? x : best, undefined)), final: aggregate(a => a.filter(x => x.accepted && x.eval.valid).at(-1)), spokenAttempts: slots.flat().length, spokenRetries: slots.reduce((n, a) => n + Math.max(0, a.length - 1), 0), typedAttempts: practice.length, finalTurns: finalTurns.filter((a) => !!a), turnsAssessed: slots.filter(a => a.length > 0).length, turnsRequired: slots.length };
    });
    const total = (k) => ({ score: perMission.reduce((n, r) => n + (r[k] ?? 0), 0), count: perMission.filter(r => r[k] !== null).length });
    const first = total('first'), latest = total('latest'), best = total('best'), final = total('final');
    const paired = perMission.filter(r => r.first !== null && r.final !== null);
    const delta = paired.reduce((n, r) => n + r.final - r.first, 0);
    const passed = level === 3 ? final.count === 6 && final.score >= 42 && perMission[1].finalTurns.some(a => a.eval.clarification) && perMission[4].finalTurns.length === 1 && perMission[5].finalTurns.length === 1 : level === 2 ? final.count === 5 && final.score >= 35 && perMission[0].finalTurns.some(a => a.turn === 1 && a.eval.clarification) && perMission[3].finalTurns.length === 1 && perMission[4].finalTurns.length === 2 : final.count === 4 && final.score >= 28 && perMission[1].finalTurns.some(a => a.turn === 1 && a.eval.clarification) && perMission[2].finalTurns.length === 1 && perMission[3].finalTurns.length === 1;
    // Every mission is worth 10 marks; each of its required turns shares that weight equally.
    // The final rubric uses exactly the same accepted turns and weights as the final score.
    const finalRubric = rubricCaps.map((cap, i) => ({ earned: perMission.filter(r => r.final !== null).reduce((n, r) => n + r.finalTurns.reduce((a, t) => a + t.eval.rubric[i], 0) / r.turnsRequired, 0), max: final.count * cap }));
    const performance = rubricCaps.map((cap, i) => spoken.length ? 100 * spoken.reduce((n, a) => n + a.eval.rubric[i], 0) / (spoken.length * cap) : null);
    const allChecksRubric = rubricCaps.map((cap, i) => ({ earned: spoken.reduce((n, a) => n + a.eval.rubric[i], 0), max: spoken.length * cap }));
    const finalOrders = (level === 3 ? perMission.slice(3, 4) : level === 2 ? perMission.slice(1, 2) : perMission.slice(2)).flatMap(r => r.finalTurns);
    const courtesy = finalOrders.filter(a => a.eval.courtesy).length;
    const mistakes = spoken.filter(a => a.eval.errors.length > 0), recognition = spoken.filter(a => a.eval.recognitionNotes?.length || a.rawTranscript && a.rawTranscript.trim() !== a.eval.text.trim());
    const categories = {};
    for (const a of mistakes) {
        const tags = new Set(a.eval.errors.map(e => e.includes(':') ? e.split(':')[0] : /question structure|word order/i.test(e) ? 'Sentence structure' : /verb|use “I am”|did you say/i.test(e) ? 'Grammar' : 'Language practice'));
        for (const tag of tags)
            categories[tag] = (categories[tag] ?? 0) + 1;
    }
    return { runId, attempts, spoken, typed, perMission, first, latest, best, final, delta, pairedCount: paired.length, passed, stars: passed ? (final.score >= (level === 3 ? 54 : level === 2 ? 45 : 36) ? 3 : final.score >= (level === 3 ? 48 : level === 2 ? 40 : 32) ? 2 : 1) : 0, spokenRetries: perMission.reduce((n, r) => n + r.spokenRetries, 0), performance, finalRubric, allChecksRubric, courtesy, clarification: perMission[level === 2 ? 0 : 1].finalTurns.some(a => (level === 3 || a.turn === 1) && a.eval.clarification), mistakes, recognition, categories };
}
