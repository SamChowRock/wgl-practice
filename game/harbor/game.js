import { waters } from './waters.js';
import { stages, fish, skillIds } from './campaign.js';
const { NEVER, concat, defer, distinctUntilChanged, map, merge, of, scan, startWith, switchMap, takeUntil, takeWhile } = globalThis.rxjs;
export const gates = waters[0].gates;
export function voyageGates(s) {
    return s.mode === 'rescue' ? waters[s.level - 1].gates : gates;
}
export const voyages = {
    rescue: { duration: 45000, window: 1100, perfect: 360, damageLimit: 3 },
    calm: { duration: 22500, window: 590, perfect: 195, damageLimit: 3 },
    swift: { duration: 15800, window: 365, perfect: 120, damageLimit: 3 },
};
export const difficulties = {
    easy: { name: '简单', duration: 54000, window: 1200, perfect: 460, damageLimit: 4 },
    normal: { name: '普通', ...voyages.rescue },
    hard: { name: '困难', duration: 36000, window: 650, perfect: 210, damageLimit: 2 },
};
export function voyageRules(s) {
    return s.mode === 'rescue' ? difficulties[s.difficulty] : voyages[s.mode];
}
export const laneNames = ['左舷', '中线', '右舷'];
export function damage(s) { return s.groundings + s.marks.filter(m => m === 'miss').length; }
export function initial(mode, level = 1, learned = [], difficulty = 'normal') {
    return { mode, difficulty, level, learned, cleared: [], readyAt: { breaker: 0, sailfish: 0 }, boostUntil: 0, cast: null, phase: 'idle', elapsed: 0, last: 0, marks: [], score: 0,
        lane: 0, turn: { at: 0, position: 0, velocity: 0 }, nextEncounter: 0, aboard: 0, delivered: 0, groundings: 0,
        message: '船头进入绿色光圈时点灯。', flashAt: -Infinity, feedbackAt: -Infinity };
}
// 临界阻尼转向，速度单位为航道宽度/秒。换目标时沿用当时的船位和横向速度。
export function steering(s, elapsed = s.elapsed) {
    const seconds = Math.max(0, elapsed - s.turn.at) / 1000;
    const rate = 4.5;
    const distance = s.turn.position - s.lane;
    const coefficient = s.turn.velocity + rate * distance;
    const decay = Math.exp(-rate * seconds);
    return {
        position: s.lane + (distance + coefficient * seconds) * decay,
        velocity: (s.turn.velocity - rate * coefficient * seconds) * decay,
    };
}
export function inLane(s, lane, elapsed = s.elapsed) {
    return Math.abs(steering(s, elapsed).position - lane) <= .32;
}
export function offset(s) {
    const gate = voyageGates(s)[s.marks.length];
    return gate === undefined ? Infinity : s.elapsed - gate * voyageRules(s).duration;
}
export function achievementCount(s, skill) {
    return skill === 'breaker' ? s.aboard + s.delivered : s.delivered;
}
export function awardSkills(s, previousDeliveries = 0) {
    if (s.mode !== 'rescue')
        return s;
    const earned = skillIds.filter(skill => !s.learned.includes(skill)
        && Math.max(previousDeliveries, achievementCount(s, skill)) >= fish[skill].goal);
    return earned.length ? { ...s, learned: [...s.learned, ...earned] } : s;
}
function mark(s, result, message) {
    const marks = [...s.marks, result];
    const lost = s.groundings + marks.filter(m => m === 'miss').length >= voyageRules(s).damageLimit;
    const landed = result === 'miss' ? 0 : s.aboard;
    return awardSkills({ ...s, marks, aboard: s.aboard - landed, delivered: s.delivered + landed, phase: lost ? 'lost' : s.phase,
        score: s.score + landed * 200 + (result === 'perfect' ? 150 : result === 'lit' ? 100 : 0), message: landed ? message + ' · 交接 ' + landed + ' 人' : message, feedbackAt: s.elapsed });
}
// 每次向前推进时依次结算经过的位置。低帧率下也不能跳过暗礁或重复接人。
function crossEncounter(s, event) {
    const next = { ...s, nextEncounter: s.nextEncounter + 1 };
    if (s.cleared.includes(s.nextEncounter) || !inLane(s, event.lane, event.at * voyageRules(s).duration))
        return next;
    if (event.kind === 'raft') {
        const full = s.aboard === 2;
        return awardSkills({ ...next, aboard: full ? 2 : s.aboard + 1, feedbackAt: s.elapsed,
            message: full ? '救援舱已满' : '接到一人 · 回中线点灯交接' });
    }
    return { ...next, groundings: s.groundings + 1, feedbackAt: s.elapsed,
        phase: damage(s) + 1 >= voyageRules(s).damageLimit ? 'lost' : 'sailing', message: '触礁 · 船损 +1' };
}
export function useSkill(s, command) {
    const { skill } = command;
    if (s.mode !== 'rescue' || s.phase !== 'sailing' || !s.learned.includes(skill) || s.elapsed < s.readyAt[skill])
        return s;
    const route = stages[s.level - 1].route;
    const target = skill === 'breaker'
        ? route.findIndex((event, i) => i >= s.nextEncounter && event.kind === 'reef' && !s.cleared.includes(i)) : -1;
    if (skill === 'breaker' && target < 0)
        return { ...s, message: '前方已无暗礁', feedbackAt: s.elapsed };
    return { ...s, cast: { skill, at: s.elapsed, target }, readyAt: { ...s.readyAt, [skill]: s.elapsed + fish[skill].cooldown },
        boostUntil: skill === 'sailfish' ? s.elapsed + 3600 : s.boostUntil,
        cleared: skill === 'breaker' ? [...s.cleared, target] : s.cleared,
        message: skill === 'breaker' ? '锤头鲨清除了前方暗礁' : '旗鱼领航 · 两倍航速', feedbackAt: s.elapsed };
}
export function advance(state, action) {
    if (action.type === 'resume')
        return { ...state, phase: 'sailing', last: action.now };
    if (state.phase !== 'sailing')
        return state;
    const rules = voyageRules(state);
    const delta = Math.max(0, action.now - state.last);
    const boosted = Math.min(delta, Math.max(0, state.boostUntil - state.elapsed) / 2);
    const elapsed = Math.min(rules.duration, state.elapsed + delta + boosted);
    let s = { ...state, last: action.now, elapsed };
    while (s.phase === 'sailing') {
        const event = s.mode === 'rescue' ? stages[s.level - 1].route[s.nextEncounter] : undefined;
        const crossing = event ? event.at * rules.duration : Infinity;
        const gate = voyageGates(s)[s.marks.length];
        const expiry = gate === undefined ? Infinity : gate * rules.duration + rules.window;
        if (event && crossing <= elapsed && crossing <= expiry) {
            s = crossEncounter(s, event);
        }
        else if (elapsed > expiry) {
            s = mark(s, 'miss', '错过航标');
        }
        else
            break;
    }
    if (s.phase === 'lost')
        return s;
    if (elapsed >= rules.duration)
        return { ...s, phase: 'arrived', message: '邮船已靠岸' };
    if (action.type === 'pause')
        return { ...s, phase: 'paused' };
    if (action.type === 'cast')
        return useSkill(s, action);
    if (action.type === 'helm') {
        if (s.mode !== 'rescue' || action.lane === s.lane)
            return s;
        return { ...s, lane: action.lane, turn: { at: elapsed, ...steering(s) } };
    }
    if (action.type !== 'flash' || s.marks.length === gates.length || elapsed - s.flashAt < 350)
        return s;
    if (!inLane(s, 0))
        return { ...s, message: '回到中线再点灯', feedbackAt: elapsed };
    const distance = Math.abs(offset(s));
    s = { ...s, flashAt: elapsed, feedbackAt: elapsed };
    if (distance > 1250)
        return { ...s, message: '航标还远，再等一等' };
    if (distance > rules.window)
        return mark(s, 'miss', '信号过早');
    return distance <= rules.perfect ? mark(s, 'perfect', '正中标心 +150') : mark(s, 'lit', '成功引航 +100');
}
// 每次开航拥有一套时钟和监听。暂停只替换输入分支，累计航程留在外层 scan 中。
export function voyageStates(start, toggle, hide, flash, frames, now, helm = NEVER, skills = NEVER, dock = NEVER) {
    return start.pipe(switchMap(seed => {
        const sailing = merge(
            toggle.pipe(map(() => 'toggle')),
            hide.pipe(map(() => 'pause'))
        ).pipe(
            scan((active, event) => event === 'toggle' ? !active : false, true),
            startWith(true),
            distinctUntilChanged()
        );
        const actions = merge(
            frames.pipe(map(() => ({ type: 'frame', now: now() }))),
            flash.pipe(map(() => ({ type: 'flash', now: now() }))),
            skills.pipe(map(command => ({ ...command, now: now() }))),
            helm.pipe(map(lane => ({ type: 'helm', lane, now: now() })))
        );
        return sailing.pipe(
            switchMap(active => active
                ? concat(defer(() => of({ type: 'resume', now: now() })), actions)
                : of({ type: 'pause', now: now() })),
            scan(advance, typeof seed === 'string' ? initial(seed) : seed),
            takeUntil(dock),
            takeWhile(s => s.phase !== 'arrived' && s.phase !== 'lost', true)
        );
    }));
}
