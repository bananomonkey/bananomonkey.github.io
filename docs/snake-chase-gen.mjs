/**
 * Генератор README-анимации «змея гонится за мышью».
 *
 * Всё считается как маленькая top-down сцена:
 *  - маршрут — замкнутая Catmull-Rom кривая по арене;
 *  - змея идёт по маршруту с переменной скоростью, тело — цепочка
 *    сегментов, отстающих по дуге (поэтому изгибы естественные);
 *  - мышь бежит впереди по тому же маршруту, но с другим профилем
 *    скорости и боковыми рывками — дистанция то сокращается, то растёт;
 *  - результат запекается в SVG с SMIL-анимациями: работает в <img>.
 *
 * Запуск:  node docs/snake-chase-gen.mjs
 * Кадр:    node docs/snake-chase-gen.mjs --frame=4.2 --out=/tmp/a.svg
 */

import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));

const argv = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, '').split('=');
    return [k, v ?? true];
  })
);
const FRAME = argv.frame !== undefined ? Number(argv.frame) : null;
const OUT = argv.out || join(__dirname, 'snake-chase.svg');

const W = 1200;
const H = 520;
const T = 15; // период цикла, секунды
const FPS = 20;
const N = Math.round(T * FPS);
const TAU = Math.PI * 2;
const w = TAU / T;

const HEAD_GAP = 6; // шея: насколько первый сегмент тела отстаёт от головы
const STEP = 15; // расстояние между сегментами по дуге
const NBODY = 18;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mod = (v, m) => ((v % m) + m) % m;
const fmt = (n) => {
  const r = Math.round(n * 100) / 100;
  return Object.is(r, -0) ? '0' : String(r);
};
const fmtDeg = (n) => fmt(n);

/* ------------------------------------------------------------------ */
/* Замкнутый маршрут                                                   */
/* ------------------------------------------------------------------ */

const WAYPOINTS = [
  [150, 150],
  [360, 100],
  [640, 95],
  [930, 150],
  [1075, 300],
  [1010, 440],
  [770, 455],
  [560, 380],
  [500, 245],
  [330, 290],
  [150, 355],
];

function cr(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

const DENSE = [];
const M = WAYPOINTS.length;
for (let i = 0; i < M; i += 1) {
  const p0 = WAYPOINTS[(i - 1 + M) % M];
  const p1 = WAYPOINTS[i];
  const p2 = WAYPOINTS[(i + 1) % M];
  const p3 = WAYPOINTS[(i + 2) % M];
  const steps = 160;
  for (let k = 0; k < steps; k += 1) DENSE.push(cr(p0, p1, p2, p3, k / steps));
}
DENSE.push(DENSE[0]);

const CUM = [0];
for (let i = 1; i < DENSE.length; i += 1) {
  CUM.push(CUM[i - 1] + Math.hypot(DENSE[i][0] - DENSE[i - 1][0], DENSE[i][1] - DENSE[i - 1][1]));
}
const L = CUM[CUM.length - 1];

function pointAt(s) {
  s = mod(s, L);
  let lo = 0;
  let hi = CUM.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (CUM[mid] <= s) lo = mid;
    else hi = mid;
  }
  const span = CUM[hi] - CUM[lo] || 1;
  const u = (s - CUM[lo]) / span;
  return [
    DENSE[lo][0] + (DENSE[hi][0] - DENSE[lo][0]) * u,
    DENSE[lo][1] + (DENSE[hi][1] - DENSE[lo][1]) * u,
  ];
}

function tangentAt(s) {
  const d = 2.5;
  const a = pointAt(s - d);
  const b = pointAt(s + d);
  return Math.atan2(b[1] - a[1], b[0] - a[0]);
}

/* ------------------------------------------------------------------ */
/* Скорости                                                           */
/* ------------------------------------------------------------------ */

// Профиль скорости змеи: плавные ускорения и замедления.
function snakeSpeed(t) {
  return 1 + 0.2 * Math.sin(w * t + 0.4) + 0.09 * Math.sin(2 * w * t + 2.1) + 0.04 * Math.sin(3 * w * t + 0.7);
}

