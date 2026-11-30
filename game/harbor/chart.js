import { stages } from './campaign.js';
import { voyageRules, steering } from './game.js';
import { waters, survey, shoreline } from './waters.js';
import { Mesh } from './mesh.js';
import { createGPU } from './gpu.js';
const W = 840, H = 460;
function rescueMarker(c, x, y, raft) {
    if (raft) {
        c.circle(x, y, 8, '#ffb56e', true);
        for(let i = 0; i < 4; i++){
            const arc = Array.from({
                length: 6
            }, (_, k)=>{
                const a = i * Math.PI / 2 + .6 * k / 5;
                return [x + 6.4 * Math.cos(a), y + 6.4 * Math.sin(a)];
            });
            c.line(arc, '#fff5d8', 3);
        }
        c.circle(x, y, 4, '#16404c', true);
    } else {
        c.polygon([[x - 9, y + 6], [x - 4, y - 5], [x, y - 1], [x + 4, y - 9], [x + 10, y + 6]], '#f39b8b');
        c.line([[x - 11, y + 8], [x - 6, y + 9], [x, y + 8], [x + 6, y + 9], [x + 11, y + 8]], '#eacac1');
    }
}
// Broad, round shore strokes keep the original bay contours even at acute corners.
function roundedShore(c, points, width, color) {
    for (let i = 0; i < points.length; i++) {
        const prev = points[(i + points.length - 1) % points.length];
        const p = points[i], next = points[(i + 1) % points.length];
        c.line([p, next], color, width);
        const ax = p[0] - prev[0], ay = p[1] - prev[1];
        const bx = next[0] - p[0], by = next[1] - p[1];
        const turn = Math.atan2(ax * by - ay * bx, ax * bx + ay * by);
        if (Math.abs(turn) < 1e-6) continue;
        const start = Math.atan2(ay, ax) - Math.sign(turn) * Math.PI / 2;
        const n = Math.max(1, Math.ceil(Math.abs(turn) * Math.sqrt(width / 2)));
        const edge = angle => [p[0] + width / 2 * Math.cos(angle), p[1] + width / 2 * Math.sin(angle)];
        let before = edge(start);
        for (let k = 1; k <= n; k++) {
            const after = edge(start + turn * k / n);
            c.triangleColors([p, before, after], [color, color, color]);
            before = after;
        }
    }
}

