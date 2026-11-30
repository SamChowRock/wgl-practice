export const waters = [
    { ports: ['西湾邮埠', '东港'], sea: ['#0c303f', '#123e49', '#0d3340'],
        waypoints: [[57, 354], [146, 346], [222, 288], [292, 235], [400, 246], [477, 203], [542, 141], [626, 144], [716, 117], [790, 82]],
        islands: [], gates: [.15, .32, .5, .69, .87] },
    // 一条狭长的东西向深水道，北岸峡壁与南岸沙洲相夹。
    { ports: ['风口渡', '海峡驿'], sea: ['#113548', '#216071', '#174654'],
        waypoints: [[54, 210], [170, 210], [285, 247], [410, 245], [535, 200], [660, 184], [785, 218]],
        islands: [[175, 24, 270, 110], [565, 40, 220, 66], [360, 434, 415, 105], [770, 400, 120, 62]], gates: [.14, .33, .48, .72, .88] },
    // 在两座礁屿之间画出一道横 S。
    { ports: ['石鲸埠', '双礁港'], sea: ['#153947', '#22534d', '#123b45'],
        waypoints: [[65, 310], [182, 330], [280, 246], [330, 140], [425, 99], [525, 172], [565, 282], [674, 337], [784, 297]],
        islands: [[184, 175, 64, 55], [431, 264, 60, 59], [680, 145, 63, 47], [390, 485, 260, 71]], gates: [.16, .31, .52, .7, .89] },
    // 自西入湾，沿半岛尖端大回转，从西南侧出湾。
    { ports: ['北汊口', '回湾渡'], sea: ['#163245', '#28585d', '#173449'],
        waypoints: [[68, 99], [250, 100], [465, 87], [635, 117], [715, 210], [685, 309], [558, 356], [368, 345], [184, 362], [67, 349]],
        islands: [[125, 230, 235, 59], [395, 222, 145, 48], [843, 115, 68, 125], [630, 482, 220, 57]], gates: [.15, .33, .51, .70, .88] },
    { ports: ['南堤', '白浪哨'], sea: ['#103d52', '#286776', '#184955'],
        waypoints: [[170, 394], [230, 295], [402, 254], [550, 215], [592, 126], [527, 69], [365, 66], [210, 91]],
        islands: [[154, 181, 212, 56], [365, 169, 113, 37], [789, 242, 101, 189], [486, 444, 198, 76]], gates: [.15, .3, .49, .69, .9] },
    { ports: ['浮标站', '群岛渡'], sea: ['#105156', '#257363', '#17575c'],
        waypoints: [[65, 106], [177, 160], [228, 267], [348, 338], [458, 279], [529, 169], [626, 112], [704, 158], [774, 269]],
        islands: [[95, 307, 62, 76], [356, 174, 55, 59], [506, 410, 95, 53], [626, 255, 45, 54], [520, 37, 96, 39], [800, 65, 75, 39]], gates: [.16, .32, .48, .71, .89] },
    { ports: ['回流渡', '上游埠'], sea: ['#123943', '#1c5257', '#193c48'],
        waypoints: [[775, 349], [632, 326], [558, 218], [459, 173], [357, 239], [273, 273], [171, 201], [96, 76]],
        islands: [[660, 171, 82, 57], [435, 331, 65, 49], [254, 98, 70, 49], [55, 354, 98, 102], [510, 8, 157, 65]], gates: [.15, .31, .5, .7, .87] },
    { ports: ['暮湾渡', '落霞港'], sea: ['#363849', '#544958', '#324250'],
        waypoints: [[60, 256], [185, 196], [305, 184], [412, 221], [531, 286], [653, 304], [782, 241]],
        islands: [[192, 358, 136, 58], [440, 80, 165, 63], [697, 143, 109, 49], [552, 465, 190, 73]], gates: [.16, .32, .49, .7, .9] },
    { ports: ['礁南站', '北灯埠'], sea: ['#10313e', '#164555', '#142e42'],
        waypoints: [[144, 385], [265, 344], [344, 270], [412, 183], [499, 109], [628, 87], [747, 110]],
        islands: [[100, 127, 158, 104], [268, 175, 47, 42], [498, 296, 57, 61], [617, 230, 58, 55], [717, 378, 140, 86]], gates: [.14, .31, .5, .7, .89] },
    { ports: ['外海锚地', '东港总埠'], sea: ['#183947', '#25576a', '#173844'],
        waypoints: [[69, 373], [160, 288], [168, 157], [268, 79], [381, 112], [438, 234], [528, 325], [655, 316], [726, 220], [778, 115]],
        islands: [[63, 91, 46, 69], [281, 236, 59, 61], [548, 147, 60, 69], [779, 384, 96, 67], [390, 455, 120, 65]], gates: [.15, .32, .51, .7, .88] },
];
function curve(points, i, t) {
    const a = points[Math.max(0, i - 1)], b = points[i], c = points[i + 1], d = points[Math.min(points.length - 1, i + 2)];
    function axis(k) {
        return .5 * (2 * b[k] + (-a[k] + c[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (-a[k] + 3 * b[k] - 3 * c[k] + d[k]) * t * t * t);
    }
    return [axis(0), axis(1)];
}
export function survey(points) {
    const route = [points[0]], lengths = [0];
    for (let i = 0; i < points.length - 1; i++)
        for (let j = 1; j <= 24; j++) {
            const p = curve(points, i, j / 24), last = route[route.length - 1];
            route.push(p);
            lengths.push(lengths[lengths.length - 1] + Math.hypot(p[0] - last[0], p[1] - last[1]));
        }
    const total = lengths[lengths.length - 1];
    function position(f) {
        const target = Math.min(1, Math.max(0, f)) * total;
        const i = Math.max(1, lengths.findIndex(n => n >= target));
        const a = route[i - 1], b = route[i], t = (target - lengths[i - 1]) / (lengths[i] - lengths[i - 1]);
        return [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])];
    }
    function lanePosition(f, lane) {
        const [x, y] = position(f), ahead = position(f + .003), behind = position(f - .003);
        const angle = Math.atan2(ahead[1] - behind[1], ahead[0] - behind[0]);
        const taper = Math.min(1, f / .05, (1 - f) / .04);
        const width = 32 + 6 * Math.sin(4 * Math.PI * f + lane);
        const shift = lane * width * taper * taper * (3 - 2 * taper);
        return [x - Math.sin(angle) * shift, y + Math.cos(angle) * shift];
    }
    return { route, total, position, lanePosition };
}
export function shoreline([x, y, rx, ry], seed) {
    return Array.from({ length: 52 }, (_, i) => {
        const angle = 2 * Math.PI * i / 52;
        const radius = 1 + .06 * Math.sin(3 * angle + seed) + .05 * Math.cos(7 * angle - seed) + .022 * Math.sin(17 * angle + seed);
        return [x + rx * radius * Math.cos(angle), y + ry * radius * Math.sin(angle)];
    });
}