// Насколько по дуге мышь впереди змеи. Меняется, но медленно,
// чтобы мышь никогда не «сдавала назад».
function lead(t) {
  return 215 + 45 * Math.sin(2 * w * t + 0.6) + 10 * Math.sin(3 * w * t + 1.7);
}

// Боковой рывок мыши (перпендикуляр к маршруту).
function swerve(t) {
  return 22 * Math.sin(3 * w * t + 2.0) + 8 * Math.sin(5 * w * t + 0.3);
}

// Интегрируем профиль скорости в пройденный путь 0..L.
const times = [];
for (let i = 0; i <= N; i += 1) times.push((i * T) / N);
const speedSamples = times.map((t, i) => snakeSpeed(i === N ? 0 : t));
const cum = [0];
for (let i = 1; i <= N; i += 1) {
  cum.push(cum[i - 1] + 0.5 * (speedSamples[i - 1] + speedSamples[i]) * (T / N));
}
const snakeArc = cum.map((c) => (L * c) / cum[N]);

/* ------------------------------------------------------------------ */
/* Траектории                                                         */
/* ------------------------------------------------------------------ */

function unwrap(list) {
  const out = [list[0]];
  for (let i = 1; i < list.length; i += 1) {
    let a = list[i];
    const prev = out[i - 1];
    while (a - prev > Math.PI) a -= TAU;
    while (a - prev < -Math.PI) a += TAU;
    out.push(a);
  }
  return out;
}

function snakeTrack(behind) {
  const pts = [];
  const angs = [];
  for (let i = 0; i <= N; i += 1) {
    const s = mod(snakeArc[i] - behind, L);
    pts.push(pointAt(s));
    angs.push(tangentAt(s));
  }
  return { pts, ang: unwrap(angs) };
}

function mouseWorld(i) {
  const t = times[i];
  const s = mod(snakeArc[i] + lead(t), L);
  const p = pointAt(s);
  const a = tangentAt(s);
  const o = swerve(t);
  return [p[0] - Math.sin(a) * o, p[1] + Math.cos(a) * o];
}

const mousePts = [];
for (let i = 0; i <= N; i += 1) mousePts.push(mouseWorld(i));
const mouseAngs = [];
for (let i = 0; i <= N; i += 1) {
  const a = mousePts[mod(i - 1, N + 1)];
  const b = mousePts[mod(i + 1, N + 1)];
  mouseAngs.push(Math.atan2(b[1] - a[1], b[0] - a[0]));
}
const mouseTrack = { pts: mousePts, ang: unwrap(mouseAngs) };

const headTrack = snakeTrack(0);
const bodyTracks = [];
for (let j = 0; j < NBODY; j += 1) bodyTracks.push(snakeTrack(HEAD_GAP + j * STEP));

/* ------------------------------------------------------------------ */
/* Проверки                                                           */
/* ------------------------------------------------------------------ */

let minDist = Infinity;
for (let i = 0; i <= N; i += 1) {
  minDist = Math.min(minDist, Math.hypot(headTrack.pts[i][0] - mouseTrack.pts[i][0], headTrack.pts[i][1] - mouseTrack.pts[i][1]));
}
let maxDist = 0;
for (let i = 0; i <= N; i += 1) {
  maxDist = Math.max(maxDist, Math.hypot(headTrack.pts[i][0] - mouseTrack.pts[i][0], headTrack.pts[i][1] - mouseTrack.pts[i][1]));
}

let minBody = Infinity;
for (const tr of [headTrack, ...bodyTracks, mouseTrack]) {
  for (const p of tr.pts) minBody = Math.min(minBody, p[0], p[1], W - p[0], H - p[1]);
}

const closure = Math.max(
  ...headTrack.pts[0].map((v, k) => Math.abs(v - headTrack.pts[N][k])),
  ...mouseTrack.pts[0].map((v, k) => Math.abs(v - mouseTrack.pts[N][k]))
);

console.log(`Периметр маршрута: ${L.toFixed(0)} px`);
console.log(`Дистанция змея–мышь: ${minDist.toFixed(0)} … ${maxDist.toFixed(0)} px`);
console.log(`Отступ от краёв: ${minBody.toFixed(0)} px`);
console.log(`Стык цикла: ${closure.toFixed(6)} px`);

