import { assessment, empty, levelTitles, turnCount, rubricCaps } from './logic.js';
const str = (x, n = 1000) => typeof x === 'string' && x.length <= n;
export function importReport(raw, group) {
    const r = raw;
    if (!r || typeof r !== 'object' || !/^Canteen Quest local report v[67]\b/.test(r.format) || !str(r.student, 24) || !/^[a-zA-Z0-9_-]{1,24}$/.test(r.student) || !str(r.generated, 40) || !Number.isFinite(Date.parse(r.generated)) || !Array.isArray(r.levels) || r.levels.length !== 3)
        throw new Error('Choose a valid Canteen Quest V0.6 or V0.7 report JSON.');
    if (!group.trim() || group.length > 60)
        throw new Error('Enter a class name (up to 60 characters).');
    let count = 0;
    const levels = [1, 2, 3].map(level => {
        const entry = r.levels.find((l) => l?.level === level);
        if (!entry || !Array.isArray(entry.sessions) || entry.sessions.length > 100)
            throw new Error('Invalid level history.');
        const sessions = entry.sessions.map((s, index) => {
            if (!s || s.runId !== index + 1 || !Array.isArray(s.attempts) || s.attempts.length > 500)
                throw new Error('Invalid playthrough history.');
            const p = empty(r.student, level);
            p.runId = s.runId;
            p.attempts = s.attempts.map((a) => {
                if (++count > 3000 || !a || a.runId !== s.runId || !Number.isInteger(a.mission) || a.mission < 0 || a.mission >= levelTitles(level).length || !Number.isInteger(a.turn) || a.turn < 0 || a.turn >= turnCount(level, a.mission) || typeof a.accepted !== 'boolean' || !str(a.date, 40) || !Number.isFinite(Date.parse(a.date)))
                    throw new Error('Invalid response history.');
                const f = a.eval;
                if (!f || !['spoken', 'edited', 'typed'].includes(f.mode) || typeof f.valid !== 'boolean' || typeof f.courtesy !== 'boolean' || typeof f.clarification !== 'boolean' || !str(f.text) || !str(f.correction) || !str(f.note, 4000) || !Array.isArray(f.errors) || f.errors.length > 25 || !f.errors.every((e) => str(e, 500)) || !Array.isArray(f.rubric) || f.rubric.length !== 6 || !f.rubric.every((v, i) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= rubricCaps[i] && Number.isInteger(v)) || (!f.valid && f.rubric.some((v) => v !== 0)) || f.score !== f.rubric.reduce((n, v) => n + v, 0) || a.accepted && !f.valid)
                    throw new Error('Invalid assessment rubric.');
                const ev = { text: f.text, mode: f.mode, score: f.score, rubric: [...f.rubric], valid: f.valid, correction: f.correction, note: f.note, errors: [...f.errors], courtesy: f.courtesy, clarification: f.clarification, item: str(f.item, 100) ? f.item : null, recognitionNotes: Array.isArray(f.recognitionNotes) ? f.recognitionNotes.filter((v) => str(v, 500)).slice(0, 10) : [], method: f.method === 'ai-assisted' ? 'ai-assisted' : 'local' };
                return { runId: s.runId, mission: a.mission, turn: a.turn, date: a.date, accepted: a.accepted, eval: ev, ...(str(a.rawTranscript) ? { rawTranscript: a.rawTranscript } : {}) };
            });
            return assessment(p, s.runId);
        });
        return { level, sessions };
    });
    return { student: r.student, group: group.trim(), generated: r.generated, levels };
}
export function teacherSummary(r) { const latest = r.levels.map(l => l.sessions.at(-1)); const first = latest.reduce((n, s) => n + (s?.first.score ?? 0), 0), final = latest.reduce((n, s) => n + (s?.final.score ?? 0), 0), count = latest.reduce((n, s) => n + (s?.final.count ?? 0), 0); return { latest, first, final, count, passed: latest.every(s => s?.passed), checks: latest.reduce((n, s) => n + (s?.spoken.length ?? 0), 0), retries: latest.reduce((n, s) => n + (s?.spokenRetries ?? 0), 0), rubric: rubricCaps.map((_, i) => ({ earned: latest.reduce((n, s) => n + (s?.finalRubric[i].earned ?? 0), 0), max: latest.reduce((n, s) => n + (s?.finalRubric[i].max ?? 0), 0) })) }; }
export function teacherCSV(rows) { const cell = (s) => { let t = String(s ?? ''); if (/^[\s]*[=+\-@\t\r]/.test(t))
    t = "'" + t; return '"' + t.replaceAll('"', '""') + '"'; }; return [['Class', 'Student ID', 'Report date', 'Level 1 final', 'Level 2 final', 'Level 3 final', 'Final marks', 'Assessed maximum', 'Missions completed', 'Latest levels passed', 'Spoken checks', 'Retries'], ...rows.map(r => { const a = teacherSummary(r); return [r.group, r.student, r.generated, ...a.latest.map(s => s?.final.count ? `${s.final.score}/${s.final.count * 10}` : ''), a.final, a.count * 10, a.count, a.latest.filter(s => s?.passed).length, a.checks, a.retries]; })].map(a => a.map(cell).join(',')).join('\r\n'); }
