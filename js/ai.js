import { rubricCaps } from './logic.js';
// The local assessor owns transaction validity, required task evidence, and score limits.
// The optional model may identify further language issues, never erase local deductions.
export function refineAssessment(base, raw) {
    const x = raw;
    if (!base.valid || !x || typeof x !== 'object' || !Array.isArray(x.rubric) || x.rubric.length !== 6 || !x.rubric.every((v, i) => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= rubricCaps[i]) || typeof x.correction !== 'string' || !x.correction.trim() || x.correction.length > 400 || !Array.isArray(x.errors) || x.errors.length > 6 || !x.errors.every((v) => typeof v === 'string' && v.length > 0 && v.length <= 240))
        throw new Error('Invalid AI feedback');
    const rubric = base.rubric.map((n, i) => [0, 1, 2, 4].includes(i) ? Math.min(n, x.rubric[i]) : n);
    const deducted = rubric.some((n, i) => n < base.rubric[i]);
    if (deducted && !x.errors.length)
        throw new Error('Missing explanation');
    const errors = [...new Set([...base.errors, ...(deducted ? x.errors : [])])];
    return { ...base, method: 'ai-assisted', rubric, score: rubric.reduce((n, v) => n + v, 0), errors, correction: deducted ? x.correction : base.correction, note: [...(errors.length ? errors : [base.note]), ...(base.recognitionNotes ?? [])].join(' ') };
}
