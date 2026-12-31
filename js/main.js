import { classroomAPI } from './classroom-cloud.js';
import { recordedVoice, feedbackVoice, completionVoice } from './voice.js';
import { importReport, teacherSummary, teacherCSV } from './teacher.js';
import { refineAssessment } from './ai.js';
import { newChallenge, budgetTotal, affordable, example3, evaluate3, menu, rm, levelTitles, turnCount, defaultTransaction, totalCost, changeDue, example2, evaluate2, example, normalizeMoney, moneySpeech, evaluate, result, record, empty, beginRun, logAttempt, acceptAttempt, assessment } from './logic.js';
import { draw, initPhaser, engineName } from './world.js';
const ui = document.querySelector('#ui'), modal = document.querySelector('#modal'), stage = document.querySelector('#stage');
const A = 'assets/';
const asset = (path) => window.__CQ_ASSETS?.[path] || path;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const img = (f, cls = '', alt = '') => `<img class="${cls}" src="${asset(A + f + '.webp')}" alt="${esc(alt)}">`;
const button = (label, action, style = '', disabled = false) => `<button class="art-btn ${style}" data-action="${action}" ${disabled ? 'disabled' : ''}>${label}</button>`;
const icons = { home: '<path d="M3 11l9-8 9 8M5 10v11h5v-7h4v7h5V10"/>', pause: '<path d="M9 4v16M15 4v16"/>', mic: '<rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0014 0v-2M12 19v3M8 22h8"/>', sound: '<path d="M3 9h4l5-4v14l-5-4H3zM15 9q4 3 0 6M18 5q8 7 0 14"/>', lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 018 0v4"/>', gear: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>' };
const icon = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true">${icons[k] || ''}</svg>`;
const ib = (k, label, act) => `<button class="iconbtn" aria-label="${label}" title="${label}" data-action="${act}">${icon(k)}</button>`;
let classroomAvailable = false, onlineTeacher = null, classes = [], onlineStudent = null, cloudView = null, localTeacherRows = null, issuedKey = '', classBusy = false;
let screen = 'home', id = 'Guest', p = empty(id), mission = 0, turn = 0, selected = menu[1], turns = [], input = '', mode = 'typed', recording = false, showHint = false, feedback = null, foodOnTray = null, drinkOnTray = null, expression = 'idle', run = {}, settings = { music: .28, sfx: .65, voice: .85, reduced: false };
let activeVoice = null;
let recognition = null, voiceToken = 0, speechActive = false, noticeTimer = 0, storageOK = true;
let activeRun = false, attemptItem = null, pendingAttempt = null, reportRun = 0, rawSpeech = "";
let level = 1, tx = defaultTransaction(), budget = newChallenge();
const names = ['First Day at the Canteen', 'The Lunch Challenge', 'Smart Spender'];
const totalCoins = () => [1, 2, 3].reduce((n, l) => n + getProgress(l).coins, 0);
const missionTitles = () => levelTitles(level);
const missionCount = () => missionTitles().length;
const priceTurn = () => level === 3 ? mission === 1 : level === 2 ? mission === 0 : mission === 1;
const moneyContext = () => priceTurn() && (level === 3 || turn === 1);
const hintExample = () => level === 3 ? example3(mission, budget) : level === 2 ? example2(mission, turn, selected, tx) : example(mission, turn, selected);
const bgm = new Audio(asset(A + 'audio/music/bgm_canteen.ogg'));
bgm.loop = true;
const effects = { click: 'sfx_click.ogg', food: 'sfx_food_select.ogg', place: 'sfx_food_place.ogg', correct: 'sfx_correct.ogg', retry: 'sfx_retry.mp3', victory: 'sfx_victory.mp3', unlock: 'sfx_unlock.mp3', payment: 'sfx_payment.ogg' };
function sound(k) { if (!settings.sfx)
    return; const a = new Audio(asset(A + 'audio/sfx/' + effects[k])); a.volume = settings.sfx; a.play().catch(() => { }); }
function music() { bgm.volume = recording ? 0 : speechActive ? settings.music * .12 : settings.music; if (settings.music)
    bgm.play().catch(() => { });
else
    bgm.pause(); }
function notice(s) { const el = document.querySelector('#notice'); el.textContent = s; el.style.display = 'block'; clearTimeout(noticeTimer); noticeTimer = window.setTimeout(() => el.style.display = 'none', 4200); }
function read(key) { try {
    return localStorage.getItem(key);
}
catch {
    storageOK = false;
    return null;
} }
function write(key, v) { try {
    localStorage.setItem(key, JSON.stringify(v));
}
catch {
    storageOK = false;
    notice('Progress cannot be saved on this device.');
} }
function key(l) { return (onlineStudent ? 'cq:class:' + onlineStudent.code + ':' : '') + (l === 1 ? 'cq:v4:' : l === 2 ? 'cq:v052:l2:' : 'cq:v06:l3:') + id; }
function getProgress(l) { try {
    const q = JSON.parse(read(key(l)) || 'null');
    if (q?.version === 1 && q.id === id && q.best && q.practice && Array.isArray(q.history) && Array.isArray(q.attempts))
        return { ...q, level: l };
}
catch { } return empty(id, l); }
function save() { write(key(level), p); }
function load(name) { id = name; level = 1; p = getProgress(1); reportRun = p.runId; if (!onlineStudent)
    write('cq:last', id); }
function switchLevel(l) { if (l > 1 && !getProgress(l - 1).unlocked) {
    notice(`Pass Level ${l - 1} with spoken responses first.`);
    return false;
} if (level !== l) {
    level = l;
    p = getProgress(l);
    reportRun = p.runId;
    activeRun = false;
} return true; }
try {
    settings = { ...settings, ...JSON.parse(read('cq:settings') || '{}') };
    const last = JSON.parse(read('cq:last') || '"Guest"');
    if (typeof last === 'string')
        load(last);
}
catch { }
function resize() { const s = Math.min(innerWidth / 1280, innerHeight / 720); stage.style.transform = `scale(${s})`; }
window.addEventListener('resize', resize);
resize();
let aiEnabled = false, aiAvailable = false, checkingAI = false;
classroomAvailable = location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1';
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
function haltVoice() { voiceToken++; speechActive = false; if (activeVoice) {
    const a = activeVoice;
    activeVoice = null;
    a.onplaying = a.onended = a.onerror = null;
    a.pause();
} if ('speechSynthesis' in window)
    window.speechSynthesis.cancel(); expression = 'idle'; music(); if (screen === 'game')
    world(); }
let micRequested = false, micStopping = false, micTimer = 0, micStopTimer = 0, micBase = '', micCurrent = '', micEmptyEnds = 0;
function stopMic() { micRequested = false; micStopping = false; clearTimeout(micTimer); clearTimeout(micStopTimer); if (recognition) {
    const r = recognition;
    recognition = null;
    try {
        r.abort();
    }
    catch { }
} recording = false; music(); }
function updateTranscript() { const raw = [micBase, micCurrent].filter(Boolean).join(' ').trim(); rawSpeech = raw; input = normalizeMoney(raw, moneyContext()); if (raw)
    mode = 'spoken'; const e = document.querySelector('#transcript'); if (e)
    e.value = input; }
function finishMic() { micRequested = false; micStopping = false; clearTimeout(micTimer); clearTimeout(micStopTimer); recognition = null; recording = false; music(); render(); }
function beginRecognition() {
    if (!micRequested || screen !== 'game')
        return;
    const r = new SR();
    recognition = r;
    micCurrent = '';
    r.lang = 'en-MY';
    r.interimResults = true;
    r.continuous = true;
    r.maxAlternatives = 3;
    r.onstart = () => { if (recognition !== r)
        return; recording = true; music(); };
    r.onresult = (e) => { if (recognition !== r)
        return; micCurrent = Array.from(e.results).map((x) => x[0].transcript).join(' ').trim(); if (micCurrent)
        micEmptyEnds = 0; updateTranscript(); };
    r.onerror = (e) => { if (recognition !== r)
        return; if (e.error === 'no-speech' && !micStopping)
        return; if (e.error === 'aborted' && micStopping)
        return; micRequested = false; notice(e.error === 'not-allowed' ? 'Microphone permission denied. Enable it in browser settings or use typed practice.' : `Speech unavailable (${e.error}). Press Start speaking to retry.`); try {
        r.abort();
    }
    catch { } finishMic(); };
    r.onend = () => { if (recognition !== r)
        return; updateTranscript(); if (micCurrent) {
        micBase = [micBase, micCurrent].filter(Boolean).join(' ');
        micEmptyEnds = 0;
    }
    else
        micEmptyEnds++; micCurrent = ''; recognition = null; if (micRequested && !micStopping) {
        micTimer = window.setTimeout(beginRecognition, Math.min(1000, 180 + micEmptyEnds * 150));
        return;
    } finishMic(); };
    try {
        r.start();
    }
    catch {
        notice('Unable to start microphone. Press Start speaking to try again.');
        finishMic();
    }
}
function requestMicStop() { micRequested = false; micStopping = true; clearTimeout(micTimer); const r = recognition; if (!r) {
    finishMic();
    return;
} render(); try {
    r.stop();
}
catch {
    try {
        r.abort();
    }
    catch { }
    finishMic();
    return;
} micStopTimer = window.setTimeout(() => { if (recognition !== r)
    return; updateTranscript(); try {
    r.abort();
}
catch { } finishMic(); }, 3000); }
// Recordings are preferred for Fara; dynamic student examples intentionally use browser TTS.
function speak(text, kind = 'fara', clip = kind === 'fara' ? recordedVoice(text) : undefined) {
    if (recording || micRequested)
        return;
    haltVoice();
    if (settings.voice <= 0)
        return;
    const tok = ++voiceToken;
    const rest = feedback ? (feedback.valid ? 'happy' : 'encouraging') : 'idle';
    const begin = () => { if (tok !== voiceToken)
        return; speechActive = true; expression = 'talking'; music(); if (screen === 'game')
        world(); };
    const finish = () => { if (tok !== voiceToken)
        return; activeVoice = null; speechActive = false; expression = rest; music(); if (screen === 'game')
        world(); };
    const tts = () => { if (tok !== voiceToken)
        return; if (!text || !('speechSynthesis' in window)) {
        finish();
        if (text)
            notice('Voice unavailable. Read the dialogue on screen.');
        return;
    } try {
        const u = new SpeechSynthesisUtterance(moneySpeech(text));
        u.lang = 'en-GB';
        u.rate = .89;
        u.volume = settings.voice;
        const vs = speechSynthesis.getVoices().filter(v => /^en/i.test(v.lang));
        const voice = vs.find(v => /female|samantha|zira|jenny|aria|sonia|hazel|serena|karen|moira|libby/i.test(v.name)) || vs.find(v => v.lang === 'en-GB') || vs[0];
        if (voice)
            u.voice = voice;
        u.onstart = begin;
        u.onend = u.onerror = finish;
        speechSynthesis.speak(u);
    }
    catch {
        finish();
    } };
    if (!clip) {
        tts();
        return;
    }
    const a = new Audio(asset(A + 'audio/voice/' + clip + '.mp3'));
    activeVoice = a;
    a.volume = settings.voice;
    let failed = false;
    const fallback = () => { if (failed || tok !== voiceToken || activeVoice !== a)
        return; failed = true; a.onplaying = a.onended = a.onerror = null; a.pause(); activeVoice = null; tts(); };
    a.onplaying = begin;
    a.onended = finish;
    a.onerror = fallback;
    try {
        a.play().catch(fallback);
    }
    catch {
        fallback();
    }
}
function dialogue() { if (level === 3) {
    return [`Your friend wants to save money. Which is cheaper: the ${budget.originalFood.name} or the ${budget.cheaper.name}?`, `Your friend has ${rm(budget.budget)} for lunch. Can you confirm the budget?`, `The original meal costs ${rm(budget.originalFood.price + budget.originalDrink.price)}. Your friend only has ${rm(budget.budget)}. What can they buy instead?`, `How would you change the order?`, `What should your friend buy for lunch?`, `Why is that a good choice?`][mission];
} if (level === 2) {
    if (mission === 0)
        return turn === 0 ? 'What would you like to know?' : `The ${selected.name} ${selected.id === 'fried_noodles' ? 'cost' : 'costs'} ${rm(selected.price)}. Can you confirm the price?`;
    if (mission === 1)
        return 'What would you like to eat and drink?';
    if (mission === 2)
        return 'Your order is ready.';
    if (mission === 3)
        return `That will be ${rm(totalCost(tx))}.`;
    return turn === 0 ? 'You have paid. What would you like to ask me?' : `Here is your change: ${rm(changeDue(tx))}.`;
} if (mission === 0)
    return 'Hello! How are you today?'; if (mission === 1)
    return turn === 0 ? 'What would you like to know?' : `The ${selected.name} ${selected.id === 'fried_noodles' ? 'cost' : 'costs'} ${rm(selected.price)}. Can you confirm the price?`; if (mission === 2)
    return 'What would you like to eat?'; return 'What would you like to drink?'; }
function instruction() { if (level === 3)
    return ['Compare the two food prices in a complete sentence.', 'Check the budget you heard with a question.', 'Choose a food and drink within RM5, then explain your solution.', 'Ask politely to change the order to your affordable meal.', 'Recommend the selected meal to your friend using “should”.', 'Explain why the meal is a good choice using “because”.'][mission]; if (level === 2)
    return [turn === 0 ? 'Choose an item and ask its price.' : 'Confirm the price you heard.', 'Choose one food and one drink, then order both politely.', 'Ask Fara for the total price.', 'Place your RM10 note, then say a complete payment expression.', turn === 0 ? 'Ask for change politely or confirm the correct amount in a full sentence.' : 'Collect the change and thank Fara with a fuller polite expression.'][mission]; return ['Greet Fara and say how you feel.', turn === 0 ? 'Choose a food or drink and ask its price.' : 'Check that you heard the correct price.', 'Select a food and order it politely.', 'Select a drink and order it politely.'][mission]; }
const spr = (file, x, y, w, h, extra = {}) => ({ key: file, file, x, y, w, h, ...extra });
function world() { stage.classList.toggle('reduced', settings.reduced); if (screen === 'game') {
    const a = [spr('characters/fara_' + expression, 456, 205, 350, 525, { idle: expression === 'idle' }), spr('environment/display_occlusion', 0, 0, 1280, 720), spr('environment/serving_tray', 810, 451, 420, 103)];
    const f = menu.find(i => i.id === foodOnTray), d = menu.find(i => i.id === drinkOnTray);
    if (f)
        a.push(spr(f.file, 865, 438, 145, 105, { arrive: level === 1 }));
    if (d)
        a.push(spr(d.file, 1040, 438, 110, 100, { arrive: level === 1 }));
    if (level === 3 && mission >= 4)
        a.splice(1, 0, spr('characters/student_boy', 704, 246, 218, 327));
    if (level === 2 && mission >= 3)
        a.push(spr('environment/cash_register', 792, 386, 126, 112));
    draw('backgrounds/canteen_gameplay_background', a, settings.reduced);
}
else if (screen === 'map')
    draw('backgrounds/level_map_background', [], settings.reduced);
else if (screen === 'home' || screen === 'profile' || screen === 'how' || screen === 'settings')
    draw('backgrounds/main_menu_background', [spr('characters/fara_idle', 122, 186, 350, 510, { idle: true })], settings.reduced);
else
    draw('backgrounds/canteen_gameplay_background', [], settings.reduced); }
function hud(label, more = '') { return `<header class="hud">${img('branding/canteen_quest_logo', 'hud-logo', 'Canteen Quest')}<div class="hud-main"><div><small>LEVEL ${level} · ${names[level - 1].toUpperCase()}</small><strong>${label}</strong></div>${more}</div>${ib('home', 'Home', 'home')}${ib('gear', 'Settings', 'settings')}</header>`; }
function go(s) { if (screen === 'classroom' && s !== 'classroom') issuedKey = ''; if (screen === 'teacher' && s !== 'teacher' && cloudView)
    restoreOfflineRows(); if (s === 'teacher' && !cloudView)
    issuedKey = ''; stopMic(); haltVoice(); modal.hidden = true; screen = s; render(); }
function render() {
    world();
    if (screen === 'home') {
        ui.innerHTML = `<section class="mainmenu">${img('branding/canteen_quest_logo', 'logo', 'Canteen Quest')}<div class="tag">Play. Speak. Learn. Improve.</div>${button('PLAY', 'play', 'play')}${button('HOW TO PLAY', 'how', 'gold')}${button('SETTINGS', 'settings', 'brown')}${button('LEARNING REPORT', 'overall', 'purple')}${button('TEACHER PORTAL', 'teacher', 'gold')}</section><div class="footer">Levels 1–3 prototype · V0.9.1 · Recorded Fara voice · ${esc(engineName())} · ${storageOK ? 'Local progress' : 'Saving unavailable'}</div>`;
        return;
    }
    if (screen === 'teacher') {
        renderTeacher();
        return;
    }
    if (screen === 'classroom') {
        renderClassroom();
        return;
    }
    if (screen === 'profile') {
        ui.innerHTML = `${hud('Student profile')}<section class="panel center profile ${classroomAvailable ? 'online-profile' : ''}"><h1>Welcome to Canteen Quest!</h1><p>Use a school-assigned student ID, not your real name.</p><label class="field">Student ID<input id="student" maxlength="24" placeholder="e.g. CQ001" value="${id === 'Guest' ? '' : esc(id)}" autocomplete="off"></label>${classroomAvailable ? `<div class="class-join"><h2>Join your classroom</h2><div class="teacher-controls"><label>Class code<input id="class-code" maxlength="10" autocomplete="off"></label><label>Personal PIN<input id="class-key" type="password" inputmode="numeric" maxlength="12" autocomplete="current-password" placeholder="12-digit PIN"></label></div><label class="consent-line"><input id="class-auto" type="checkbox"> Send my assessed report to my teacher automatically after each level.</label><p class="muted">Your teacher receives scores and response text, not audio. Join only with school approval. You can also submit manually.</p>${button('Join classroom', 'class-join', 'gold', classBusy)}</div>` : ''}<p class="muted">Offline progress stays on this browser. Export and share it privately.</p><div class="row">${button('Offline play', 'join')}${button('Guest play', 'guest', 'purple')}${onlineStudent ? button('Leave classroom', 'class-leave', 'brown small') : ''}</div></section>`;
        return;
    }
    if (screen === 'map') {
        const one = getProgress(1), two = getProgress(2), three = getProgress(3);
        ui.innerHTML = `<div class="hud">${ib('home', 'Home', 'home')}<div class="hud-chip">${esc(id)}<small>${onlineStudent ? 'CLASS ' + esc(onlineStudent.code) : 'LOCAL PROFILE'}</small></div><div style="flex:1"></div><div class="hud-chip">${totalCoins()}<small>REWARD COINS</small></div>${ib('gear', 'Settings', 'settings')}</div><div class="map-title">${img('branding/canteen_quest_logo')}<div class="title-ribbon">Canteen Adventure</div></div>${[1, 2, 3].map((n, i) => { const open = n === 1 || n === 2 && one.unlocked || n === 3 && two.unlocked; return `<section class="map-node" style="left:${[220, 640, 1080][i]}px"><button data-action="${'start' + n}" ${open ? '' : 'disabled'} aria-label="${open ? 'Play Level ' + n : 'Level ' + n + ' locked'}">${img('ui/level_node')}<span>${open ? n : 'LOCKED'}</span></button><strong>${['First Day at the Canteen', 'The Lunch Challenge', 'Smart Spender'][i]}</strong><small>${n === 1 ? (one.unlocked ? 'Passed · Replay anytime' : '4 missions · 40 marks') : n === 2 ? (one.unlocked ? (two.unlocked ? 'Passed · Replay anytime' : '5 missions · 50 marks') : 'Pass Level 1 to unlock') : two.unlocked ? (three.unlocked ? 'Passed · Replay anytime' : '6 missions · 60 marks') : 'Pass Level 2 to unlock'}</small></section>`; }).join('')}<div class="map-bottom">${activeRun ? button('Resume', 'resume', 'gold small') : ''}${button('Level 1 report', 'report1', 'purple small')}${one.unlocked ? button('Level 2 report', 'report2', 'purple small') : ''}${two.unlocked ? button('Level 3 report', 'report3', 'purple small') : ''}${button('Overall report', 'overall', 'gold small')}${button(onlineStudent ? 'Leave classroom' : 'Switch profile', onlineStudent ? 'class-leave' : 'play', 'brown small')}</div>`;
        return;
    }
    if (screen === 'game') {
        const available = mission === 2 ? menu.filter(i => i.type === 'food') : mission === 3 ? menu.filter(i => i.type === 'drink') : menu.filter(i => i.type === 'food');
        const list = level === 3 || level === 2 ? menu : mission === 0 ? menu.filter(i => i.type === 'food') : mission === 1 ? menu : available;
        const s = assessment(p).final;
        ui.innerHTML = `<header class="hud">${img('branding/canteen_quest_logo', 'hud-logo', 'Canteen Quest')}<div class="hud-main"><div><small>MISSION ${mission + 1} OF ${missionCount()} · LEVEL ${level}</small><strong>${missionTitles()[mission]}${turnCount(level, mission) === 2 ? ' · ' + (turn + 1) + '/2' : ''}</strong></div><div style="flex:1"></div><div class="dots">${missionTitles().map((_, i) => `<i class="dot ${run[i] ? 'done' : i === mission ? 'now' : ''}"></i>`).join('')}</div></div><div class="hud-chip">${s.count ? s.score + '/' + missionCount() * 10 : '—'}<small>SPOKEN SCORE</small></div><div class="hud-chip">${totalCoins()}<small>COINS</small></div>${ib('pause', 'Pause', 'pause')}${ib('home', 'Home', 'home')}</header><section class="food-rack" style="${list.length > 4 ? 'grid-template-columns:repeat(2,1fr)' : ''}"><div class="rack-label">${level >= 2 ? 'Canteen menu' : mission === 3 ? 'Drink menu' : mission === 1 ? 'Canteen menu' : 'Food menu'}</div>${list.map(i => `<button class="foodcard ${(level === 3 ? (mission === 0 ? [budget.originalFood.id, budget.cheaper.id].includes(i.id) : mission >= 2 ? [budget.food.id, budget.drink.id].includes(i.id) : false) : level === 2 ? mission === 1 ? [tx.food.id, tx.drink.id].includes(i.id) : mission === 0 && selected.id === i.id : selected.id === i.id && mission !== 0) ? 'selected' : ''}" style="${list.length > 4 ? 'height:78px' : ''}" data-item="${i.id}" ${(level === 3 ? mission !== 2 : level === 2 ? mission > 1 || turn === 1 : mission === 0 || turn === 1) || recording || feedback ? 'disabled' : ''} aria-pressed="${selected.id === i.id}">${img(i.file, '', i.name)}<div><b>${esc(i.name.replace(/\b\w/g, x => x.toUpperCase()))}</b><small>${rm(i.price)}</small></div></button>`).join('')}</section><div class="speechbubble"><small>Fara says</small>${esc(dialogue())}</div><section class="panel rightpanel"><h3>Your task</h3><p>${esc(instruction())}</p><div class="muted">${level === 3 ? (mission === 0 ? `<b>${esc(budget.cheaper.name)}: ${rm(budget.cheaper.price)}</b><br>${esc(budget.originalFood.name)}: ${rm(budget.originalFood.price)}` : mission === 1 ? 'Listen carefully to the amount.' : `<div class="budget-status"><b>Budget: ${rm(budget.budget)}</b><br>${esc(budget.food.name)} + ${esc(budget.drink.name)}<br>Meal total: <b>${rm(budgetTotal(budget))}</b><br><strong class="${affordable(budget) ? 'green' : 'overbudget'}">${affordable(budget) ? 'Within budget · ' + rm(budget.budget - budgetTotal(budget)) + ' left' : 'Over budget by ' + rm(budgetTotal(budget) - budget.budget)}</strong></div>`) : level === 2 ? (mission === 0 ? `Selected: <b>${esc(selected.name)}</b>` : mission === 1 ? `Meal: ${esc(tx.food.name)} + ${esc(tx.drink.name)}` : mission === 2 ? 'Your meal is ready.' : mission === 3 ? `Total: ${rm(totalCost(tx))}` : `Paid: ${rm(tx.tender)} · Change: ${rm(changeDue(tx))}`) : mission === 0 ? 'Listen to Fara, then answer.' : `Selected: <b>${esc(selected.name)}</b> · ${rm(selected.price)}`}</div><p class="muted">${moneyContext() ? 'Listen again if needed.' : 'Speak in your own words.'}</p>${button('Listen again', 'listen', 'purple small', recording)}${button('Hint', 'hint', 'gold small')}${level === 2 && mission === 3 ? `<div class="cash-actions"><button class="money-note" data-action="tender" draggable="${!recording && !tx.tender && !feedback}" ${recording || tx.tender || feedback ? 'disabled' : ''}>${img('money/money_rm10')}<span>${tx.tender ? 'RM10 placed' : 'Place RM10'}</span></button><small>Wallet: ${rm(tx.tender ? 0 : 1000)}<br><span class="cash-drop" data-cash-drop>Drop note here</span></small></div>` : level === 2 && mission === 4 && turn === 1 ? `<div class="cash-actions">${button(tx.collected ? 'Change collected' : `Collect ${rm(changeDue(tx))}`, 'collect', 'green small', tx.collected || recording)}</div>` : ''}</section><div class="tray-label">Your tray · ${[foodOnTray, drinkOnTray].filter(Boolean).length} item(s)</div><section class="controlbar"><div><h3>Speak to Fara</h3><p class="micstatus ${recording ? 'recording' : ''}">${recording ? (micStopping ? 'Finishing your transcript…' : 'Listening… tap Stop when finished.') : mode === 'typed' ? 'Microphone or typed practice' : mode === 'edited' ? 'Edited speech transcript · confirm accuracy' : 'Speech captured · check your transcript'}</p><div class="row">${button(recording ? (micStopping ? 'Finishing…' : '■ Stop speaking') : 'Start speaking', 'mic', recording ? 'red' : '', micStopping)}${button('Type practice', 'type', 'blue', recording)}${button('My report', 'report', 'brown small')}</div>${showHint ? `<p class="hinttext">Try: ${esc(hintExample())}</p>` : `<p class="muted">${SR ? 'Use the microphone for speaking evidence.' : 'Speech recognition unavailable on this browser. Typed practice is available.'}</p>`}</div><div><h3><label for="transcript">Your response</label></h3><input id="transcript" value="${esc(input)}" placeholder="Your transcript appears here…" ${recording ? 'disabled' : ''} autocomplete="off" maxlength="300"><div class="row" style="margin-top:7px">${button('Check response', 'check', '', recording || !input.trim())}${button('Clear', 'clear', 'brown small', recording)}<span class="muted">${mode === 'typed' ? 'Practice only · not speaking evidence' : 'Confirm the words you actually said.'}</span></div></div></section>`;
        return;
    }
    if (screen === 'settings') {
        ui.innerHTML = `${hud('Settings')}<section class="panel center profile settings"><h1>Settings</h1>${['music', 'sfx', 'voice'].map(k => `<label>${{ music: 'Music volume', sfx: 'Sound effects', voice: 'Fara voice' }[k]}<input data-setting="${k}" type="range" min="0" max="1" step=".05" value="${settings[k]}"></label>`).join('')}<label>Reduced motion <input data-setting="reduced" type="checkbox" ${settings.reduced ? 'checked' : ''}></label><p class="muted">Speech recognition: ${SR ? 'available on this browser (permission and network may be required)' : 'not available'}.</p><div class="row">${button('Test voice', 'voice-test', 'blue')}${button('Back', 'back-settings', 'brown')}</div><p class="muted">Fara uses recorded dialogue. Example answers use the browser voice. No paid voice API is needed.</p></section>`;
        return;
    }
    if (screen === 'how') {
        ui.innerHTML = `${hud('How to play')}<section class="panel center profile"><h1>How to play</h1><p><b>1. Listen</b> to Fara’s question.</p><p><b>2. Select</b> an item when asked.</p><p><b>3. Speak</b> in English. Press Stop speaking when finished, then check your transcript before submitting.</p><p><b>4. Improve</b> using feedback and retry if needed.</p><p class="muted">Complete 15 missions over three levels. Pass each level with at least 70% and the required speaking evidence to continue. Typed practice does not unlock levels. Browser speech may be processed by the browser provider; use only with school approval.</p>${button('Start playing', 'play')}</section>`;
        return;
    }
    if (screen === 'overall') {
        renderOverall();
        return;
    }
    if (screen === 'report') {
        renderReport();
        return;
    }
}
function renderReport() {
    const s = assessment(p, reportRun), stars = Array.from({ length: 3 }, (_, i) => img('effects/star_' + (i < s.stars ? 'gold' : 'empty'))).join('');
    const rub = ['Grammar', 'Sentence structure', 'Vocabulary', 'Relevance', 'Functional expression', 'Task completion'];
    const metric = (n) => n.count ? `${n.score}/${n.count * 10}` : '—';
    const ms = (n) => n === null ? '—' : `${n}/10`;
    const pct = (earned, max) => max ? `${Number((100 * earned / max).toFixed(1))}%` : 'Not assessed';
    const rubricBars = (rows) => rub.map((n, i) => { const r = rows[i]; return `<b>${n}: ${r.max ? `${r.earned}/${r.max} (${pct(r.earned, r.max)})` : 'Not assessed'}</b><div class="bar"><i style="width:${r.max ? 100 * r.earned / r.max : 0}%"></i></div>`; }).join('');
    const topics = Object.entries(s.categories).sort((a, b) => b[1] - a[1]);
    const suggestion = topics.length ? `Focus on ${topics.slice(0, 3).map(([k]) => k.toLowerCase()).join(', ')}. Review the examples and try saying the corrected sentences again.` : s.spoken.length ? 'No errors were detected by the limited checks. Keep practising with your own words.' : 'Complete spoken missions to receive feedback.';
    const attemptDetails = (a, i) => { const f = a.eval; return `<details><summary>${missionTitles()[a.mission]}${turnCount(level, a.mission) === 2 ? ' · Turn ' + (a.turn + 1) : ''} · ${f.score}/10 · ${f.mode === 'typed' ? 'Typed practice' : f.mode === 'edited' ? 'Edited speech' : 'Speech'} · ${a.accepted ? 'Accepted' : f.valid ? 'Not accepted' : 'Retry needed'}</summary><p><b>Response:</b> ${esc(f.text)}</p>${a.rawTranscript && a.rawTranscript.trim() !== f.text.trim() ? `<p><b>Original speech transcript:</b> ${esc(a.rawTranscript)}</p><p class="muted">Currency formatting or transcript editing is not a grammar penalty by itself.</p>` : ''}<p><b>Suggested sentence:</b> ${esc(f.correction)}</p><p><b>Feedback:</b> ${esc(f.note)}</p><p class="muted">Assessment: ${f.method === 'ai-assisted' ? 'AI-assisted' : 'Local rules'}</p>${a.budgetChallenge && a.mission >= 2 ? `<p class="muted">Budget: ${rm(a.budgetChallenge.budget)} · ${esc(a.budgetChallenge.food.replaceAll('_', ' '))} + ${esc(a.budgetChallenge.drink.replaceAll('_', ' '))} · Total ${rm(a.budgetChallenge.total)}</p>` : ''}${a.transaction && a.mission >= 1 ? `<p class="muted">Meal: ${esc(a.transaction.food.replaceAll("_", " "))} + ${esc(a.transaction.drink.replaceAll("_", " "))} · Total ${rm(a.transaction.total)}${a.mission >= 3 ? ` · Tender ${rm(a.transaction.tender)}${a.transaction.change !== null ? ` · Change ${rm(a.transaction.change)}` : ""}` : ""}</p>` : ""}<p class="muted">${rub.map((n, j) => `${n} ${f.rubric[j]}/${[2, 2, 1, 2, 1, 2][j]}`).join(' · ')}</p></details>`; };
    ui.innerHTML = `${hud('Learning report')}<section class="panel report"><div class="row between"><h1>Level ${level} · Learning Report</h1><span class="muted">Student ID: ${esc(id)} · Local prototype</span></div>
 <div class="row between report-session"><b>${reportRun ? `Playthrough ${reportRun} of ${p.runId}` : 'No playthrough yet'}</b><div class="row no-print">${button('Previous', 'older-run', 'brown small', reportRun <= 1)}${button('Latest', 'newer-run', 'brown small', reportRun >= p.runId)}</div></div>
 <div class="scorecards"><div class="report-stat"><small>FIRST ATTEMPT</small><strong>${metric(s.first)}</strong><span>${s.first.count}/${missionCount()} missions scored</span></div><div class="report-stat"><small>FINAL ACCEPTED</small><strong class="green">${metric(s.final)}</strong><span>${s.final.count}/${missionCount()} spoken missions completed</span></div><div class="report-stat"><small>LEARNING IMPROVEMENT</small><strong class="green">${s.pairedCount ? (s.delta > 0 ? '+' : '') + s.delta + ' marks' : '—'}</strong><span>${s.pairedCount ? `Across ${s.pairedCount} comparable missions` : 'Awaiting comparable results'}</span></div><div class="report-stat"><small>SPOKEN ATTEMPTS</small><strong>${s.spoken.length}</strong><span>${s.spokenRetries} retries · ${s.typed.length} typed checks</span></div></div>
 <div class="summary report-reward">${img('effects/trophy')}<div><b>${level === 3 ? (s.passed ? 'Level 3 passed · Canteen Quest complete!' : p.unlocked ? 'Level 3 passed in an earlier playthrough' : 'Level 3 not yet passed') : s.passed ? `Level ${level} passed · Level ${level + 1} eligible` : p.unlocked ? `Level ${level + 1} eligibility earned in an earlier playthrough` : `Level ${level + 1} not yet unlocked`}</b><p class="muted">Final accepted score of at least ${level === 3 ? "42/60" : level === 2 ? "35/50" : "28/40"} plus all required speaking tasks. ${level === 3 ? "Complete the affordable recommendation and reason." : `Level ${level + 1} is playable after passing.`}</p></div><div class="stars">${stars}</div></div>
 <h2>Mission scores</h2><table class="assessment-table"><thead><tr><th>Mission</th><th>First</th><th>Latest</th><th>Best*</th><th>Final</th><th>Spoken checks</th><th>Retries</th><th>Typed checks</th></tr></thead><tbody>${s.perMission.map(r => `<tr><td>${r.title}${r.turnsRequired === 2 ? ` <small>(${r.turnsAssessed}/2 spoken turns)</small>` : ''}</td><td>${ms(r.first)}</td><td>${ms(r.latest)}</td><td>${ms(r.best)}</td><td>${ms(r.final)}</td><td>${r.spokenAttempts}</td><td>${r.spokenRetries}</td><td>${r.typedAttempts}</td></tr>`).join('')}</tbody><tfoot><tr><th>Total</th><th>${metric(s.first)}</th><th>${metric(s.latest)}</th><th>${metric(s.best)}</th><th>${metric(s.final)}</th><th>${s.spoken.length}</th><th>${s.spokenRetries}</th><th>${s.typed.length}</th></tr></tfoot></table>
 <p class="muted">*Best combines the highest assessed score for each required turn; it is not the final accepted result. Multi-turn missions average their required turns without rounding away deductions. Missing spoken turns are unassessed (—), not zero. Scores exclude typed practice. Retries count extra spoken checks per turn.</p>
 <div class="report-grid"><section><h2>Learning evidence</h2><p>Checking understanding (2.3.1): <b>${s.clarification ? 'Evidence recorded' : 'Not yet evidenced'}</b></p><p>Polite ${level === 3 ? "order change request" : level === 2 ? "meal request" : "food and drink requests"}: <b>${s.courtesy}/${level >= 2 ? 1 : 2} with “please”</b></p><p>Giving advice (2.1.4): <b>${level === 3 ? (s.perMission[4].finalTurns.length && s.perMission[5].finalTurns.length ? 'Advice and reason evidenced' : 'Not yet evidenced') : `Not assessed in Level ${level}`}</b>.</p><p class="muted">Formative indicators only; not official mastery levels.</p><h2>Improvement by mission</h2><div class="chart-legend"><span>First attempt</span><span>Final accepted</span></div>${s.perMission.map(r => `<p><b>${r.title}</b></p><div class="comparebar"><i style="width:${(r.first ?? 0) * 10}%"></i><span>${ms(r.first)}</span></div><div class="comparebar final"><i style="width:${(r.final ?? 0) * 10}%"></i><span>${ms(r.final)}</span></div>`).join('')}</section>
 <section><h2>Language performance · final accepted score</h2><p><b>${metric(s.final)} · ${pct(s.final.score, s.final.count * 10)}</b></p>${rubricBars(s.finalRubric)}<p class="muted">These criterion marks add up to the final accepted score above. Each mission is worth 10 marks; its required turns share that weight equally. Only complete accepted spoken missions are included.</p><h2>Practice history · all spoken checks</h2><p class="muted">Diagnostic only: includes failed answers and retries. Each check has equal weight here; this is not the final score or unlock criterion.</p>${rubricBars(s.allChecksRubric)}<p class="muted">Off-task answers count as zero. Edited speech transcripts are labelled for teacher review.</p></section></div>
 <h2>Areas to improve</h2><p><b>${s.mistakes.length} of ${s.spoken.length} spoken checks with flagged errors</b> · ${s.recognition.length} with transcript adjustments or possible recognition variations (not automatically counted as language mistakes).</p>${topics.length ? `<div class="issue-tags">${topics.map(([k, v]) => `<span>${esc(k)} · ${v}</span>`).join('')}</div>` : ''}<p>${esc(suggestion)}</p>
 <h2>Responses & corrections</h2><p class="muted">All checked answers in this playthrough, including zero-mark answers, corrections and retries. Expand any response to review the rubric.</p>${s.attempts.length ? s.attempts.map(attemptDetails).join('') : '<p>No submitted responses yet.</p>'}
 <div class="row no-print" style="margin-top:17px">${button('Print / Save PDF', 'print', 'blue')}${button('Export report', 'export', 'purple')}${button('Share report', 'share', 'gold')}${onlineStudent ? button('Submit to teacher', 'class-submit', 'play', classBusy) : ''}${button('Level map', 'map', 'brown')}${level < 3 && p.unlocked ? button('Next level', 'start' + (level + 1), 'gold') : ''}${button('Overall report', 'overall', 'purple')}${button('Play / Replay', 'start')}${activeRun ? button('Resume', 'resume', 'gold') : ''}</div><p class="muted">The export includes all saved playthroughs. Local or AI-assisted checks are formative; teacher review recommended. Export the JSON for the Teacher Portal. ${onlineStudent ? 'You are connected to a classroom. Submit to your teacher or export a private copy.' : 'Share only with an authorised teacher. Online submission requires joining a classroom.'}</p></section>`;
}
function overallData() { const rows = [1, 2, 3].map(l => { const q = getProgress(l), a = assessment(q); return { level: l, title: names[l - 1], max: levelTitles(l).length * 10, runId: q.runId, passedEver: q.unlocked, passed: a.passed, first: a.first, final: a.final, retries: a.spokenRetries, checks: a.spoken.length, typed: a.typed.length, rubric: a.finalRubric, allChecks: a.allChecksRubric, clarification: a.clarification, courtesy: a.courtesy, advice: l === 3 && !!a.perMission[4]?.finalTurns.length && !!a.perMission[5]?.finalTurns.length, categories: a.categories }; }); const sum = (key) => ({ score: rows.reduce((n, r) => n + r[key].score, 0), count: rows.reduce((n, r) => n + r[key].count, 0) }); return { rows, first: sum('first'), final: sum('final'), rubric: [0, 1, 2, 3, 4, 5].map(i => ({ earned: rows.reduce((n, r) => n + r.rubric[i].earned, 0), max: rows.reduce((n, r) => n + r.rubric[i].max, 0) })), complete: rows.every(r => r.final.count * 10 === r.max), passed: rows.every(r => r.passed), checks: rows.reduce((n, r) => n + r.checks, 0), retries: rows.reduce((n, r) => n + r.retries, 0) }; }
function renderOverall() { const d = overallData(), labels = ['Grammar', 'Sentence structure', 'Vocabulary', 'Relevance', 'Functional expression', 'Task completion']; const metric = (a) => a.count ? `${a.score}/${a.count * 10}` : 'Not assessed'; const pct = d.final.count ? `${Number((d.final.score / (d.final.count * 10) * 100).toFixed(1))}% of assessed marks` : 'No spoken results'; const topics = {}; d.rows.forEach(r => Object.entries(r.categories).forEach(([k, v]) => topics[k] = (topics[k] || 0) + v)); const top = Object.entries(topics).sort((a, b) => b[1] - a[1]); ui.innerHTML = `${hud('Overall learning report')}<section class="panel report"><div class="row between"><h1>Canteen Quest · Overall Learning Report</h1><span class="muted">Student ID: ${esc(id)} · Local prototype</span></div><p class="muted">Latest playthrough of each level. Older attempts remain in each level report. Missing missions are not treated as zero.</p><div class="scorecards"><div class="report-stat"><small>FIRST ATTEMPT</small><strong>${metric(d.first)}</strong><span>${d.first.count}/15 missions assessed</span></div><div class="report-stat"><small>FINAL ACCEPTED</small><strong class="green">${metric(d.final)}</strong><span>${pct} · ${d.final.count}/15 missions</span></div><div class="report-stat"><small>LEVELS PASSED</small><strong>${d.rows.filter(r => r.passedEver).length}/3</strong><span>${d.passed ? 'All latest playthroughs passed' : 'Includes previously earned eligibility'}</span></div><div class="report-stat"><small>SPOKEN CHECKS</small><strong>${d.checks}</strong><span>${d.retries} retries</span></div></div><div class="summary report-reward">${img('effects/trophy')}<div><b>${d.passed ? 'Congratulations! All three levels passed.' : d.complete ? 'All missions assessed · review passing requirements.' : 'Your adventure is still in progress.'}</b><p class="muted">Full game: 150 marks. Each level requires at least 70% and required spoken evidence.</p></div></div><h2>Level results</h2><table><thead><tr><th>Level</th><th>First</th><th>Final</th><th>Completion</th><th>Latest result</th></tr></thead><tbody>${d.rows.map(r => `<tr><td>${r.level} · ${r.title}</td><td>${metric(r.first)}</td><td>${metric(r.final)}</td><td>${r.final.count}/${r.max / 10} missions</td><td>${r.passed ? 'Passed' : r.final.count ? 'In progress / retry' : 'Not assessed'}</td></tr>`).join('')}</tbody></table><div class="report-grid"><section><h2>Language performance · final accepted</h2>${d.rubric.map((r, i) => `<b>${labels[i]}: ${r.max ? `${r.earned}/${r.max} (${Number((100 * r.earned / r.max).toFixed(1))}%)` : 'Not assessed'}</b><div class="bar"><i style="width:${r.max ? 100 * r.earned / r.max : 0}%"></i></div>`).join('')}<p class="muted">Criterion marks add up to the final accepted score. Unassessed missions are excluded from the denominator.</p></section><section><h2>Learning evidence</h2><p>Checking understanding (2.3.1): <b>${d.rows.some(r => r.clarification) ? 'Evidence recorded' : 'Not yet evidenced'}</b></p><p>Giving advice and reasons (2.1.4): <b>${d.rows[2].advice ? 'Evidence recorded' : 'Not yet evidenced'}</b></p><p>Polite requests with “please”: <b>${d.rows.reduce((n, r) => n + r.courtesy, 0)}/4 target requests</b></p><h2>Areas to improve</h2>${top.length ? `<div class="issue-tags">${top.map(([k, v]) => `<span>${esc(k)} · ${v}</span>`).join('')}</div><p>Review these errors and practise the suggested expressions in your individual reports.</p>` : '<p>No flagged errors in the latest assessed attempts.</p>'}<p class="muted">Formative evidence, not official mastery levels. Teacher review recommended.</p></section></div><h2>Review individual reports</h2><div class="row no-print">${button('Level 1 report', 'report1', 'purple')}${button('Level 2 report', 'report2', 'purple', !getProgress(1).unlocked)}${button('Level 3 report', 'report3', 'purple', !getProgress(2).unlocked)}</div><div class="row no-print" style="margin-top:17px">${button('Print / Save PDF', 'print', 'blue')}${button('Export all reports', 'export', 'purple')}${button('Share report', 'share', 'gold')}${onlineStudent ? button('Submit to teacher', 'class-submit', 'play', classBusy) : ''}${button('Level map', 'map', 'brown')}</div><p class="muted">JSON export includes every stored playthrough and response. Teachers can import the JSON in the Teacher Portal. ${onlineStudent ? 'You are connected to a classroom. Submit to your teacher or export a private copy.' : 'Share only with an authorised teacher. Online submission requires joining a classroom.'}</p></section>`; }
function start() { if (level > 1 && !getProgress(level - 1).unlocked) {
    go('map');
    return;
} tx = defaultTransaction(); budget = newChallenge(p.runId % 2); beginRun(p); reportRun = p.runId; pendingAttempt = null; rawSpeech = ''; save(); mission = 0; turn = 0; selected = menu[1]; turns = []; input = ''; mode = 'typed'; feedback = null; showHint = false; foodOnTray = null; drinkOnTray = null; run = {}; attemptItem = null; activeRun = true; go('game'); speak(dialogue()); }
function finishLevel() { activeRun = false; go('report'); sound('victory'); if (assessment(p).passed)
    speak('', 'fara', completionVoice(level)); if (onlineStudent?.auto)
    void submitClassReport(false); }
function nextMission() { if (mission === missionCount() - 1) {
    finishLevel();
    return;
} mission++; turn = 0; turns = []; input = ''; mode = 'typed'; feedback = null; showHint = false; attemptItem = null; selected = level === 1 && mission === 3 ? menu[4] : menu[1]; render(); speak(dialogue()); }
function syncInput() { const e = document.querySelector('#transcript'); if (e)
    input = e.value; }
function feedbackDialog(f) { modal.hidden = false; modal.innerHTML = `<div class="modal-screen"><section class="panel dialog" role="dialog" aria-modal="true" aria-label="Practice feedback"><div class="title-ribbon">${f.valid ? (f.score === 10 ? 'Excellent!' : f.score >= 9 ? 'Good work!' : 'Keep improving!') : 'Let’s try again'}</div><div class="row between" style="margin-top:12px"><div><h2>Language feedback</h2><span class="muted">${f.method === 'ai-assisted' ? 'AI-assisted language review' : 'Local practice checks'} · ${f.mode === 'typed' ? 'Typed practice' : 'Speech transcript'}</span></div><div class="score ${f.score === 0 ? 'zero' : ''}">${f.score}/10</div></div><div class="answer"><b>Your response:</b> ${esc(f.text)}</div><div class="answer ${f.valid ? 'good' : 'bad'}"><b>${f.valid && f.errors.length === 0 && !f.recognitionNotes?.length ? 'Recognised response' : 'Suggested sentence'}:</b> ${esc(f.correction)}</div><p>${esc(f.note)}</p>${f.valid && f.errors.length ? `<p class="muted">Review the correction before speaking again.</p>` : ''}<div class="rubric">${['Grammar', 'Structure', 'Vocabulary', 'Relevance', 'Expression', 'Completion'].map((n, i) => `<div><b>${n}</b><br>${f.rubric[i]}/${[2, 2, 1, 2, 1, 2][i]}</div>`).join('')}</div><div class="row">${button('Retry', 'retry', 'red')}${button('Listen to example', 'example', 'purple')}${button('Continue', 'accept', '', !f.valid)}</div><p class="muted">${turnCount(level, mission) === 2 ? 'This is turn feedback. Both turns count as one mission.' : 'Every checked response is saved. Continue accepts this response. Typing is practice only.'}</p></section></div>`; modal.querySelector('button')?.focus(); }
async function check() { syncInput(); if (!input.trim() || recording || feedback || checkingAI)
    return; input = normalizeMoney(input, moneyContext()); const transcript = document.querySelector('#transcript'); if (transcript)
    transcript.value = input; haltVoice(); attemptItem = attemptItem ?? selected; feedback = level === 3 ? evaluate3(mission, input, budget, mode) : level === 2 ? evaluate2(mission, turn, input, attemptItem, tx, mode) : evaluate(mission, turn, input, attemptItem, mode); if (aiEnabled && aiAvailable && feedback.valid) {
    checkingAI = true;
    const base = feedback;
    modal.hidden = false;
    modal.innerHTML = '<div class="modal-screen"><section class="panel dialog"><h2>Reviewing your English…</h2><p>Checking grammar and sentence structure. Local feedback is available if the service is unavailable.</p></section></div>';
    try {
        const response = await fetch('/api/assess', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: base.text.slice(0, 500), task: instruction().slice(0, 300), example: hintExample().slice(0, 300), rubric: base.rubric, recognitionNotes: base.recognitionNotes ?? [] }), signal: AbortSignal.timeout(15000) });
        if (!response.ok)
            throw new Error('AI unavailable');
        feedback = refineAssessment(base, await response.json());
    }
    catch {
        feedback = { ...base, method: 'local' };
        notice('AI review unavailable. Local assessment used.');
    }
    finally {
        checkingAI = false;
    }
}
else
    feedback.method = 'local'; pendingAttempt = logAttempt(p, mission, turn, feedback, mode === 'typed' ? undefined : rawSpeech); if (level === 3)
    pendingAttempt.budgetChallenge = { food: budget.food.id, drink: budget.drink.id, total: budgetTotal(budget), budget: budget.budget, originalTotal: budget.originalFood.price + budget.originalDrink.price }; if (level === 2)
    pendingAttempt.transaction = { food: tx.food.id, drink: tx.drink.id, total: totalCost(tx), tender: tx.tender, paid: tx.paid, collected: tx.collected, change: tx.paid ? changeDue(tx) : null }; save(); expression = feedback.valid ? 'happy' : 'encouraging'; world(); sound(feedback.valid ? 'correct' : 'retry'); feedbackDialog(feedback); speak('', 'fara', feedbackVoice(feedback.valid, feedback.score)); }
