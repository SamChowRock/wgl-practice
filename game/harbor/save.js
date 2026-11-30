import { fish, stages } from './campaign.js';
import { awardSkills, difficulties, voyageRules, initial } from './game.js';
export function newLogbook() {
    return { version: 1, best: stages.map(() => null), voyage: initial('rescue') };
}
const finite = (value) => typeof value === 'number' && Number.isFinite(value);
const count = (n, max) => Number.isInteger(n) && n >= 0 && n <= max;
// 页面关闭时的 performance.now() 只属于旧页面。恢复后由 resume 设置新基准。
export function readLogbook(raw) {
    try {
        const data = JSON.parse(raw ?? 'null');
        if (!data || data.version !== 1 || !Array.isArray(data.best) || data.best.length !== stages.length
            || !data.best.every(n => n === null || (finite(n) && n >= 0)))
            return newLogbook();
        const s = { ...data.voyage, difficulty: data.voyage.difficulty ?? 'normal' };
        if (!Object.hasOwn(difficulties, s.difficulty))
            return newLogbook();
        if (s.mode !== 'rescue' || !count(s.level - 1, stages.length - 1))
            return newLogbook();
        const route = stages[s.level - 1].route;
        if (!['idle', 'paused', 'sailing', 'lost', 'arrived'].includes(s.phase)
            || !Array.isArray(s.learned) || !s.learned.every((k) => Object.hasOwn(fish, k))
            || !Array.isArray(s.marks) || s.marks.length > 5 || !s.marks.every(m => ['perfect', 'lit', 'miss'].includes(m))
            || !Array.isArray(s.cleared) || !s.cleared.every(i => count(i, route.length - 1))
            || !count(s.nextEncounter, route.length) || !count(s.aboard, 2) || !count(s.delivered, 10)
            || !count(s.groundings, voyageRules(s).damageLimit) || ![-1, 0, 1].includes(s.lane)
            || ![s.elapsed, s.turn.at, s.turn.position, s.turn.velocity, s.readyAt.breaker, s.readyAt.sailfish, s.boostUntil, s.score].every(finite)
            || s.elapsed < 0 || s.elapsed > voyageRules(s).duration || typeof s.message !== 'string')
            return newLogbook();
        // 短暂的鱼群动画可在读档时结束，已生效的清礁、航速及冷却保存在航程中。
        // 旧版通关分数也证明该次航程已完成本关最低交接人数。
        const previousDeliveries = Math.max(...data.best.map((score, i) => score === null ? 0 : stages[i].goal));
        return { ...data, voyage: { ...awardSkills(s, previousDeliveries), last: 0, cast: null, phase: s.phase === 'sailing' ? 'paused' : s.phase,
                flashAt: finite(s.flashAt) ? s.flashAt : -Infinity, feedbackAt: finite(s.feedbackAt) ? s.feedbackAt : -Infinity } };
    }
    catch {
        return newLogbook();
    }
}
export function recordVoyage(book, s) {
    if (s.mode !== 'rescue')
        return book;
    const best = [...book.best];
    if (s.phase === 'arrived' && s.delivered >= stages[s.level - 1].goal) {
        best[s.level - 1] = Math.max(best[s.level - 1] ?? 0, s.score);
    }
    return { version: 1, best, voyage: s };
}
