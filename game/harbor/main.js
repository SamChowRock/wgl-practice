import { waters } from './waters.js';
import { comboSkills, fish, skillIds, stages } from './campaign.js';
import { newLogbook, readLogbook, recordVoyage } from './save.js';
const { filter, map, merge, share, tap, Subject, animationFrames, fromEvent } = globalThis.rxjs;
import { inLane, damage, achievementCount, laneNames, gates, initial, offset, voyageStates, voyageRules, difficulties } from './game.js';
import { chart } from './chart.js';
function el(id) { return document.getElementById(id); }
const mode = el('mode'), action = el('action');
const pause = el('pause'), restart = el('restart');
const canvas = el('chart');
let draw;
const start$ = new Subject(), toggle$ = new Subject(), hide$ = new Subject(), flash$ = new Subject();
const dock$ = new Subject();
const difficultyInputs = Array.from(document.querySelectorAll('input[name=difficulty]'));
const helm$ = new Subject();
const rudders = [el('port'), el('mid'), el('starboard')];
const marks = { perfect: '正中', lit: '点亮', miss: '失误' };
const phases = { idle: '待出港', sailing: '航行中', paused: '已暂停', arrived: '已抵港', lost: '已迷航' };
const log = gates.map((_, i) => {
    const item = document.createElement('li'), number = document.createElement('span'), result = document.createElement('span');
    number.className = 'num';
    number.textContent = '0' + (i + 1);
    item.append(number, result);
    el('log').append(item);
    return { item, result };
});
const best = { rescue: 0, calm: 0, swift: 0 };
for (const key of ['rescue', 'calm', 'swift']) {
    try {
        best[key] = Math.max(0, Number(localStorage.getItem('wgl-harbor-' + key)) || 0);
    }
    catch { /* Offline storage is optional. */ }
}
const slot = 'wgl-harbor-logbook-v1';
let book = newLogbook();
let storageAvailable = true;
try {
    book = readLogbook(localStorage.getItem(slot));
}
catch {
    storageAvailable = false;
}
let state = book.voyage;
let loadedPause = state.phase === 'paused';
const commands = new Subject();
let pending;
function traceSkill(s, cmd) {
    let outcome;
    if (!s.learned.includes(cmd.skill))
        outcome = '成就未达成';
    else if (s.cast?.skill === cmd.skill && s.cast !== state.cast)
        outcome = cmd.skill === 'breaker' ? '清除一处暗礁' : '开始双倍航速';
    else
        outcome = s.phase !== 'sailing' ? '航程已结束' : s.readyAt[cmd.skill] > s.elapsed ? '技能冷却中' : '前方已无暗礁';
    write('trace', cmd.source + ' → ' + cmd.type + '(' + cmd.skill + ') → ' + outcome);
}
const stageMenu = el('stage');
stages.forEach((stage, i) => stageMenu.add(new Option((i + 1) + ' · ' + stage.name, String(i + 1))));
function unlocked(level) {
    return level === 1 || book.best[level - 2] !== null;
}
function storeVoyage() {
    if (state.mode !== 'rescue' || !unlocked(state.level))
        return;
    book = recordVoyage(book, state);
    try {
        localStorage.setItem(slot, JSON.stringify(book));
    }
    catch {
        storageAvailable = false;
        write('saved', '浏览器存储不可用，本次航程仅在当前页面保留');
    }
}
function passed(s) {
    return s.phase === 'arrived' && s.delivered >= stages[s.level - 1].goal;
}
function restartStage(level) {
    return initial('rescue', level, [...book.voyage.learned], book.voyage.difficulty);
}
function write(id, value) { const node = el(id); if (node.textContent !== value)
    node.textContent = value; }