if (minDist < 78) throw new Error('Змея слишком близко к мыши — увеличьте lead().');
if (minBody < 38) throw new Error('Сцена вылезает за край — уменьшите маршрут.');

/* ------------------------------------------------------------------ */
/* SVG-треки                                                          */
/* ------------------------------------------------------------------ */

const KEYTIMES = times.map((_, i) => (i / N).toFixed(5)).join(';');

function translateAnim(track) {
  return `<animateTransform attributeName="transform" type="translate" dur="${T}s" repeatCount="indefinite" calcMode="linear" keyTimes="${KEYTIMES}" values="${track.pts
    .map((p) => `${fmt(p[0])} ${fmt(p[1])}`)
    .join(';')}"/>`;
}

function rotateAnim(track) {
  return `<animateTransform attributeName="transform" type="rotate" dur="${T}s" repeatCount="indefinite" calcMode="linear" keyTimes="${KEYTIMES}" values="${track.ang
    .map((a) => fmtDeg((a * 180) / Math.PI))
    .join(';')}"/>`;
}

function baseTransform(track, kind, index) {
  if (FRAME === null) return '';
  const i = clamp(Math.round((FRAME / T) * N), 0, N);
  if (kind === 'translate') return ` transform="translate(${fmt(track.pts[i][0])} ${fmt(track.pts[i][1])})"`;
  return ` transform="rotate(${fmtDeg((track.ang[i] * 180) / Math.PI)})"`;
}

/* ------------------------------------------------------------------ */
/* Арт                                                                */
/* ------------------------------------------------------------------ */

function bodyRadius(j) {
  const u = j / (NBODY - 1);
  return 11.2 * Math.pow(1 - u, 0.5) + 1.4;
}

function bodyOutline(i) {
  const left = [];
  const right = [];
  for (let j = 0; j < NBODY; j += 1) {
    const p = bodyTracks[j].pts[i];
    const a = bodyTracks[j].ang[i];
    const r = bodyRadius(j);
    const nx = -Math.sin(a);
    const ny = Math.cos(a);
    left.push(`${fmt(p[0] + nx * r)} ${fmt(p[1] + ny * r)}`);
    right.push(`${fmt(p[0] - nx * r)} ${fmt(p[1] - ny * r)}`);
  }
  return `M${left.join('L')}L${right.reverse().join('L')}Z`;
}

const bodyD = [];
for (let i = 0; i <= N; i += 1) bodyD.push(bodyOutline(i));

const bands = [2, 5, 8, 11, 14, 17]
  .map((j) => {
    const track = bodyTracks[j];
    const r = bodyRadius(j);
    const i = FRAME === null ? 0 : clamp(Math.round((FRAME / T) * N), 0, N);
    return `
  <g${baseTransform(track, 'translate', i)}>
    ${translateAnim(track)}
    <g${baseTransform(track, 'rotate', i)}>
      ${rotateAnim(track)}
      <path d="M0 ${fmt(-r * 0.82)}L3.1 0L0 ${fmt(r * 0.82)}L-3.1 0Z" fill="#39431f" opacity=".5"/>
    </g>
  </g>`;
  })
  .join('');

const bodyBase = FRAME === null
  ? ''
  : ` d="${bodyD[clamp(Math.round((FRAME / T) * N), 0, N)]}"`;

