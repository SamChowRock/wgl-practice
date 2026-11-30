import './load-rxjs.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
const { NEVER } = globalThis.rxjs;
const { TestScheduler } = globalThis.rxjs.testing;
import { steering, advance, gates, initial, voyageStates, voyages } from '../../game/harbor/game.js';
const leave = () => advance(initial('calm'), { type: 'resume', now: 0 });
const first = gates[0] * voyages.calm.duration;
test('早到、有效灯区、标心、自动漏标的边界', () => {
    const flash = (now) => advance(leave(), { type: 'flash', now });
    assert.deepEqual(flash(200).marks, []);
    assert.deepEqual(flash(first - 700).marks, ['miss']);
    assert.equal(flash(first - voyages.calm.window).score, 100);
    assert.equal(flash(first + voyages.calm.perfect).score, 150);
    assert.deepEqual(flash(first + voyages.calm.window).marks, ['lit']);
    const late = flash(first + voyages.calm.window + 1);
    assert.deepEqual(late.marks, ['miss']);
    const hit = flash(first);
    assert.deepEqual(advance(hit, { type: 'flash', now: first + 50 }).marks, ['perfect']);
});
test('两种难度都可满分抵港，错过第三座时停止', () => {
    for (const mode of ['calm', 'swift']) {
        let s = advance(initial(mode), { type: 'resume', now: 0 });
        for (const gate of gates)
            s = advance(s, { type: 'flash', now: gate * voyages[mode].duration });
        s = advance(s, { type: 'frame', now: voyages[mode].duration });
        assert.equal(s.phase, 'arrived');
        assert.equal(s.score, 750);
    }
    const loss = advance(leave(), { type: 'frame', now: voyages.calm.duration });
    assert.deepEqual(loss.marks, ['miss', 'miss', 'miss']);
    assert.equal(loss.phase, 'lost');
    assert.equal(advance(loss, { type: 'flash', now: 26000 }), loss);
});
test('暂停和切到后台冻结航程，恢复后仅累计在场时间', () => {
    const t = new TestScheduler((a, b) => assert.deepEqual(a, b));
    t.run(({ hot, cold, expectSubscriptions, flush }) => {
        const frames = cold('--x----x');
        const states = [];
        const sub = voyageStates(hot('s', { s: 'calm' }), hot('----------p'), hot('----h-h'), hot('------f'), frames, () => t.now()).subscribe(s => states.push(s));
        t.schedule(() => sub.unsubscribe(), 16);
        expectSubscriptions(frames.subscriptions).toBe(['^---!', '----------^-----!']);
        flush();
        assert.deepEqual(states.map(s => [s.phase, s.elapsed]), [
            ['sailing', 0], ['sailing', 2], ['paused', 4], ['sailing', 4], ['sailing', 6],
        ]);
    });
});
test('重新启航撤掉旧时钟，迷航时发出最后一帧并清理', () => {
    const t = new TestScheduler((a, b) => assert.deepEqual(a, b));
    t.run(({ hot, cold, expectSubscriptions, flush }) => {
        const frames = cold('--x-----x');
        const states = [];
        voyageStates(hot('s---s', { s: 'calm' }), NEVER, NEVER, NEVER, frames, () => t.now() * 2000).subscribe(s => states.push(s));
        expectSubscriptions(frames.subscriptions).toBe(['^---!', '----^-------!']);
        flush();
        assert.equal(states.filter(s => s.elapsed === 0).length, 2);
        assert.equal(states.at(-1)?.phase, 'lost');
    });
});
test('救生圈按过线时的航道结算，船员在中线点灯后交接', () => {
    let s = advance(initial('rescue'), { type: 'resume', now: 0 });
    s = advance(s, { type: 'helm', lane: -1, now: 1000 });
    s = advance(s, { type: 'flash', now: 5800 });
    assert.deepEqual([s.aboard, s.marks, s.score], [1, [], 0]);
    s = advance(s, { type: 'helm', lane: 0, now: 5900 });
    s = advance(s, { type: 'flash', now: 6850 });
    assert.deepEqual([s.delivered, s.aboard, s.score], [1, 0, 350]);
    s = advance(s, { type: 'helm', lane: 1, now: 10000 });
    assert.equal(s.groundings, 1); // 换道前已在中线经过暗礁。
    s = advance(s, { type: 'frame', now: 12000 });
    assert.deepEqual([s.aboard, s.nextEncounter], [1, 3]);
});
test('静止不操舵，跨多个事件的长帧与逐帧结算相同的船损', () => {
    const base = advance(initial('rescue'), { type: 'resume', now: 0 });
    let smooth = base;
    for (let now = 0; now <= 45000; now += 100)
        smooth = advance(smooth, { type: 'frame', now });
    const jump = advance(base, { type: 'frame', now: 45000 });
    for (const s of [smooth, jump]) {
        assert.deepEqual([s.phase, s.groundings, s.marks, s.nextEncounter], ['lost', 1, ['miss', 'miss'], 3]);
    }
});
test('救援航线可满载交接并完成任务，最后一座航标后仍要避礁', () => {
    let s = advance(initial('rescue'), { type: 'resume', now: 0 });
    const helm = (lane, now) => { s = advance(s, { type: 'helm', lane, now }); };
    const signal = (now) => { s = advance(s, { type: 'flash', now }); };
    helm(-1, 1000);
    helm(0, 5100);
    signal(6750);
    helm(1, 8200);
    helm(0, 13000);
    signal(14400);
    helm(-1, 15900);
    helm(0, 19000);
    signal(22500);
    helm(1, 23500);
    helm(-1, 26000);
    helm(0, 30000);
    signal(31050);
    assert.deepEqual([s.delivered, s.aboard, s.groundings], [5, 0, 0]);
    helm(1, 32000);
    helm(0, 35000);
    signal(39150);
    helm(-1, 41000);
    s = advance(s, { type: 'frame', now: 45000 });
    assert.deepEqual([s.phase, s.delivered, s.score, s.groundings], ['arrived', 6, 1950, 0]);
});
test('反打舵保留船位和转向速度，暂停期间舵效冻结', () => {
    let s = advance(initial('rescue'), { type: 'resume', now: 0 });
    s = advance(s, { type: 'helm', lane: -1, now: 1000 });
    const moving = steering(s, 1250);
    assert.ok(moving.position < 0 && moving.position > -1 && moving.velocity < 0);
    s = advance(s, { type: 'helm', lane: 1, now: 1250 });
    assert.ok(Math.abs(steering(s).position - moving.position) < 1e-12);
    assert.equal(steering(s).velocity, moving.velocity);
    s = advance(s, { type: 'pause', now: 1300 });
    const frozen = steering(s);
    s = advance(s, { type: 'resume', now: 9000 });
    assert.deepEqual(steering(s), frozen);
    s = advance(s, { type: 'frame', now: 11000 });
    assert.ok(steering(s).position > .99);
});
test('临过线才打舵，大步跳帧也按经过救生圈那一刻的船位判定', () => {
    let s = advance(initial('rescue'), { type: 'resume', now: 0 });
    s = advance(s, { type: 'helm', lane: -1, now: 3325 });
    s = advance(s, { type: 'frame', now: 4800 });
    assert.ok(steering(s).position < -.98);
    assert.equal(s.aboard, 0);
});