function render(s) {
    const ended = s.phase === 'arrived' || s.phase === 'lost', open = s.phase === 'sailing' || s.phase === 'paused';
    if (ended && s.score > best[s.mode]) {
        best[s.mode] = s.score;
        try {
            localStorage.setItem('wgl-harbor-' + s.mode, String(s.score));
        }
        catch { /* Keep this session's record. */ }
    }
    if (pending) {
        traceSkill(s, pending);
        pending = undefined;
    }
    else if (s.level !== state.level || (s.elapsed === 0 && s.phase !== state.phase))
        write('trace', '等待成就或召唤指令');
    if (s.mode === 'rescue' && s.learned.length > state.learned.length && state.mode === 'rescue') {
        const earned = s.learned.filter(id => !state.learned.includes(id));
        write('trace', earned.map(id => fish[id].achievement + ' → 自动获得' + fish[id].name).join('，'));
    }
    const prev = state;
    state = s;
    draw?.(s);
    if (s.mode === 'rescue' && (s.phase !== prev.phase || s.level !== prev.level || s.difficulty !== prev.difficulty || s.learned !== prev.learned
        || s.cast !== prev.cast || Math.floor(s.elapsed / 500) !== Math.floor(prev.elapsed / 500)))
        storeVoyage();
    const rescue = s.mode === 'rescue';
    el('mission').hidden = !rescue;
    el('campaign').hidden = !rescue;
    const stage = stages[s.level - 1];
    const v = voyageRules(s), setup = s.phase === 'idle';
    const difficulty = difficulties[s.difficulty];
    el('setup').hidden = !setup;
    el('instruments').hidden = !open;
    el('controls').hidden = !open;
    restart.hidden = s.phase !== 'paused';
    pause.hidden = s.phase === 'paused';
    el('skillActions').hidden = !open || !rescue;
    el('rescueCount').hidden = !rescue || setup;
    el('lessonPanel').hidden = !rescue;
    el('saved').hidden = !rescue;
    el('rescueSetup').hidden = !rescue;
    el('stats').hidden = setup;
    el('console').dataset.open = String(open);
    const map = waters[rescue ? s.level - 1 : 0];
    write('mapTitle', map.ports.join(' → '));
    const mapLabel = map.ports.join('至') + '航线海图';
    if (canvas.getAttribute('aria-label') !== mapLabel)
        canvas.setAttribute('aria-label', mapLabel);
    write('routeTitle', rescue ? '第 ' + s.level + ' 关 · ' + stage.name : s.mode === 'calm' ? '缓潮 · 点灯练习' : '急潮 · 点灯练习');
    write('settingsTitle', setup ? '出港准备' : ended ? '航程结束' : '引航台');
    write('routeMeta', rescue ? difficulty.name + '　·　交接目标 ' + stage.goal + ' 人' : '西湾邮埠 → 东港');
    write('difficultyHint', '全程约 ' + v.duration / 1000 + ' 秒 · 点灯前后各 ' + v.window / 1000 + ' 秒 · 船损上限 ' + v.damageLimit);
    for (const input of difficultyInputs) {
        input.disabled = !setup;
        input.checked = input.value === s.difficulty;
    }
    write('brief', rescue ? '沿三条航道接人，回到中线点灯交接。累计 ' + v.damageLimit + ' 次触礁或漏标会迷航。' : '驶入绿圈时点灯，穿过五座航标抵港。');
    write('keys', rescue ? '← → 换道　·　空格 点灯　·　P 暂停' : '空格 点灯　·　P 暂停');
    write('damageLabel', rescue ? '船损' : '失误次数');
    if (rescue) {
        stageMenu.value = String(s.level);
        stageMenu.disabled = open;
        if (setup) {
            stages.forEach((entry, i) => {
                const label = (i + 1) + ' · ' + entry.name + (unlocked(i + 1) ? '' : '（预览）');
                if (stageMenu.options[i].text !== label)
                    stageMenu.options[i].text = label;
            });
        }
        write('lesson', stage.topic);
        const clearedCount = book.best.filter(n => n !== null).length;
        write('saved', storageAvailable ? '已通关 ' + clearedCount + '/10　·　本关最高 ' + (book.best[s.level - 1] ?? '—') : '浏览器存储不可用，本次航程仅在当前页面保留');
        for (const id of skillIds) {
            const def = fish[id], button = el(id);
            const unlocked = s.learned.includes(id);
            const wait = Math.max(0, Math.ceil((s.readyAt[id] - s.elapsed) / 1000));
            button.disabled = !unlocked || s.phase !== 'sailing' || wait > 0;
            write(id + '-progress', def.achievement + ' · ' + (unlocked ? '技能已获得' : def.requirement + ' ' + achievementCount(s, id) + '/' + def.goal + ' 人'));
            write(id, !unlocked ? def.name + ' · 未获得' : wait ? def.name + ' · ' + wait + 's' : '召唤' + def.name);
        }
        write('rescueCount', '在船 ' + s.aboard + '/2　·　已交接 ' + s.delivered + ' 人');
        const event = stage.route.find((_, i) => i >= s.nextEncounter && !s.cleared.includes(i));
        const remaining = event ? Math.ceil((event.at * v.duration - s.elapsed) / 1000) : 0;
        write('lookout', ended ? '航程结束' : event ? laneNames[event.lane + 1] + ' · ' + (event.kind === 'raft' ? '救生圈' : '暗礁') + '　' + remaining + ' 秒后经过' : '前方' + map.ports[1]);
        rudders.forEach((button, i) => {
            button.disabled = s.phase !== 'sailing';
            const selected = String(s.lane + 1 === i);
            if (button.getAttribute('aria-pressed') !== selected)
                button.setAttribute('aria-pressed', selected);
        });
    }
    write('score', String(s.score));
    write('misses', damage(s) + '/' + v.damageLimit);
    write('phase', phases[s.phase]);
    write('record', '本港最高 ' + best[s.mode] + ' 分');
    write('target', s.marks.length < 5 ? '航标 0' + (s.marks.length + 1) : map.ports[1]);
    const preview = rescue && !unlocked(s.level);
    action.disabled = preview;
    write('action', preview ? '通关第 ' + (s.level - 1) + ' 关后启航' : s.phase === 'idle' ? '启航' : ended ? (rescue && passed(s) && s.level < stages.length ? '进入下一关' : rescue ? '重玩本关' : '再航一程') : s.phase === 'paused' ? '继续航行' : '点灯');
    write('pause', s.phase === 'paused' ? '继续' : '暂停');
    pause.disabled = !open;
    restart.disabled = !open;
    mode.disabled = open;
    const delta = offset(s);
    el('zone').style.width = (100 * v.window / 1250) + '%';
    el('center').style.width = (100 * v.perfect / 1250) + '%';
    el('needle').style.left = Math.min(100, Math.max(0, 50 + delta / 25)) + '%';
    const freshFeedback = s.elapsed - s.feedbackAt < 850;
    let feedback = s.message;
    if (s.phase === 'sailing' && !freshFeedback) {
        feedback = s.marks.length === 5 ? '航标已通过，正在靠岸' : Math.abs(delta) <= v.window ? '船头进圈了，点灯！' : delta >= -1250 ? '航标接近，准备点灯' : '沿虚线驶向下一座航标';
    }
    if (s.phase === 'paused')
        feedback = '航程已暂停，继续后从这里出发。';
    if (s.phase === 'lost')
        feedback = '本次航行已结束，可以重新启航。';
    if (rescue && s.phase === 'sailing' && !freshFeedback && !inLane(s, 0) && Math.abs(delta) <= v.window)
        feedback = '航标已到 · 回中线点灯';
    write('feedback', feedback);
    el('overlay').hidden = !ended && s.phase !== 'paused';
    if (!el('overlay').hidden) {
        let title = '邮船迷航';
        if (s.phase === 'paused')
            title = '航行暂停';
        if (s.phase === 'arrived') {
            title = rescue ? (passed(s) ? (s.level === stages.length ? '十关全数通航' : '本关救援完成') : '抵港 · 交接人数不足') : '邮船抵达东港';
        }
        const summary = rescue ? '已交接 ' + s.delivered + ' 人' : s.marks.filter(m => m !== 'miss').length + ' 座点亮';
        write('overlayTitle', title);
        write('overlayText', s.phase === 'paused' ? '点「继续」返回航线' : summary + '　·　' + s.score + ' 分');
    }
    log.forEach(({ item, result }, i) => {
        const mark = s.marks[i], active = !ended && i === s.marks.length;
        const tag = mark ?? '';
        if (item.dataset.mark !== tag)
            item.dataset.mark = tag;
        if (active && !item.hasAttribute('aria-current'))
            item.setAttribute('aria-current', 'step');
        if (!active)
            item.removeAttribute('aria-current');
        const text = mark ? marks[mark] : ended ? '未到达' : active && open ? '接近中' : '待通过';
        if (result.textContent !== text)
            result.textContent = text;
    });
}
function start(level = state.level) {
    loadedPause = false;
    start$.next(mode.value === 'rescue' ? restartStage(level) : mode.value);
}
function resume() {
    if (loadedPause) {
        loadedPause = false;
        start$.next(state);
    }
    else
        toggle$.next();
}
function prepare(level = state.level) {
    dock$.next();
    loadedPause = false;
    render(mode.value === 'rescue' ? restartStage(level) : initial(mode.value));
}
function primary() {
    if (state.phase === 'sailing')
        flash$.next();
    else if (state.phase === 'paused')
        resume();
    else if (state.phase === 'idle') {
        if (!action.disabled)
            start();
    }
    else
        prepare(state.mode === 'rescue' && passed(state) ? Math.min(stages.length, state.level + 1) : state.level);
}
const keys$ = fromEvent(window, 'keydown').pipe(filter(e => draw && !e.altKey && !e.metaKey && !e.ctrlKey && !(e.target instanceof HTMLSelectElement) && !(e.target instanceof HTMLInputElement) && !(e.target instanceof HTMLElement && e.target.closest('summary'))), share());
const combos$ = comboSkills(keys$.pipe(filter(e => !e.repeat), map(e => e.code)), () => performance.now())
    .pipe(map((skill) => ({ type: 'cast', skill, source: '按键序列' })));