const head = `
  <g class="head"${baseTransform(headTrack, 'translate', 0)}>
    ${translateAnim(headTrack)}
    <g${baseTransform(headTrack, 'rotate', 0)}>
      ${rotateAnim(headTrack)}
      <ellipse cx="2" cy="7" rx="45" ry="26" fill="url(#shadowG)"/>
      <path d="M36 0C36-2 32-5 26-8C19-12 10-16 0-16C-12-16-22-10-24 0C-22 10-12 16 0 16C10 16 19 12 26 8C32 5 36 2 36 0Z" fill="url(#headG)" stroke="#3b4527" stroke-width="1"/>
      <path d="M26-8C32-5 34-2 34 0C34 2 32 5 26 8" fill="none" stroke="#cbd99c" stroke-width="1" opacity=".22"/>
      <path d="M31-2C26-5 22-6 17-6M31 2C26 5 22 6 17 6" fill="none" stroke="#3b4527" stroke-width="0.8" opacity=".45"/>
      <path d="M-8-13C1-16 10-14 18-10" fill="none" stroke="#cbd99c" stroke-width="1" opacity=".2"/>
      <ellipse cx="-4" cy="-4" rx="13" ry="8" fill="#b7c585" opacity=".14"/>
      <ellipse cx="14" cy="-8.2" rx="3.4" ry="3.4" fill="#f4e7bd"/>
      <ellipse cx="14" cy="8.2" rx="3.4" ry="3.4" fill="#f4e7bd"/>
      <ellipse cx="14" cy="-8.2" rx="1.1" ry="2.3" fill="#191a11"/>
      <ellipse cx="14" cy="8.2" rx="1.1" ry="2.3" fill="#191a11"/>
      <path d="M8-11.4C10-12.4 12-12.2 13-11.4M8 11.4C10 12.4 12 12.2 13 11.4" fill="none" stroke="#3b4527" stroke-width="0.9" opacity=".55"/>
      <circle cx="29" cy="-2.3" r="0.95" fill="#2b3120"/>
      <circle cx="29" cy="2.3" r="0.95" fill="#2b3120"/>
      <g transform="translate(34 0)">
        <g opacity="0">
          <animate attributeName="opacity" dur="3.6s" repeatCount="indefinite" keyTimes="0;0.6;0.64;0.73;0.77;1" values="0;0;1;1;0;0"/>
          <g>
            <animateTransform attributeName="transform" type="scale" dur="3.6s" repeatCount="indefinite" calcMode="spline" keyTimes="0;0.6;0.68;0.77;1" values="0.4 1;0.4 1;1 1;0.55 1;0.4 1" keySplines="0.3 0 0.5 1;0.3 0 0.5 1;0.3 0 0.5 1;0.3 0 0.5 1"/>
            <path d="M0 0H18M18 0 25-6M18 0 25 6" fill="none" stroke="#df8f8f" stroke-width="1.8" stroke-linecap="round"/>
          </g>
        </g>
      </g>
    </g>
  </g>`;

