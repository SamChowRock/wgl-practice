const { filter, map, scan } = globalThis.rxjs;
export const skillIds = ['breaker', 'sailfish'];
export const fish = {
    breaker: { name: '锤头鲨', keys: '↓ → A', achievement: '首次救援', requirement: '接起遇险船员', goal: 1, cooldown: 10000 },
    sailfish: { name: '旗鱼', keys: '← → A', achievement: '救援接力', requirement: '单次航程交接船员', goal: 3, cooldown: 8000 },
};
// 航程百分比。救生圈与侧礁的负号表示左舷，正号表示右舷。
function stage(name, goal, topic, rafts, sideReefs, centerReefs) {
    const route = [];
    for (const [kind, positions] of [['raft', rafts], ['reef', sideReefs]]) {
        for (const n of positions)
            route.push({ at: Math.abs(n) / 100, lane: n < 0 ? -1 : 1, kind });
    }
    for (const n of centerReefs)
        route.push({ at: n / 100, lane: 0, kind: 'reef' });
    return { name, goal, topic, route: route.sort((a, b) => a.at - b.at) };
}
export const stages = [
    stage('西湾首航', 3, 'map · 将输入译为动作', [-7.5, 25.5, -39, 56, -61, 76], [-44.5, 80.5], [21.5, 64, 94.5]),
    stage('顺风海峡', 3, 'merge · 合并按钮和招式', [8, -25, 41, -59, 77], [35, -54, 92], [20, 68]),
    stage('双礁湾', 3, 'scan · 记住最近两次按键', [-8, 24, -40, 60, -79], [-12, 28, -45, 95], [20, 64]),
    stage('折返水道', 4, 'filter · 拦住超时的招式', [8, -23, 40, -57, 62, -78], [19, -28, 45, -65], [35, 92]),
    stage('白浪岬', 4, 'switchMap · 暂停时收起输入', [-7, 23, 37, -56, 62, 78], [-27, 42, -53, 84], [19, 66]),
    stage('浮标群岛', 4, 'scan · 按顺序结算遇险点', [7, -22, 39, 55, -61, -77], [11, -26, 58, -82], [19, 44, 94]),
    stage('逆流弯', 4, '时间差 · 加速跨过一帧', [-8, -24, 39, -56, 62, 78], [19, -29, 44, -59, 92], [35, 65]),
    stage('暮色浅滩', 5, '冷却 · 多次输入只生效一次', [8, 23, -38, 56, -62, 78], [12, 28, -43, 65, 83], [19, 54, 95]),
    stage('长礁走廊', 5, '快照 · 恢复后续接同一局', [-7, 23, -39, 55, -61, -77], [-12, 27, -44, 58, -83], [18, 36, 65]),
    stage('东港接力', 6, '综合 · 用动作重放验收', [7, -23, 39, -55, 61, -77], [11, -28, 44, -58, -82], [19, 35, 65, 94]),
];
export function comboSkills(keys, now) {
    return keys.pipe(map(code => ({ code, at: now() })), scan((recent, key) => [...recent.slice(-2), key], []), filter(keys => keys.length === 3 && keys[2].at - keys[0].at <= 800
        && keys[1].code === 'ArrowRight' && keys[2].code === 'KeyA'
        && ['ArrowDown', 'ArrowLeft'].includes(keys[0].code)), map(keys => keys[0].code === 'ArrowDown' ? 'breaker' : 'sailfish'));
}
