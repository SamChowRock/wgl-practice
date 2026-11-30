import './load-rxjs.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const { Subject, NEVER, of, map } = globalThis.rxjs;
import { comboSkills, stages } from '../../game/harbor/campaign.js';
import { advance, difficulties, gates, voyageGates, initial, useSkill, voyageStates } from '../../game/harbor/game.js';
import { newLogbook, readLogbook, recordVoyage } from '../../game/harbor/save.js';
for (const difficulty of ['easy', 'normal', 'hard']) {
    test(difficulties[difficulty].name + '难度的十条航线都可通关并保存成绩', () => {
        const { duration } = difficulties[difficulty];
        let book = newLogbook();
        for (const [index, stage] of stages.entries()) {
            let s = advance(initial('rescue', index + 1, [], difficulty), { type: 'resume', now: 0 });
            const path = stage.route.map(event => ({ at: event.at, signal: false,
                lane: (event.kind === 'raft' ? event.lane : event.lane === 0 ? -1 : 0) }));
            path.push(...voyageGates(s).map(at => ({ at, signal: true, lane: 0 })));
            for (const step of path.sort((a, b) => a.at - b.at)) {
                s = advance(s, { type: 'helm', lane: step.lane, now: s.last + 1 });
                s = advance(s, { type: step.signal ? 'flash' : 'frame', now: step.at * duration });
            }
            s = advance(s, { type: 'frame', now: duration });
            assert.equal(s.phase, 'arrived', stage.name);
            assert.ok(s.delivered >= stage.goal, stage.name);
            book = readLogbook(JSON.stringify(recordVoyage(book, s)));
            assert.equal(book.best[index], s.score);
            assert.equal(book.voyage.difficulty, difficulty);
        }
        assert.equal(book.best.filter(n => n !== null).length, 10);
    });
}
test('清礁受冷却限制，加速跨过结束点按两段计时', () => {
    const base = initial('rescue');
    let s = advance(initial('rescue', 2, ['breaker', 'sailfish']), { type: 'resume', now: 0 });
    s = advance(s, { type: 'cast', skill: 'breaker', now: 100 });
    s = advance(s, { type: 'cast', skill: 'breaker', now: 200 });
    assert.deepEqual(s.cleared, [1]);
    s = advance(s, { type: 'cast', skill: 'sailfish', now: 300 });
    const saved = readLogbook(JSON.stringify(recordVoyage(newLogbook(), s))).voyage;
    assert.deepEqual([saved.phase, saved.learned, saved.cleared, saved.boostUntil, saved.readyAt], ['paused', s.learned, [1], 3900, s.readyAt]);
    let restored = advance(saved, { type: 'resume', now: 90000 });
    restored = advance(restored, { type: 'frame', now: 92500 });
    assert.equal(restored.elapsed, 4600); // 1800×2 + 700，再加存档前的 300。
    restored = advance(restored, { type: 'frame', now: 98000 });
    assert.equal(restored.groundings, 0);
    assert.deepEqual(readLogbook('{').voyage, base);
});
test('手挫要连续且限时，暂停前的半招不会传给恢复后的航程', () => {
    const keys = new Subject(), toggles = new Subject();
    let now = 0;
    const issued = [];
    const combos = comboSkills(keys, () => now);
    const sub = combos.subscribe(skill => issued.push(skill));
    function press(code, at) { now = at; keys.next(code); }
    press('ArrowDown', 0);
    press('ArrowRight', 500);
    press('KeyA', 801);
    press('ArrowDown', 820);
    press('ArrowRight', 850);
    press('KeyA', 900);
    press('ArrowLeft', 1000);
    press('ArrowRight', 1100);
    press('KeyA', 1200);
    assert.deepEqual(issued, ['breaker', 'sailfish']);
    sub.unsubscribe();
    let seen = initial('rescue', 2, ['breaker']);
    const run = voyageStates(of(seen), toggles, NEVER, NEVER, NEVER, () => now, NEVER, combos.pipe(map(skill => ({ type: 'cast', skill })))).subscribe(s => seen = s);
    press('ArrowDown', 1300);
    toggles.next();
    toggles.next();
    press('ArrowRight', 1350);
    press('KeyA', 1400);
    assert.deepEqual(seen.cleared, []);
    run.unsubscribe();
});
test('首次接人和单航交接三人分别自动授予技能', () => {
    let s = advance(initial('rescue'), { type: 'resume', now: 0 });
    assert.equal(useSkill(s, { type: 'cast', skill: 'breaker' }), s);
    for (const [pickup, gate, lane] of [[3375, 6750, -1], [11475, 14400, 1], [17550, 22500, -1]]) {
        s = advance(s, { type: 'helm', lane, now: pickup - 1000 });
        s = advance(s, { type: 'frame', now: pickup });
        assert.deepEqual(s.learned, ['breaker']);
        assert.equal(useSkill(s, { type: 'cast', skill: 'sailfish' }), s);
        s = advance(s, { type: 'helm', lane: 0, now: gate - 1000 });
        s = advance(s, { type: 'flash', now: gate });
        assert.deepEqual(s.learned, s.delivered === 3 ? ['breaker', 'sailfish'] : ['breaker']);
    }
    assert.equal(useSkill(s, { type: 'cast', skill: 'sailfish' }).cast?.skill, 'sailfish');
    assert.deepEqual(s.learned, readLogbook(JSON.stringify(recordVoyage(newLogbook(), s))).voyage.learned);
});
test('旧航海日志保留已有技能，并按当前航程或历史通关记录补发成就', () => {
    const book = newLogbook();
    book.voyage.learned = ['sailfish'];
    const read = () => readLogbook(JSON.stringify(book)).voyage.learned;
    assert.deepEqual(read(), ['sailfish']);
    book.voyage.aboard = 1;
    book.voyage.learned = [];
    assert.deepEqual(read(), ['breaker']);
    book.voyage = initial('rescue', 2);
    book.best[0] = 1000;
    assert.deepEqual(read(), ['breaker', 'sailfish']);
});
test('难度控制点灯窗口与船损上限，旧航海日志按普通难度续玩', () => {
    for (const difficulty of ['easy', 'normal', 'hard']) {
        const { duration, damageLimit } = difficulties[difficulty];
        const start = advance(initial('rescue', 1, [], difficulty), { type: 'resume', now: 0 });
        const early = advance(start, { type: 'flash', now: duration * gates[0] - 1150 });
        assert.equal(early.marks[0], difficulty === 'easy' ? 'lit' : 'miss');
        const ended = advance(start, { type: 'frame', now: duration });
        assert.equal(ended.phase, 'lost');
        assert.equal(ended.groundings + ended.marks.filter(m => m === 'miss').length, damageLimit);
    }
    const raw = newLogbook();
    const legacy = JSON.stringify(raw, (key, value) => key === 'difficulty' ? undefined : value);
    assert.equal(readLogbook(legacy).voyage.difficulty, 'normal');
});