const mouse = `
  <g class="mouse"${baseTransform(mouseTrack, 'translate', 0)}>
    ${translateAnim(mouseTrack)}
    <g${baseTransform(mouseTrack, 'rotate', 0)}>
      ${rotateAnim(mouseTrack)}
      <g transform="translate(-28 3)" opacity=".0">
        <animate attributeName="opacity" dur="0.95s" repeatCount="indefinite" values="0;.42;0" keyTimes="0;.3;1"/>
        <circle r="5.5" fill="#bcb09a" opacity=".45"/>
        <circle cx="-8" cy="3.5" r="3.6" fill="#bcb09a" opacity=".3"/>
      </g>
      <g transform="translate(-22 -4)" opacity=".0">
        <animate attributeName="opacity" dur="1.3s" repeatCount="indefinite" values="0;.3;0" keyTimes="0;.45;1"/>
        <circle r="3.8" fill="#bcb09a" opacity=".4"/>
      </g>
      <ellipse cx="0" cy="4" rx="31" ry="18" fill="url(#shadowG)"/>

      <g transform="translate(-16 0)">
        <g>
          <animateTransform attributeName="transform" type="rotate" dur="1.15s" repeatCount="indefinite" values="0;7;0;-7;0"/>
          <path d="M0 0Q-13-6-25-2" fill="none" stroke="#ad8f84" stroke-width="3.1" stroke-linecap="round"/>
          <g transform="translate(-25 -2)">
            <g>
              <animateTransform attributeName="transform" type="rotate" dur="0.93s" repeatCount="indefinite" values="0;-8;0;8;0"/>
              <path d="M0 0Q-12 3-22-3" fill="none" stroke="#ad8f84" stroke-width="2.3" stroke-linecap="round"/>
              <g transform="translate(-22 -3)">
                <g>
                  <animateTransform attributeName="transform" type="rotate" dur="1.37s" repeatCount="indefinite" values="0;10;0;-10;0"/>
                  <path d="M0 0Q-9 1-16-4" fill="none" stroke="#ad8f84" stroke-width="1.5" stroke-linecap="round"/>
                </g>
              </g>
            </g>
          </g>
        </g>
      </g>

      <g>
        <animateTransform attributeName="transform" type="translate" dur="0.42s" repeatCount="indefinite" values="0 0;0 -1.1;0 0"/>
        <ellipse cx="9" cy="-11" rx="5.4" ry="3.1" fill="#8d7d70" transform="rotate(-24 9 -11)"/>
        <ellipse cx="9" cy="11" rx="5.4" ry="3.1" fill="#8d7d70" transform="rotate(24 9 11)"/>
        <ellipse cx="-8" cy="-11" rx="5.8" ry="3.4" fill="#8d7d70" transform="rotate(22 -8 -11)"/>
        <ellipse cx="-8" cy="11" rx="5.8" ry="3.4" fill="#8d7d70" transform="rotate(-22 -8 11)"/>

        <ellipse rx="18.5" ry="13" fill="url(#mouseG)" stroke="#7b6c60" stroke-width="1"/>
        <ellipse cx="-2" cy="-3" rx="11" ry="6" fill="#e0d5c7" opacity=".22"/>
        <ellipse cx="14" cy="0" rx="10.5" ry="9" fill="url(#mouseG)" stroke="#7b6c60" stroke-width="0.9"/>

        <circle cx="8" cy="-10" r="5.8" fill="#b6a294" stroke="#89786b" stroke-width="0.8"/>
        <circle cx="8" cy="-10" r="3.1" fill="#d9a8a1"/>
        <circle cx="8" cy="10" r="5.8" fill="#b6a294" stroke="#89786b" stroke-width="0.8"/>
        <circle cx="8" cy="10" r="3.1" fill="#d9a8a1"/>

        <circle cx="17" cy="-4.2" r="1.55" fill="#241f1c"/>
        <circle cx="17" cy="4.2" r="1.55" fill="#241f1c"/>
        <circle cx="24" cy="0" r="2" fill="#d98f8f"/>
        <path d="M23-1 32-7M23 0 33 1M24 1 32 5" fill="none" stroke="#eadfd0" stroke-width="0.7" opacity=".55"/>
      </g>
    </g>
  </g>`;

const GRASS = [
  [72, 92, 1.1, 0.3],
  [121, 452, 0.9, 1.1],
  [1115, 78, 1.0, -0.4],
  [1058, 470, 1.15, 0.7],
  [545, 468, 0.8, 1.6],
  [92, 300, 0.75, -1.2],
  [1135, 255, 0.85, 0.2],
  [660, 60, 0.7, 1.0],
  [300, 470, 0.85, 0.5],
  [990, 468, 0.8, -1.0],
  [380, 68, 0.6, 0.8],
  [760, 468, 0.7, 1.4],
  [1120, 168, 0.7, -0.7],
  [250, 250, 0.6, 1.9],
];

function grass(x, y, s, rot) {
  return `<g transform="translate(${x} ${y}) rotate(${(rot * 180) / Math.PI}) scale(${s})" stroke="#4f5c38" stroke-width="1.4" fill="none" stroke-linecap="round" opacity=".55">
    <path d="M0 0C-2-7-6-10-9-13"/>
    <path d="M0 0C0-8 1-13 3-18"/>
    <path d="M0 0C3-7 7-9 11-11"/>
    <path d="M0 0C-4-3-8-4-12-4"/>
  </g>`;
}

const PEBBLES = [
  [205, 78, 9, 5, 0.4],
  [1002, 92, 7, 4, -0.3],
  [1100, 400, 11, 6, 0.2],
  [178, 415, 8, 5, -0.6],
  [620, 445, 6, 3.5, 0.3],
  [820, 78, 5, 3, 0.1],
  [300, 205, 5, 3, 0.2],
  [880, 262, 7, 4, -0.4],
  [520, 302, 4, 2.5, 0.5],
  [742, 200, 5, 3, 0.1],
  [1040, 330, 6, 3.5, -0.2],
];