function accept() { if (!feedback?.valid)
    return; if (pendingAttempt)
    acceptAttempt(pendingAttempt); pendingAttempt = null; save(); turns.push(feedback); feedback = null; modal.hidden = true; if (turnCount(level, mission) === 2 && turn === 0) {
    turn = 1;
    selected = attemptItem;
    input = '';
    mode = 'typed';
    showHint = false;
    expression = 'idle';
    render();
    speak(dialogue());
    return;
} const r = result(mission, turns, level); record(p, r); if (assessment(p).passed)
    p.unlocked = true; save(); run[mission] = true; if (level === 3) {
    if (mission === 3) {
        foodOnTray = budget.food.id;
        drinkOnTray = budget.drink.id;
        sound('place');
    }
    nextMission();
    return;
} if (level === 2) {
    if (mission === 1) {
        foodOnTray = tx.food.id;
        drinkOnTray = tx.drink.id;
        sound('place');
    }
    if (mission === 3) {
        tx.paid = true;
        sound('payment');
    }
    nextMission();
    return;
} if (mission === 2) {
    foodOnTray = attemptItem.id;
    sound('place');
} if (mission === 3) {
    drinkOnTray = attemptItem.id;
    sound('place');
    world();
    setTimeout(() => { if (screen === 'game' && level === 1 && mission === 3) {
        finishLevel();
    } }, 600);
    return;
} nextMission(); }
function mic() { if (recording || micRequested || recognition) {
    requestMicStop();
    return;
} if (!SR) {
    notice('Speech recognition is unavailable. Use Chrome or Edge with microphone permission, or try typed practice.');
    return;
} if (!read('cq:mic-consent')) {
    if (!confirm('Speech recognition may send your voice to your browser’s speech provider. Use only with school approval. Continue?'))
        return;
    write('cq:mic-consent', true);
} haltVoice(); micRequested = true; micStopping = false; micBase = ''; micCurrent = ''; micEmptyEnds = 0; rawSpeech = ''; input = ''; mode = 'typed'; recording = true; music(); render(); beginRecognition(); }
function reportPayload() { return { format: 'Canteen Quest local report v7 (all three levels, exact rubric marks)', level, student: id, generated: new Date().toISOString(), view: screen === 'overall' ? 'overall' : 'level', selectedSession: assessment(p, reportRun), allSessions: Array.from({ length: p.runId }, (_, i) => assessment(p, i + 1)), levels: [1, 2, 3].map(l => { const q = getProgress(l); return { level: l, passed: q.unlocked, sessions: Array.from({ length: q.runId }, (_, i) => assessment(q, i + 1)) }; }), earnedLevel2Eligibility: getProgress(1).unlocked, earnedLevel3Eligibility: getProgress(2).unlocked, allLevelsPassed: [1, 2, 3].every(l => getProgress(l).unlocked), overall: overallData(), coins: totalCoins(), disclaimer: 'Local or AI-assisted feedback; teacher review recommended. Reports are student-exported and not independently authenticated.' }; }
function download() { const payload = reportPayload(); const b = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }); const u = URL.createObjectURL(b); const a = document.createElement('a'); a.href = u; a.download = `canteen-quest-${id.replace(/[^a-zA-Z0-9_-]/g, '_')}-report.json`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 2000); }
async function shareReport() { const name = `canteen-quest-${id.replace(/[^a-zA-Z0-9_-]/g, '_')}-report.json`; const f = new File([JSON.stringify(reportPayload(), null, 2)], name, { type: 'application/json' }); if (navigator.share && navigator.canShare?.({ files: [f] })) {
    try {
        await navigator.share({ title: 'Canteen Quest Learning Report', files: [f] });
    }
    catch (e) {
        if (e.name !== 'AbortError')
            notice('Sharing unavailable. Use Export report instead.');
    }
}
else {
    download();
    notice('File sharing is not supported here. Attach the exported report to your teacher’s message.');
} }
let prev = 'home';
ui.addEventListener('input', e => { const target = e.target; if (target.id === 'transcript') {
    input = target.value;
    if (mode === 'spoken')
        mode = 'edited';
    const b = ui.querySelector('[data-action="check"]');
    if (b)
        b.disabled = !input.trim() || recording;
    const status = ui.querySelector('.micstatus');
    if (status)
        status.textContent = mode === 'typed' ? 'Typed practice · not speaking evidence' : 'Edited speech transcript · confirm accuracy';
} if (target.dataset.setting) {
    const k = target.dataset.setting;
    settings[k] = k === 'reduced' ? target.checked : Number(target.value);
    write('cq:settings', settings);
    if (k === 'voice' && activeVoice)
        activeVoice.volume = settings.voice;
    if (k === 'voice' && settings.voice === 0)
        haltVoice();
    music();
    stage.classList.toggle('reduced', settings.reduced);
} });
function action(a) { if (checkingAI || classBusy)
    return; if (a.startsWith('class-')) {
    void classroomAction(a);
    return;
} if (a.startsWith('teacher-')) {
    teacherAction(a);
    return;
} sound('click'); music(); switch (a) {
    case 'home':
        go('home');
        break;
    case 'teacher':
        go('teacher');
        break;
    case 'play':
        go('profile');
        break;
    case 'guest':
        if (onlineStudent) {
            notice('Leave your classroom before switching profiles.');
            return;
        }
        load('Guest');
        activeRun = false;
        go('map');
        break;
    case 'join': {
        if (onlineStudent) {
            notice('Leave your classroom before switching profiles.');
            return;
        }
        const name = (document.querySelector('#student')?.value || '').trim();
        if (!/^[a-zA-Z0-9_-]{1,24}$/.test(name)) {
            notice('Enter a student ID using letters, numbers, hyphens or underscores.');
            return;
        }
        load(name);
        activeRun = false;
        go('map');
        break;
    }
    case 'map':
        go('map');
        break;
    case 'start':
        start();
        break;
    case 'start1':
        if (switchLevel(1))
            start();
        break;
    case 'start2':
        if (switchLevel(2))
            start();
        break;
    case 'start3':
        if (switchLevel(3))
            start();
        break;
    case 'report1':
        if (switchLevel(1))
            go('report');
        break;
    case 'report2':
        if (switchLevel(2))
            go('report');
        break;
    case 'report3':
        if (switchLevel(3))
            go('report');
        break;
    case 'overall':
        go('overall');
        break;
    case 'tender':
        if (level === 2 && mission === 3 && !tx.tender && !recording && !feedback) {
            tx.tender = 1000;
            sound('payment');
            render();
        }
        break;
    case 'collect':
        if (level === 2 && mission === 4 && turn === 1 && tx.paid && !tx.collected && !recording && !feedback) {
            tx.collected = true;
            sound('payment');
            render();
        }
        break;
    case 'report':
        reportRun = p.runId;
        go('report');
        break;
    case 'resume':
        go('game');
        speak(dialogue());
        break;
    case 'how':
        go('how');
        break;
    case 'settings':
        prev = screen;
        go('settings');
        break;
    case 'back-settings':
        go(prev);
        break;
    case 'voice-test':
        speak('Welcome to Canteen Quest!');
        break;
    case 'listen':
        speak(dialogue());
        break;
    case 'hint':
        syncInput();
        showHint = !showHint;
        render();
        break;
    case 'mic':
        mic();
        break;
    case 'type':
        stopMic();
        haltVoice();
        mode = 'typed';
        render();
        document.querySelector('#transcript')?.focus();
        break;
    case 'clear':
        input = '';
        mode = 'typed';
        render();
        break;
    case 'check':
        check();
        break;
    case 'retry':
        pendingAttempt = null;
        feedback = null;
        if (turn === 0)
            attemptItem = null;
        input = '';
        mode = 'typed';
        expression = 'idle';
        modal.hidden = true;
        haltVoice();
        render();
        break;
    case 'example':
        speak(feedback?.correction || hintExample(), 'example');
        break;
    case 'accept':
        accept();
        break;
    case 'pause':
        stopMic();
        haltVoice();
        bgm.pause();
        modal.hidden = false;
        modal.innerHTML = `<div class="modal-screen"><section class="panel dialog" role="dialog"><h2>Game paused</h2><p>Your accepted mission results are saved.</p><div class="row">${button('Resume', 'unpause')}${button('Level map', 'map', 'brown')}${button('Report', 'report', 'purple')}</div></section></div>`;
        break;
    case 'unpause':
        modal.hidden = true;
        music();
        break;
    case 'older-run':
        reportRun = Math.max(1, reportRun - 1);
        renderReport();
        break;
    case 'newer-run':
        reportRun = p.runId;
        renderReport();
        break;
    case 'print':
        ui.querySelectorAll('details').forEach(d => d.open = true);
        window.print();
        break;
    case 'export':
        download();
        break;
    case 'share':
        void shareReport();
        break;
} }
function click(e) { const b = e.target.closest('button'); if (!b || b.disabled || checkingAI)
    return; if (b.dataset.item && screen === 'game' && !recording && !feedback && turn === 0) {
    const item = menu.find(i => i.id === b.dataset.item);
    if (item) {
        if (level === 3) {
            if (mission !== 2)
                return;
            if (item.type === 'food')
                budget.food = item;
            else
                budget.drink = item;
            input = '';
            mode = 'typed';
            attemptItem = null;
            sound('food');
            render();
            return;
        }
        if (level === 2 && mission === 1) {
            if (item.type === 'food')
                tx.food = item;
            else
                tx.drink = item;
            input = '';
            mode = 'typed';
            attemptItem = null;
            sound('food');
            render();
            return;
        }
        if (level === 2 && mission !== 0)
            return;
        if (item.id !== selected.id) {
            input = '';
            mode = 'typed';
        }
        selected = item;
        attemptItem = null;
        sound('food');
        render();
    }
    return;
} if (b.dataset.action)
    action(b.dataset.action); }