function coast(c, points) {
    for (const [width, color] of [
        [60, '#285a60'],
        [58, '#12444d'],
        [38, '#306268'],
        [36, '#194b50'],
        [17, '#43746e'],
        [15, '#265652'],
        [4, '#839178']
    ]){
        roundedShore(c, points, width, color);
    }
    c.polygon(points, '#526957');
    // Intersect every slanting hatch with the shoreline before emitting the visible segments.
    for(let y = -20; y < H + 20; y += 8){
        for(let x = 0; x < W; x += 12){
            if (Math.sin(x * .32 + y * 1.9) <= .22) continue;
            const crossings = [];
            for(let i = 0; i < points.length; i++){
                const a = points[i], b = points[(i + 1) % points.length];
                const ya = a[1] - y + .4 * (a[0] - x), yb = b[1] - y + .4 * (b[0] - x);
                if ((ya > 0) === (yb > 0)) continue;
                crossings.push(a[0] + (b[0] - a[0]) * ya / (ya - yb));
            }
            crossings.sort((a, b)=>a - b);
            for(let i = 0; i + 1 < crossings.length; i += 2){
                const left = Math.max(x, crossings[i]), right = Math.min(x + 5, crossings[i + 1]);
                if (left < right) c.line([[left, y - .4 * (left - x)], [right, y - .4 * (right - x)]], '#6b8064');
            }
        }
    }
}
function house(c, x, y, s = 1) {
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    c.polygon([[0, 0], [18, -4], [27, 1], [9, 6]], '#293f3e');
    c.polygon([[0, -4], [16, -8], [16, -2], [0, 2]], '#cbb58c');
    c.polygon([[16, -8], [23, -3], [23, 1], [16, -2]], '#9c815e');
    c.polygon([[-2, -4], [4, -11], [20, -15], [15, -8]], '#d88364');
    c.polygon([[15, -8], [20, -15], [25, -8], [23, -3]], '#9b5949');
    c.rect(3, -3, 3, 4, '#405451');
    c.restore();
}
function lightTower(c, x, y) {
    c.save();
    c.translate(x, y);
    c.polygon([[-9, 0], [10, -3], [37, 8], [23, 12]], '#304740');
    c.polygon([[-9, 0], [9, 0], [5, -42], [-4, -42]], '#eee3ba');
    c.polygon([[-8, -12], [8, -12], [7, -24], [-6, -24]], '#c3604a');
    c.polygon([[4, -41], [9, 0], [5, 0], [1, -41]], '#364c4950');
    c.rect(-9, -43, 18, 3, '#233d43');
    c.rect(-6, -54, 12, 11, '#233d43');
    c.rect(-4, -52, 3, 7, '#ffe9a1');
    c.rect(1, -52, 3, 7, '#ffe9a1');
    c.polygon([[-9, -54], [0, -61], [9, -54]], '#bd684c');
    c.line([[0, -62], [0, -67]], '#e5c58c');
    c.restore();
}
function moonBay(c, label) {
    coast(c, [
        [-50, -30],
        [264, -30],
        [241, 9],
        [211, 15],
        [205, 30],
        [176, 35],
        [163, 52],
        [136, 57],
        [128, 73],
        [98, 70],
        [81, 84],
        [52, 87],
        [42, 103],
        [13, 101],
        [-20, 121]
    ]);
    coast(c, [
        [880, -25],
        [759, -25],
        [744, 0],
        [752, 17],
        [738, 28],
        [750, 40],
        [776, 44],
        [770, 56],
        [802, 62],
        [804, 74],
        [831, 87],
        [857, 81]
    ]);
    coast(c, [
        [-30, 324],
        [5, 327],
        [16, 343],
        [26, 344],
        [32, 357],
        [48, 368],
        [45, 383],
        [65, 392],
        [63, 406],
        [81, 413],
        [103, 442],
        [122, 470],
        [-30, 480]
    ]);
    coast(c, [
        [434, 502],
        [456, 461],
        [486, 450],
        [499, 429],
        [522, 429],
        [545, 411],
        [565, 413],
        [572, 394],
        [597, 390],
        [610, 369],
        [628, 366],
        [641, 350],
        [659, 354],
        [677, 346],
        [690, 355],
        [711, 345],
        [731, 352],
        [744, 341],
        [772, 339],
        [795, 319],
        [819, 321],
        [856, 306],
        [876, 495]
    ]);
    coast(c, [
        [317, 100],
        [329, 89],
        [343, 93],
        [356, 84],
        [370, 88],
        [365, 100],
        [348, 109],
        [334, 108],
        [322, 115],
        [312, 111]
    ]);
    for (const [x, y] of [[35, 369], [785, 59]]){
        c.save();
        c.translate(x, y);
        c.rotate(-.2);
        c.rect(0, 0, 49, 7, '#483f34');
        c.rect(0, -2, 49, 6, '#ab916b');
        for(let j = 2; j < 49; j += 5)c.line([[j, -2], [j, 4]], '#796b55');
        c.restore();
    }
    for (const [x, y, s] of [
        [
            38,
            52,
            1.1
        ],
        [
            66,
            40,
            .9
        ],
        [
            85,
            26,
            1
        ],
        [
            108,
            35,
            .85
        ],
        [
            16,
            400,
            .95
        ],
        [
            33,
            420,
            1.15
        ],
        [
            750,
            24,
            .7
        ],
        [
            784,
            31,
            .8
        ],
        [
            729,
            384,
            .95
        ],
        [
            754,
            375,
            .8
        ]
    ])house(c, x, y, s);
    lightTower(c, 657, 365);
    c.save();
    c.translate(657, 316);
    // Subdivision interpolates alpha radially from the lantern to the wedge perimeter.
    const edgeA = [-267, -48], edgeB = [-228, -149];
    function ray(a, t) {
        return [
            (edgeA[0] + a * (edgeB[0] - edgeA[0])) * t,
            (edgeA[1] + a * (edgeB[1] - edgeA[1])) * t
        ];
    }
    function beamTriangle(points) {
        c.triangleColors(points, points.map((p)=>{
            const fraction = Math.max(0, Math.min(1, (Math.hypot(...p) - 4) / 271));
            return '#ffda8d' + Math.round(112 * (1 - fraction)).toString(16).padStart(2, '0');
        }));
    }
    for(let i = 0; i < 8; i++)for(let j = 0; j < 10; j++){
        const a = ray(i / 8, j / 10), b = ray((i + 1) / 8, j / 10);
        const d = ray(i / 8, (j + 1) / 10), e = ray((i + 1) / 8, (j + 1) / 10);
        beamTriangle([
            a,
            e,
            d
        ]);
        if (j) beamTriangle([
            a,
            b,
            e
        ]);
    }
    c.restore();
    label('西湾邮埠', 40, 324, '#bbd1c4', 12);
    label('月牙灯塔', 626, 393, '#e2d6ae', 12);
    label('东港', 770, 109, '#cbd7c7', 12);
    c.save();
    c.translate(61, 170);
    c.line([[0, 24], [0, -22]], '#a0b5a6');
    c.line([[-16, 0], [16, 0]], '#a0b5a6');
    c.polygon([[0, -21], [-4, 0], [0, -4]], '#e1c98f');
    c.polygon([[0, -21], [4, 0], [0, -4]], '#659189');
    label('N', 57, 142, '#dacfaa', 11);
    c.restore();
}
function drawIslands(c, index, track, label) {
    const map = waters[index];
    map.islands.forEach((island, i)=>{
        coast(c, shoreline(island, index * 7 + i));
        const [x, y, rx, ry] = island;
        if (i === 1) lightTower(c, x, y + 10);
        else if (rx > 60) {
            house(c, x - 15, y, .85);
            house(c, x + 8, y + 6, .65);
        } else {
            c.line([[x - rx * .4, y + ry * .2], [x, y - ry * .3], [x + rx * .35, y]], '#8f9b7c', 2);
        }
    });
    for (const end of [0, 1]){
        const [x, y] = track.position(end), inside = track.position(end === 0 ? .025 : .975);
        const angle = Math.atan2(y - inside[1], x - inside[0]);
        const dx = Math.cos(angle), dy = Math.sin(angle);
        const landX = x + 48 * dx, landY = y + 48 * dy;
        coast(c, shoreline([
            landX,
            landY,
            28,
            22
        ], index + end));
        house(c, landX - 8, landY, .72);
        c.save();
        c.translate(x, y);
        c.rotate(angle);
        c.rect(3, -4, 31, 8, '#b39970');
        for(let j = 4; j < 34; j += 5)c.line([[j, -4], [j, 4]], '#796b55');
        c.restore();
        label(map.ports[end], Math.max(8, Math.min(W - 70, x - 18)), y + 24, '#eadcb7');
    }
}
function baseChart(index, track, rescue, label) {
    const c = new Mesh();
    const sea = waters[index].sea;
    // Split the gradient at the line of its middle color stop.
    const topX = (W * W + H * H) / (2 * W), bottomX = W - topX;
    const interpolate = (a, b, t)=>{
        const channel = (i)=>Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0');
        return '#' + channel(1) + channel(3) + channel(5);
    };
    const seaColor = ([x, y])=>{
        const t = (W * x + H * y) / (W * W + H * H);
        return t <= .5 ? interpolate(sea[0], sea[1], 2 * t) : interpolate(sea[1], sea[2], 2 * t - 1);
    };
    for (const quad of [
        [[0, 0], [topX, 0], [bottomX, H], [0, H]],
        [[topX, 0], [W, 0], [W, H], [bottomX, H]]
    ]){
        for (const tri of [
            [
                quad[0],
                quad[1],
                quad[2]
            ],
            [
                quad[0],
                quad[2],
                quad[3]
            ]
        ])c.triangleColors(tri, tri.map(seaColor));
    }
    for(let x = 0; x < W; x += 40)c.line([[x, 0], [x, H]], '#8cbdba13');
    for(let y = 0; y < H; y += 40)c.line([[0, y], [W, y]], '#8cbdba13');
    let seed = 19;
    const draw = ()=>(seed = seed * 1664525 + 1013904223 >>> 0) / 4294967296;
    for(let i = 0; i < 540; i++){
        const x = draw() * W, y = draw() * H, l = 2 + draw() * 8;
        c.line([[x, y], [x + l * .4, y - 1], [x + l, y]], '#89b9b52b', .8);
    }
    if (index === 0) moonBay(c, label);
    else drawIslands(c, index, track, label);
    const { route, lanePosition } = track;
    if (rescue) {
        for (const lane of [-1, 1]){
            c.line(Array.from({
                length: 151
            }, (_, i)=>lanePosition(i / 150, lane)), '#add8d577', 1, [4, 6]);
        }
    }
    c.line(route, '#bdd4bdb0', 1.6, [3, 5]);
    for (const f of [
        .07,
        .42,
        .78
    ]){
        const [x, y] = track.position(f), ahead = track.position(f + .004);
        c.save();
        c.translate(x, y);
        c.rotate(Math.atan2(ahead[1] - y, ahead[0] - x));
        c.line([[-4, -3], [1, 0], [-4, 3]], '#d4e4c7', 1.6);
        c.restore();
    }
    return c;
}
function companion(c, kind, x, y, angle, t) {
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    const sway = 3 * Math.sin(t / 75);
    const color = kind === 'breaker' ? '#a1e2d5' : '#f4c76e';
    c.polygon([[-11, 0], [-21, -6 + sway], [-18, sway], [-21, 7 + sway]], color);
    c.polygon([[13, 0], [6, -4], [0, -4], [-5, -11], [-6, -4], [-14, 0], [-5, 3], [4, 4]], color);
    if (kind === 'breaker') {
        c.rect(8, -8, 5, 16, color);
    } else c.polygon([[6, -2], [22, -1], [7, 2]], color);
    c.circle(8, -1, 1, '#153d46', true);
    c.restore();
}
function ship(c, x, y, angle) {
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.polygon([[2, 3], [-10, 11], [-27, 9], [-27, -3], [-9, -5]], '#092d34aa');
    c.polygon([[0, 0], [-9, 7], [-23, 7], [-27, 3], [-27, -5], [-22, -8], [-9, -7]], '#f5ddac');
    c.polygon([[-2, 0], [-10, 5], [-22, 5], [-24, 2], [-24, -4], [-20, -6], [-10, -5]], '#c47748');
    c.rect(-21, -4, 10, 8, '#f0c98a');
    c.rect(-15, -3, 3, 6, '#405863');
    c.rect(-22, -3, 4, 6, '#854a37');
    c.circle(-2, 0, 1.5, '#fff1be', true);
    c.restore();
}
export function chart(canvas) {
    const gpu = createGPU(canvas);
    const labels = document.createElement('div');
    labels.className = 'harbor-chart-labels';
    labels.setAttribute('aria-hidden', 'true');
    canvas.after(labels);
    function makeLabel(text, x, y, color, size = 12) {
        const node = document.createElement('span');
        node.textContent = text;
        node.style.left = 100 * x / W + '%';
        node.style.top = 100 * y / H + '%';
        node.style.color = color;
        node.style.fontSize = 100 * size / W + 'cqw';
        return node;
    }
    const charts = new Map();
    let atlas;
    const wake = [];
    const c = new Mesh();
    function draw(s) {
        const rescue = s.mode === 'rescue';
        const index = rescue ? s.level - 1 : 0;
        const key = rescue ? index : 'single-lane';
        if (atlas?.key !== key) {
            if (!charts.has(key)) {
                const track = survey(waters[index].waypoints);
                const ports = [];
                const geometry = baseChart(index, track, rescue, (...args) => ports.push(makeLabel(...args)));
                const gateLabels = waters[index].gates.map((_, i) => makeLabel('0' + (i + 1), 0, 0, '#99bdaf', 11));
                charts.set(key, {key, track, base: gpu.upload(geometry), ports, gateLabels});
            }
            atlas = charts.get(key);
            labels.replaceChildren(...atlas.ports, ...atlas.gateLabels);
            wake.length = 0;
        }
        c.length = 0;
        const { lanePosition, position, total } = atlas.track;
        const { gates } = waters[index];
        const v = voyageRules(s), f = s.elapsed / v.duration;
        if (s.mode === 'rescue') {
            const encounters = stages[s.level - 1].route;
            for(let i = s.nextEncounter; i < encounters.length; i++){
                if (s.cleared.includes(i)) continue;
                const event = encounters[i];
                const [x, y] = lanePosition(event.at, event.lane);
                rescueMarker(c, x, y, event.kind === 'raft');
            }
        }
        gates.forEach((gate, i)=>{
            const [x, y] = position(gate), active = i === s.marks.length, mark = s.marks[i];
            const color = mark === 'miss' ? '#ed9276' : mark ? '#f5cf76' : active ? '#99f2c9' : '#99bdaf';
            const r = active ? v.window / v.duration * total : 9;
            c.circle(x, y, r, active ? '#85f9bc26' : '#183e42', true);
            c.circle(x, y, r, color);
            if (active) {
                c.circle(x, y, r + 5, '#8feacb80', false, 1.25, [3, 5]);
                c.circle(x, y, Math.max(3, v.perfect / v.duration * total), '#efcd83');
            }
            if (mark === 'miss') {
                c.line([[x - 3, y - 3], [x + 3, y + 3]], color);
                c.line([[x + 3, y - 3], [x - 3, y + 3]], color);
            } else c.circle(x, y, mark ? 4 : 2, color, true);
            const node = atlas.gateLabels[i];
            const key = color + ':' + r;
            if (node.dataset.appearance !== key) {
                node.style.left = 100 * (x - 7) / W + '%';
                node.style.top = 100 * (y - (active ? r : 9) - 10) / H + '%';
                node.style.color = color;
                node.dataset.appearance = key;
            }
        });
        const motion = steering(s);
        const p = lanePosition(f, motion.position);
        const sample = .02;
        const fore = lanePosition(Math.min(1, f + sample * 1000 / v.duration), motion.position + motion.velocity * sample);
        const aft = lanePosition(Math.max(0, f - sample * 1000 / v.duration), motion.position - motion.velocity * sample);
        const angle = Math.atan2(fore[1] - aft[1], fore[0] - aft[0]);
        if (!s.elapsed || wake.length && s.elapsed < wake[wake.length - 1].time) wake.length = 0;
        while(wake.length && s.elapsed - wake[0].time > 1200)wake.shift();
        const stern = (side)=>[
                p[0] - 24 * Math.cos(angle) - side * 4 * Math.sin(angle),
                p[1] - 24 * Math.sin(angle) + side * 4 * Math.cos(angle)
            ];
        if (s.phase === 'sailing' && (!wake.length || s.elapsed - wake[wake.length - 1].time >= 45)) {
            wake.push({
                time: s.elapsed,
                left: stern(-1),
                right: stern(1)
            });
        }
        for(let i = 1; i < wake.length; i++){
            const before = wake[i - 1], after = wake[i];
            c.save();
            c.opacity = .55 * (1 - (s.elapsed - before.time) / 1200);
            c.line([before.left, after.left], '#cee6d1', 1.4);
            c.line([before.right, after.right], '#cee6d1', 1.4);
            c.restore();
        }
        if (s.elapsed - s.flashAt < 430) {
            const t = (s.elapsed - s.flashAt) / 430;
            c.save();
            c.opacity = 1 - t;
            c.circle(p[0], p[1], 6 + 35 * t, '#ffdb81');
            c.restore();
        }
        if (s.cast?.skill === 'breaker' && s.elapsed - s.cast.at < 720) {
            const age = s.elapsed - s.cast.at, t = age / 720;
            const reef = stages[s.level - 1].route[s.cast.target];
            const target = lanePosition(reef.at, reef.lane);
            companion(c, 'breaker', p[0] + (target[0] - p[0]) * t, p[1] + (target[1] - p[1]) * t, Math.atan2(target[1] - p[1], target[0] - p[0]), age);
        }
        if (s.elapsed < s.boostUntil) {
            companion(c, 'sailfish', p[0] + 30 * Math.cos(angle), p[1] + 30 * Math.sin(angle), angle, s.elapsed);
        }
        ship(c, ...p, angle);
        gpu.render(atlas.base, c);
    }
    draw.dispose = ()=>{
        for (const entry of charts.values()) gpu.release(entry.base);
        charts.clear();
        atlas = undefined;
        wake.length = 0;
        labels.remove();
        gpu.dispose();
    };
    return draw;
}