function pebble(x, y, rx, ry, rot) {
  return `<g transform="translate(${x} ${y}) rotate(${(rot * 180) / Math.PI})">
    <ellipse rx="${rx}" ry="${ry}" fill="#24261d" stroke="#343728" stroke-width="0.8"/>
    <ellipse cx="${-rx * 0.25}" cy="${-ry * 0.3}" rx="${rx * 0.45}" ry="${ry * 0.32}" fill="#454936" opacity=".65"/>
  </g>`;
}

/* ------------------------------------------------------------------ */
/* Сборка SVG                                                         */
/* ------------------------------------------------------------------ */

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-labelledby="title desc">
  <title id="title">Змея гонится за мышью</title>
  <desc id="desc">Вид сверху: оливковая змея преследует маленькую серую мышь по тёмному полю. Мышь убегает рывками и виляет хвостом, змея повторяет её манёвры. Бесконечный цикл.</desc>
  <defs>
    <radialGradient id="ground" cx="50%" cy="44%" r="80%">
      <stop offset="0" stop-color="#1d2017"/>
      <stop offset="0.62" stop-color="#11130f"/>
      <stop offset="1" stop-color="#080908"/>
    </radialGradient>
    <pattern id="dots" width="28" height="28" patternUnits="userSpaceOnUse">
      <circle cx="14" cy="14" r="0.9" fill="#ffffff" opacity="0.045"/>
      <circle cx="0" cy="0" r="0.6" fill="#ffffff" opacity="0.025"/>
    </pattern>
    <radialGradient id="vig" cx="50%" cy="48%" r="72%">
      <stop offset="0" stop-color="#000000" stop-opacity="0"/>
      <stop offset="0.6" stop-color="#000000" stop-opacity="0"/>
      <stop offset="1" stop-color="#000000" stop-opacity="0.55"/>
    </radialGradient>
    <radialGradient id="shadowG" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="#000000" stop-opacity="0.34"/>
      <stop offset="0.6" stop-color="#000000" stop-opacity="0.16"/>
      <stop offset="1" stop-color="#000000" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="bodyG" x1="0" y1="0" x2="0.65" y2="1">
      <stop offset="0" stop-color="#a6b477"/>
      <stop offset="0.42" stop-color="#85935a"/>
      <stop offset="1" stop-color="#4d5932"/>
    </linearGradient>
    <linearGradient id="headG" x1="0" y1="0" x2="0.8" y2="1">
      <stop offset="0" stop-color="#a3b074"/>
      <stop offset="0.5" stop-color="#7f8d55"/>
      <stop offset="1" stop-color="#505c34"/>
    </linearGradient>
    <linearGradient id="mouseG" x1="0" y1="0" x2="0.35" y2="1">
      <stop offset="0" stop-color="#d6cabb"/>
      <stop offset="0.55" stop-color="#bdae9e"/>
      <stop offset="1" stop-color="#9a8a7d"/>
    </linearGradient>
  </defs>

  <rect width="${W}" height="${H}" fill="url(#ground)"/>
  <rect width="${W}" height="${H}" fill="url(#dots)"/>
  ${GRASS.map((g) => grass(...g)).join('\n  ')}
  ${PEBBLES.map((p) => pebble(...p)).join('\n  ')}

  <g class="snake">
    <path class="body"${bodyBase} fill="url(#bodyG)" stroke="#3c4627" stroke-width="0.9" stroke-linejoin="round">
      <animate attributeName="d" dur="${T}s" repeatCount="indefinite" calcMode="linear" keyTimes="${KEYTIMES}" values="${bodyD.join(';')}"/>
    </path>
    ${bands}
    ${head}
  </g>

  ${mouse}

  <rect width="${W}" height="${H}" fill="url(#vig)"/>
</svg>
`;

writeFileSync(OUT, svg);
console.log(`Готово: ${OUT}, ${(svg.length / 1024).toFixed(1)} KB`);