const skillInputs$ = merge(commands, combos$).pipe(tap(command => { pending = command; }));
voyageStates(start$, toggle$, hide$, flash$, animationFrames(), () => performance.now(), helm$, skillInputs$, dock$).subscribe(render);
rudders.forEach((button, i) => fromEvent(button, 'click').subscribe(() => helm$.next((i - 1))));
fromEvent(action, 'click').subscribe(primary);
fromEvent(pause, 'click').subscribe(resume);
fromEvent(restart, 'click').subscribe(() => prepare());
fromEvent(canvas, 'click').subscribe(() => { if (state.phase === 'sailing')
    flash$.next(); });
fromEvent(mode, 'change').subscribe(() => render(mode.value === 'rescue' ? book.voyage : initial(mode.value)));
for (const input of difficultyInputs) {
    fromEvent(input, 'change').subscribe(() => {
        if (state.phase === 'idle' && state.mode === 'rescue')
            render({ ...state, difficulty: input.value });
    });
}
fromEvent(stageMenu, 'change').subscribe(() => { render(restartStage(Number(stageMenu.value))); storeVoyage(); });
for (const skill of skillIds) {
    fromEvent(el(skill), 'click').subscribe(() => commands.next({ type: 'cast', skill, source: '按钮' }));
}
fromEvent(window, 'pagehide').subscribe(e => {
    hide$.next();
    storeVoyage();
    if (!e.persisted) {
        resize.disconnect();
        draw?.dispose();
        draw = undefined;
    }
});
keys$.subscribe(e => {
    if (state.mode === 'rescue' && state.phase === 'sailing' && e.code === 'ArrowDown')
        e.preventDefault();
    if (state.mode === 'rescue' && state.phase === 'sailing' && (e.code === 'ArrowLeft' || e.code === 'ArrowRight')) {
        e.preventDefault();
        if (!e.repeat)
            helm$.next(Math.max(-1, Math.min(1, state.lane + (e.code === 'ArrowLeft' ? -1 : 1))));
    }
    if (e.code === 'Space') {
        if (e.target instanceof HTMLButtonElement && e.target !== action && !rudders.includes(e.target))
            return;
        e.preventDefault();
        if (!e.repeat)
            primary();
    }
    if (e.code === 'KeyP' && !e.repeat && (state.phase === 'sailing' || state.phase === 'paused')) {
        e.preventDefault();
        resume();
    }
});
fromEvent(document, 'visibilitychange').subscribe(() => { if (document.hidden)
    hide$.next(); });
fromEvent(window, 'blur').subscribe(() => hide$.next());
function graphicsStatus(message) {
    const status = el('graphics-status');
    status.textContent = message;
    status.hidden = !message;
    el('console').inert = Boolean(message);
}

function openChart() {
    try {
        draw = chart(canvas);
        draw(state);
        graphicsStatus('');
    } catch (error) {
        draw?.dispose();
        draw = undefined;
        graphicsStatus('海图未能启动。请在支持 WebGL 2 的浏览器中开启图形加速，然后刷新。' + error.message);
    }
}

fromEvent(canvas, 'webglcontextlost').subscribe(event => {
    event.preventDefault();
    const previous = draw;
    draw = undefined;
    hide$.next();
    previous?.dispose();
    graphicsStatus('海图绘制已中断，正在等待浏览器恢复图形上下文。');
});
fromEvent(canvas, 'webglcontextrestored').subscribe(openChart);
const resize = new ResizeObserver(() => draw?.(state));
resize.observe(canvas);
mode.value = state.mode;
render(state);
openChart();