ui.addEventListener('dragstart', e => { const b = e.target.closest('[data-action=tender]'); if (b && level === 2 && mission === 3 && !tx.tender && !recording)
    e.dataTransfer?.setData('text/plain', 'cq-rm10'); });
ui.addEventListener('dragover', e => { if (e.target.closest('[data-cash-drop]'))
    e.preventDefault(); });
ui.addEventListener('drop', e => { if (e.target.closest('[data-cash-drop]') && e.dataTransfer?.getData('text/plain') === 'cq-rm10') {
    e.preventDefault();
    action('tender');
} });
ui.addEventListener('click', click);
modal.addEventListener('click', click);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !modal.hidden && !feedback && !checkingAI) {
    modal.hidden = true;
    music();
} if (e.key === 'Enter' && screen === 'game' && document.activeElement?.id === 'transcript' && modal.hidden) {
    e.preventDefault();
    check();
} });
window.addEventListener('pagehide', () => { stopMic(); haltVoice(); bgm.pause(); });
render();
if (!window.__CQ_ASSETS)
    void initPhaser();
// Teacher Portal supports offline imports and authenticated classroom views.
let teacherRows = [], teacherGroup = 'Form 1', teacherFilter = 'All classes', teacherSearch = '', teacherSelected = -1;
function visibleTeacher() { return teacherRows.filter(r => (teacherFilter === 'All classes' || r.group === teacherFilter) && r.student.toLowerCase().includes(teacherSearch.toLowerCase())); }
function teacherAction(a) { if (cloudView && (a === 'teacher-import' || a === 'teacher-clear'))
    return; if (a === 'teacher-import') {
    ui.querySelector('#teacher-files')?.click();
    return;
} if (a === 'teacher-export') {
    const url = URL.createObjectURL(new Blob(['\ufeff' + teacherCSV(visibleTeacher())], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'canteen-quest-class-results.csv';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    return;
} if (a === 'teacher-clear') {
    if (!confirm('Clear all imported reports from this portal session? Original files will not be deleted.'))
        return;
    teacherRows = [];
    teacherSelected = -1;
    teacherFilter = 'All classes';
    renderTeacher();
    return;
} if (a === 'teacher-ai') {
    if (!aiAvailable) {
        notice('AI server is not configured. The free local assessment is available.');
        return;
    }
    if (aiEnabled) {
        aiEnabled = false;
    }
    else {
        if (!confirm('Enable external AI review for this browser session? Student answer text and task context may be sent to the configured model provider. Do not include personal information. Enable only with school approval.'))
            return;
        aiEnabled = true;
    }
    renderTeacher();
    return;
} if (a === 'teacher-close') {
    teacherSelected = -1;
    renderTeacher();
    return;
} if (a.startsWith('teacher-view-')) {
    teacherSelected = Number(a.slice(13));
    renderTeacher();
    ui.querySelector('#teacher-detail')?.scrollIntoView({ block: 'start' });
} }
function renderTeacher() {
    const rows = visibleTeacher(), summaries = rows.map(teacherSummary), complete = summaries.filter(s => s.count === 15), passed = summaries.filter(s => s.passed), mean = complete.length ? `${(100 * complete.reduce((n, s) => n + s.final, 0) / (150 * complete.length)).toFixed(1)}%` : '—';
    const labels = ['Grammar', 'Sentence structure', 'Vocabulary', 'Relevance', 'Functional expression', 'Task completion'];
    const issues = Object.create(null);
    for (const s of summaries)
        for (const l of s.latest)
            if (l)
                for (const [k, v] of Object.entries(l.categories))
                    issues[k] = (issues[k] || 0) + v;
    const detail = teacherRows[teacherSelected];
    const groups = [...new Set(teacherRows.map(r => r.group))].sort();
    ui.innerHTML = `${hud('Teacher Portal').replace(`LEVEL ${level} · ${names[level - 1].toUpperCase()}`, 'CLASSROOM ASSESSMENT')}<section class="panel report teacher-panel"><div class="row between"><div><h1>Teacher Portal</h1><p class="muted">${cloudView ? 'Online classroom · ' + esc(cloudView) : 'Local classroom review · Imported student reports only'}</p></div>${img('effects/trophy', 'teacher-trophy')}</div><div class="row no-print">${button(cloudView ? 'Back to classrooms' : 'Online classroom', 'class-open', 'gold')}${cloudView ? button('Refresh reports', 'class-refresh-' + cloudView, 'blue') : ''}</div><div class="teacher-ai"><b>Language assessment: ${aiEnabled ? 'AI-assisted review enabled' : 'Free local rules'}</b><p>${aiAvailable ? 'Optional model review is available on the configured server.' : 'No model server configured. No AI review requests are made.'} Teacher review remains necessary.</p>${button(aiEnabled ? 'Turn off AI review' : 'Enable AI review', 'teacher-ai', 'purple small', !aiAvailable)}</div>${cloudView ? '<p>Only reports submitted to this authorised classroom are displayed. Student-generated results require teacher review.</p>' : `<h2>Import student reports</h2><p>Ask students to export their JSON report from the game and send it privately. Select the class below, then import one or more files. Reports stay in this session only; refreshing clears imported copies. Student-exported data is not independently verified.</p><div class="teacher-controls"><label>Class name<input id="teacher-group" maxlength="60" value="${esc(teacherGroup)}"></label>${button('Import JSON reports', 'teacher-import', 'blue')}<input type="file" id="teacher-files" accept=".json,application/json" multiple hidden></div>`}<div class="teacher-controls"><label>Class filter<select id="teacher-filter"><option>All classes</option>${groups.map(g => `<option ${g === teacherFilter ? 'selected' : ''}>${esc(g)}</option>`).join('')}</select></label><label>Find student<input id="teacher-search" value="${esc(teacherSearch)}" placeholder="Student ID"></label>${button('Export CSV', 'teacher-export', 'purple', !rows.length)}${cloudView ? '' : button('Clear imports', 'teacher-clear', 'red', !teacherRows.length)}</div><div class="scorecards"><div class="report-stat"><small>STUDENTS</small><strong>${rows.length}</strong><span>${cloudView ? 'Submitted profiles' : 'Imported unique profiles'}</span></div><div class="report-stat"><small>COMPLETED</small><strong>${complete.length}</strong><span>15 spoken missions assessed</span></div><div class="report-stat"><small>ALL LEVELS PASSED</small><strong>${passed.length}</strong><span>Latest playthroughs</span></div><div class="report-stat"><small>CLASS AVERAGE</small><strong>${mean}</strong><span>Completed reports only</span></div></div><h2>Student results</h2>${rows.length ? `<table><thead><tr><th>Student ID</th><th>Class</th><th>Level 1</th><th>Level 2</th><th>Level 3</th><th>Final</th><th>Retries</th><th>Report</th></tr></thead><tbody>${rows.map((r, i) => { const a = summaries[i]; return `<tr><td>${esc(r.student)}</td><td>${esc(r.group)}</td>${a.latest.map(s => `<td>${s?.final.count ? `${s.final.score}/${s.final.count * 10}` : '—'}</td>`).join('')}<td>${a.count ? `${a.final}/${a.count * 10}` : '—'} <small>(${a.count}/15)</small></td><td>${a.retries}</td><td>${button('View', 'teacher-view-' + teacherRows.indexOf(r), 'brown small')}</td></tr>`; }).join('')}</tbody></table>` : `<p>${cloudView ? 'No submitted reports yet.' : 'No matching reports yet. Import student JSON files to see actual results.'}</p>`}<div class="report-grid"><section><h2>Class language performance</h2><p class="muted">Weighted by final assessed rubric marks; unassessed tasks excluded.</p>${labels.map((label, i) => { const e = summaries.reduce((n, s) => n + s.rubric[i].earned, 0), m = summaries.reduce((n, s) => n + s.rubric[i].max, 0); return `<b>${label}: ${m ? `${e}/${m} (${(100 * e / m).toFixed(1)}%)` : 'Not assessed'}</b><div class="bar"><i style="width:${m ? 100 * e / m : 0}%"></i></div>`; }).join('')}</section><section><h2>Common flagged errors</h2><p class="muted">Counts of error categories across latest spoken checks, including retries.</p>${Object.entries(issues).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([k, v]) => `<p>${esc(k)}: <b>${v}</b></p>`).join('') || '<p>No flagged errors in imported latest reports.</p>'}</section></div>${detail ? teacherDetail(detail) : ''}<p class="muted">${cloudView ? 'Authenticated classroom view. Sign out on shared devices. Reports are client-generated formative evidence, not independently verified.' : 'Offline portal: no sign-in is required. Use only on a trusted teacher device.'} Do not share identifiable pupil information.</p></section>`;
    ui.querySelector('#teacher-group')?.addEventListener('input', e => teacherGroup = e.target.value);
    ui.querySelector('#teacher-filter')?.addEventListener('change', e => { teacherFilter = e.target.value; teacherSelected = -1; renderTeacher(); });
    ui.querySelector('#teacher-search')?.addEventListener('change', e => { teacherSearch = e.target.value; teacherSelected = -1; renderTeacher(); });
    ui.querySelector('#teacher-files')?.addEventListener('change', async (e) => { const input = e.target; const group = teacherGroup.trim(); let ok = 0, fail = 0; for (const file of Array.from(input.files ?? [])) {
        try {
            if (file.size > 8 * 1024 * 1024)
                throw Error('File too large');
            const r = importReport(JSON.parse(await file.text()), group);
            const index = teacherRows.findIndex(x => x.group === r.group && x.student === r.student);
            if (index < 0) {
                teacherRows.push(r);
                ok++;
            }
            else if (Date.parse(r.generated) >= Date.parse(teacherRows[index].generated)) {
                teacherRows[index] = r;
                ok++;
            }
            else
                fail++;
        }
        catch {
            fail++;
        }
    } if (screen === 'teacher') {
        teacherFilter = 'All classes';
        teacherSelected = -1;
        renderTeacher();
        notice(`${ok} report(s) imported. ${fail ? `${fail} invalid, oversized or older report(s) skipped.` : ''}`);
    } });
}
function teacherDetail(r) { const a = teacherSummary(r); return `<section id="teacher-detail"><div class="row between"><h2>Student ${esc(r.student)} · ${esc(r.group)}</h2>${button('Close details', 'teacher-close', 'brown small')}</div><p>Final: ${a.final}/${a.count * 10} assessed marks · ${a.checks} spoken checks · ${a.retries} retries</p>${r.levels.map(l => `<h3>Level ${l.level} — ${names[l.level - 1]}</h3>${l.sessions.length ? l.sessions.map(s => `<details><summary>Playthrough ${s.runId} · First ${s.first.count ? s.first.score + '/' + s.first.count * 10 : '—'} · Final ${s.final.count ? s.final.score + '/' + s.final.count * 10 : '—'} · ${s.spokenRetries} retries</summary><p>Checking understanding: ${s.clarification ? 'Evidence recorded' : 'Not yet evidenced'}${l.level === 3 ? ` · Advice and reasons: ${s.perMission[4]?.finalTurns.length && s.perMission[5]?.finalTurns.length ? 'Evidence recorded' : 'Not yet evidenced'}` : ''}</p><table><thead><tr><th>Mission</th><th>First</th><th>Final</th></tr></thead><tbody>${s.perMission.map(m => `<tr><td>${esc(m.title)}</td><td>${m.first ?? '—'}</td><td>${m.final ?? '—'}</td></tr>`).join('')}</tbody></table>${s.attempts.map(t => `<details><summary>${esc(levelTitles(l.level)[t.mission])} · ${t.eval.score}/10 · ${t.eval.mode === 'typed' ? 'Typed practice' : t.eval.mode === 'edited' ? 'Edited speech' : 'Speech'} · ${t.accepted ? 'Accepted' : 'Not accepted'} · ${t.eval.method === 'ai-assisted' ? 'AI-assisted' : 'Local rules'}</summary><p><b>Response:</b> ${esc(t.eval.text)}</p><p><b>Suggested:</b> ${esc(t.eval.correction)}</p><p>${esc(t.eval.note)}</p><p class="muted">${t.eval.rubric.map((v, i) => `${['Grammar', 'Structure', 'Vocabulary', 'Relevance', 'Expression', 'Completion'][i]} ${v}/${[2, 2, 1, 2, 1, 2][i]}`).join(' · ')}</p></details>`).join('')}</details>`).join('') : '<p>Not assessed.</p>'}`).join('')}</section>`; }
function restoreOfflineRows() { if (cloudView) {
    teacherRows = localTeacherRows || [];
    localTeacherRows = null;
    cloudView = null;
    teacherSelected = -1;
    teacherFilter = 'All classes';
    teacherSearch = '';
} }
async function reloadClasses() { const x = await classroomAPI('classes'); classes = x.classes; }
function renderClassroom() { ui.innerHTML = `${hud('Online classroom')}<section class="panel report teacher-panel"><h1>Online Classroom</h1>${!classroomAvailable ? `<p>Open the HTTPS-hosted Canteen Quest website to use online classrooms.</p>${button('Offline Teacher Portal', 'teacher', 'brown')}` : !onlineTeacher ? `<p>Sign in using the teacher account created by your school administrator.</p><div class="teacher-controls"><label>Teacher email<input id="class-user" type="email" autocomplete="username" maxlength="254"></label><label>Password<input id="class-password" type="password" autocomplete="current-password" maxlength="128"></label>${button('Sign in', 'class-login', 'play', classBusy)}</div>${button('Offline Teacher Portal', 'teacher', 'brown')}` : `<div class="row between"><p>Signed in as <b>${esc(onlineTeacher)}</b></p>${button('Sign out', 'class-logout', 'brown', classBusy)}</div><h2>Create classroom</h2><div class="teacher-controls"><label>Class name<input id="class-name" maxlength="60" placeholder="Form 1 Amanah"></label>${button('Create class', 'class-create', 'gold', classBusy)}</div>${issuedKey ? `<div class="teacher-ai"><b>Registration results — PINs shown once</b><pre class="key-display" style="white-space:pre-wrap;overflow-wrap:anywhere;user-select:text">${esc(issuedKey)}</pre><p>Save successful PINs securely and share each PIN privately with its own student. Do not distribute this whole list to students. PIN reset is administrator-managed for now.</p>${button('Hide results', 'class-hide-key', 'brown small')}</div>` : ''}<h2>Your classrooms</h2>${classes.map(c => `<section class="class-card"><div class="row between"><div><h3>${esc(c.name)}</h3><p>Class code: <b>${esc(c.code)}</b> · ${c.students.length} enrolled</p></div>${button('View submitted reports', 'class-view-' + c.code, 'blue', classBusy)}</div><details><summary>Enrolled students</summary>${c.students.map(st => `<div class="roster-row"><b>${esc(st)}</b></div>`).join('') || '<p>No students enrolled.</p>'}<p>Enter 1–30 school-assigned student IDs, separated by spaces, commas or new lines.</p><label>Student IDs<textarea id="roster-${esc(c.code)}" rows="3" maxlength="1000" placeholder="CQ001, CQ002, CQ003" style="display:block;width:100%;box-sizing:border-box"></textarea></label>${button('Register students', 'class-roster-' + c.code, 'gold', classBusy)}<p>Ask your administrator to remove accounts, reset PINs or delete reports.</p></details></section>`).join('') || '<p>Create a class to begin.</p>'}<p class="muted">Use school-assigned IDs only. Reports are stored in Supabase. Teachers can register students. Account deletion and PIN reset are administrator-managed in this pilot. Delete records according to school policy. Sign out on shared devices. No automatic email is sent.</p>`}</section>`; }
async function submitClassReport(manual = true) { if (!onlineStudent || classBusy)
    return; if (manual && !confirm('Send your assessed scores, response text and feedback to the teacher of this classroom? No audio is sent.'))
    return; classBusy = true; const current = onlineStudent; try {
    const full = reportPayload();
    const x = await classroomAPI('submit', { format: full.format, student: full.student, generated: full.generated, levels: full.levels.map(l => ({ level: l.level, sessions: l.sessions.map(x => ({ runId: x.runId, attempts: x.attempts })) })) });
    notice('Report submitted to your teacher.');
}
catch (e) {
    notice('Report not submitted: ' + e.message + '. Export a copy or try again.');
}
finally {
    classBusy = false;
    if (onlineStudent === current && (screen === 'report' || screen === 'overall'))
        render();
} }
async function classroomAction(a) {
    if (classBusy)
        return;
    if (a === 'class-submit') {
        await submitClassReport();
        return;
    }
    if (a === 'class-open') {
        if (onlineStudent) { notice('Leave your student classroom before teacher sign-in.'); return; }
        restoreOfflineRows();
        issuedKey = '';
        go('classroom');
        if (classroomAvailable && onlineTeacher) {
            try {
                await reloadClasses();
                if (screen === 'classroom')
                    render();
            }
            catch {
                await classroomAPI('logout');
                onlineTeacher = null;
                classes = [];
                if (screen === 'classroom')
                    render();
            }
        }
        return;
    }
    if (a === 'class-hide-key') {
        issuedKey = '';
        render();
        return;
    }
    const value = (id) => ui.querySelector('#' + id)?.value || '';
    // Capture fields before rendering; never persist credentials in browser storage.
    const u = value('class-user'), password = value('class-password'), name = value('class-name'), student = value('student').trim(), code = value('class-code').trim().toUpperCase(), access = value('class-key'), auto = ui.querySelector('#class-auto')?.checked === true;
    classBusy = true;
    try {
        if (a === 'class-login') {
            const x = await classroomAPI('login', { user: u, password });
            onlineTeacher = x.who;
            await reloadClasses();
            notice('Signed in.');
        }
        else if (a === 'class-logout') {
            await classroomAPI('logout', {});
            onlineTeacher = null;
            classes = [];
            issuedKey = '';
            aiEnabled = false;
            restoreOfflineRows();
            notice('Signed out.');
        }
        else if (a === 'class-create') {
            await classroomAPI('create', { name });
            await reloadClasses();
            notice('Classroom created.');
        }
        else if (a === 'class-join') {
            if (onlineTeacher) throw Error('Sign out of the Teacher Portal first');
            if (onlineStudent)
                throw Error('Leave your current classroom first');
            if (!/^[a-zA-Z0-9_-]{1,24}$/.test(student))
                throw Error('Enter your assigned student ID');
            if (!confirm('Join this classroom? Your teacher can receive assessed scores, response text and feedback. Use only with school approval.'))
                return;
            const x = await classroomAPI('join', { code, student, key: access });
            onlineStudent = { code: x.code, student: x.who, auto };
            load(x.who);
            activeRun = false;
            go('map');
            notice('Classroom joined.');
        }
        else if (a === 'class-leave') {
            if (!onlineStudent)
                return;
            if (!confirm('Leave this classroom and clear its locally saved progress from this device? Submitted reports remain with your teacher.'))
                return;
            await classroomAPI('student-logout', {});
            for (const l of [1, 2, 3])
                try {
                    localStorage.removeItem(key(l));
                }
                catch { }
            onlineStudent = null;
            load('Guest');
            activeRun = false;
            go('profile');
            notice('Classroom left.');
        }
        else if (a.startsWith('class-roster-')) {
            const c = a.slice(13);
            const students = value('roster-' + c).trim().split(/[\s,;]+/).filter(Boolean).map(s => s.toUpperCase());
            if (!students.length || students.length > 30 || students.some(s => !/^[A-Z0-9_-]{1,24}$/.test(s)) || new Set(students).size !== students.length)
                throw Error('Enter 1–30 unique student IDs using letters, numbers, hyphens or underscores.');
            if (!confirm('Register ' + students.length + ' student(s)? Save the new PINs securely before leaving this page.'))
                return;
            if (issuedKey && !confirm('Replace the previous registration results? Make sure you saved those PINs securely.'))
                return;
            const x = await classroomAPI('register-students', { code: c, students });
            const labels = { already_enrolled: 'Already enrolled; PIN not reissued', lookup_failed: 'Lookup failed', account_creation_failed: 'Account creation failed', enrolment_failed: 'Enrolment failed', admin_review_required: 'Administrator review required' };
            issuedKey = 'Class code: ' + c + '\n' + x.results.map(r => r.student_code + ': ' + (r.status === 'created' && /^\d{12}$/.test(r.pin || '') ? 'PIN ' + r.pin : (labels[r.status] || 'Check with administrator'))).join('\n');
            try { await reloadClasses(); } catch { notice('Registration results received; roster refresh failed. Save PINs before refreshing.'); }
            if (screen === 'classroom') render();
        }
        else if (a.startsWith('class-view-') || a.startsWith('class-refresh-')) {
            const c = a.startsWith('class-view-') ? a.slice(11) : a.slice(14);
            const x = await classroomAPI('reports', { code: c });
            if (!cloudView)
                localTeacherRows = teacherRows;
            cloudView = c;
            teacherRows = x.rows.map((r) => r.report);
            teacherSelected = -1;
            teacherFilter = 'All classes';
            teacherSearch = '';
            issuedKey = '';
            go('teacher');
            notice(x.invalid ? `${x.invalid} invalid report(s) skipped; review with administrator.` : 'Class reports loaded.');
        }
        else if (a.startsWith('class-delete-') || a.startsWith('class-remove-')) {
            const isDelete = a.startsWith('class-delete-'), rest = a.slice(13), c = rest.slice(0, 10), st = rest.slice(11);
            if (!confirm(isDelete ? 'Permanently delete this submitted report?' : 'Remove student, revoke access and permanently delete their submitted report?'))
                return;
            await classroomAPI(isDelete ? 'delete-report' : 'remove-student', { code: c, student: st });
            await reloadClasses();
            notice('Record removed.');
        }
    }
    catch (e) {
        notice(e.message);
        if (a === 'class-login') {
            await classroomAPI('logout');
            onlineTeacher = null;
            classes = [];
        }
    }
    finally {
        classBusy = false;
        if (['classroom', 'profile', 'teacher', 'map'].includes(screen))
            render();
    }
}
