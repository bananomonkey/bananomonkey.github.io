/**
 * Генератор README-анимации «две роборуки передают деталь, и она срывается».
 *
 * Сцена: тёмный цех, две двухзвенные роборуки по краям, по центру — подиум.
 *  - левая рука берёт светящийся блок с подиума и несёт его к центру;
 *  - правая рука тянется навстречу и закрывает захват;
 *  - в момент передачи захват правой разжимается, блок падает, бьётся о край
 *    платформы, отскакивает и проваливается в люк;
 *  - руки отдёргиваются, возвращаются домой, блок «материализуется» заново —
 *    цикл замыкается.
 *
 * Вся моторика считается в JS, затем запекается в SVG с SMIL-анимациями:
 * работает внутри <img>, в том числе в GitHub README.
 *
 * Запуск:  node docs/robot-arms-gen.mjs
 * Кадр:    node docs/robot-arms-gen.mjs --frame=6.9 --out=/tmp/a.svg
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
const OUT = argv.out || join(__dirname, 'robot-arms.svg');

const W = 1200;
const H = 520;
const T = 14; // период цикла, секунды
const FPS = 20;
const N = Math.round(T * FPS);
const D2R = Math.PI / 180;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, u) => a + (b - a) * u;
const fmt = (n) => {
  const r = Math.round(n * 100) / 100;
  return Object.is(r, -0) ? '0' : String(r);
};
const smooth = (u) => u * u * (3 - 2 * u);
const smooth5 = (u) => u * u * u * (u * (u * 6 - 15) + 10);

/* ------------------------------------------------------------------ */
/* Кусочно-плавные траектории                                          */
/* ------------------------------------------------------------------ */

// keys: [[time, [x, y]], ...] — между ключами движение по smoothstep.
function trackPoint(keys, t) {
  if (t <= keys[0][0]) return keys[0][1].slice();
  for (let i = 1; i < keys.length; i += 1) {
    const [t1, p1] = keys[i];
    const [t0, p0] = keys[i - 1];
    if (t <= t1) {
      const u = smooth(clamp((t - t0) / (t1 - t0 || 1), 0, 1));
      return [lerp(p0[0], p1[0], u), lerp(p0[1], p1[1], u)];
    }
  }
  return keys[keys.length - 1][1].slice();
}

function trackScalar(keys, t) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i += 1) {
    const [t1, v1] = keys[i];
    const [t0, v0] = keys[i - 1];
    if (t <= t1) {
      const u = smooth(clamp((t - t0) / (t1 - t0 || 1), 0, 1));
      return lerp(v0, v1, u);
    }
  }
  return keys[keys.length - 1][1];
}

/* ------------------------------------------------------------------ */
/* Обратная кинематика двухзвенной руки                                */
/* ------------------------------------------------------------------ */

const L1 = 250;
const L2 = 240;

function ik(bx, by, tx, ty) {
  const dx = tx - bx;
  const dy = ty - by;
  const d = clamp(Math.hypot(dx, dy), Math.abs(L1 - L2) + 2, L1 + L2 - 2);
  const base = Math.atan2(dy, dx);
  const cosE = clamp((d * d - L1 * L1 - L2 * L2) / (2 * L1 * L2), -1, 1);
  const spread = Math.acos(cosE);
  // Два решения (локоть вверх/вниз) — берём то, где локоть выше по экрану.
  let best = null;
  for (const sign of [-1, 1]) {
    const elbow = spread * sign;
    const th1 = base - Math.atan2(L2 * Math.sin(elbow), L1 + L2 * Math.cos(elbow));
    const ey = by + L1 * Math.sin(th1);
    if (!best || ey < best.ey) best = { th1, th2: elbow, ey };
  }
  return { th1: best.th1, th2: best.th2 };
}

/* ------------------------------------------------------------------ */
/* Сцена                                                               */
/* ------------------------------------------------------------------ */

const BASE_L = [140, 420];
const BASE_R = [1060, 420];
const PEDESTAL = [368, 330]; // центр блока на подиуме
const TRANSFER = [600, 240]; // центр блока в момент передачи
const HALF = 28; // половина стороны блока

// Цели левой руки = левая грань блока во время переноса.
const leftKeys = [
  [0.0, [PEDESTAL[0] - HALF, PEDESTAL[1]]],
  [1.2, [PEDESTAL[0] - HALF, PEDESTAL[1]]],
  [1.8, [PEDESTAL[0] - HALF, PEDESTAL[1]]],
  [2.3, [PEDESTAL[0] - HALF, PEDESTAL[1] - 6]],
  [3.1, [392 - HALF, 212]],
  [4.6, [TRANSFER[0] - HALF, TRANSFER[1]]],
  [6.2, [TRANSFER[0] - HALF, TRANSFER[1]]],
  [6.9, [492, 168]],
  [7.7, [470, 268]],
  [10.2, [PEDESTAL[0] - HALF, PEDESTAL[1]]],
  [T, [PEDESTAL[0] - HALF, PEDESTAL[1]]],
];

const rightKeys = [
  [0.0, [900, 330]],
  [3.5, [900, 330]],
  [4.6, [TRANSFER[0] + HALF, TRANSFER[1]]],
  [6.2, [TRANSFER[0] + HALF, TRANSFER[1]]],
  [6.55, [762, 150]],
  [7.3, [790, 224]],
  [9.3, [900, 330]],
  [T, [900, 330]],
];

// Центр блока: подиум → подъём → дуга к центру → передача.
const carryKeys = [
  [0.0, PEDESTAL],
  [2.3, PEDESTAL],
  [3.1, [392, 212]],
  [4.6, TRANSFER],
  [6.2, TRANSFER],
];

function idleBob(t, amp = 4, cycles = 1) {
  return Math.sin((t / T) * Math.PI * 2 * cycles) * amp;
}

/* --- срыв и падение ------------------------------------------------- */

const RELEASE_T = 6.2;
const G = 1100;
const IMPACT_Y = 440;
const bounceAt = (() => {
  // 240 + 60τ + 550τ² = 440
  const a = G / 2;
  const b = 60;
  const c = 240 - IMPACT_Y;
  return (-b + Math.sqrt(b * b - 4 * a * c)) / (2 * a);
})();
const IMPACT_X = TRANSFER[0] - 25 * bounceAt;
const IMPACT_T = RELEASE_T + bounceAt;

function fallState(t) {
  const tau = t - RELEASE_T;
  if (tau < 0) return null;
  if (tau <= bounceAt) {
    return {
      x: TRANSFER[0] - 25 * tau,
      y: TRANSFER[1] + 60 * tau + (G / 2) * tau * tau,
      spin: -120 * tau,
      visible: true,
    };
  }
  const t2 = tau - bounceAt;
  const vx = 150;
  const vy0 = -300;
  const x = IMPACT_X + vx * t2;
  const y = IMPACT_Y + vy0 * t2 + (G / 2) * t2 * t2;
  return {
    x,
    y,
    spin: -120 * bounceAt - 280 * t2,
    visible: y < H + 70,
  };
}

/* ------------------------------------------------------------------ */
/* Покадровый расчёт                                                   */
/* ------------------------------------------------------------------ */

const times = [];
for (let i = 0; i <= N; i += 1) times.push((i * T) / N);

const leftAng = [];
const rightAng = [];
const leftPts = [];
const rightPts = [];
const crateFrames = [];
const leftJaw = [];
const rightJaw = [];

const jawLeftKeys = [
  [0, 1],
  [1.35, 1],
  [1.8, 0],
  [6.2, 0],
  [6.5, 1],
  [T, 1],
];
const jawRightKeys = [
  [0, 1],
  [4.35, 1],
  [4.75, 0],
  [6.18, 0],
  [6.4, 0.55],
  [6.8, 1],
  [T, 1],
];

function unwrapInto(list, a) {
  let v = a;
  const prev = list.length ? list[list.length - 1] : a;
  while (v - prev > Math.PI) v -= Math.PI * 2;
  while (v - prev < -Math.PI) v += Math.PI * 2;
  list.push(v);
}

for (let i = 0; i <= N; i += 1) {
  const t = times[i];

  const lp = trackPoint(leftKeys, t);
  lp[1] += idleBob(t, 3) * (t < 1.2 || t > 10.2 ? 1 : 0.25);
  const rp = trackPoint(rightKeys, t);
  rp[1] += idleBob(t, 3, 1) * (t < 3.5 || t > 9.3 ? 1 : 0.2);

  leftPts.push(lp);
  rightPts.push(rp);

  const l = ik(BASE_L[0], BASE_L[1], lp[0], lp[1]);
  const r = ik(BASE_R[0], BASE_R[1], rp[0], rp[1]);
  unwrapInto(leftAng, l.th1);
  unwrapInto(rightAng, r.th1);
  // Вторые углы храним отдельными массивами через объект-обёртку.
  if (!leftAng.th2) leftAng.th2 = [];
  if (!rightAng.th2) rightAng.th2 = [];
  leftAng.th2.push(l.th2 - L1 * 0); // без накопления: диапазон мал
  rightAng.th2.push(r.th2);

  leftJaw.push(trackScalar(jawLeftKeys, t));
  rightJaw.push(trackScalar(jawRightKeys, t));

  // Блок
  let cx;
  let cy;
  let spin = 0;
  let opacity = 1;
  let scale = 1;

  if (t <= RELEASE_T) {
    const p = trackPoint(carryKeys, t);
    cx = p[0];
    cy = p[1] + idleBob(t, 1.6, 1) * 0.3;
  } else {
    const f = fallState(t);
    cx = f.x;
    cy = f.y;
    spin = f.spin;
    opacity = f.visible ? 1 : 0;
  }

  // Появление нового блока ближе к концу цикла.
  if (t >= 11.7) {
    const u = smooth(clamp((t - 11.7) / 0.55, 0, 1));
    const p = trackPoint(carryKeys, 0);
    cx = p[0];
    cy = p[1];
    opacity = u;
    scale = lerp(0.42, 1, u);
    spin = 0;
  }
  if (t < 0.001) {
    const p = trackPoint(carryKeys, 0);
    cx = p[0];
    cy = p[1];
    opacity = 1;
    scale = 1;
    spin = 0;
  }

  crateFrames.push({ x: cx, y: cy, spin, opacity, scale });
}

/* ------------------------------------------------------------------ */
/* Проверки                                                            */
/* ------------------------------------------------------------------ */

let minReach = Infinity;
for (const [base, pts] of [[BASE_L, leftPts], [BASE_R, rightPts]]) {
  for (const p of pts) minReach = Math.min(minReach, Math.hypot(p[0] - base[0], p[1] - base[1]));
}

const closure = Math.max(
  Math.abs(leftAng[0] - leftAng[N]),
  Math.abs(rightAng[0] - rightAng[N]),
  Math.abs(crateFrames[0].x - crateFrames[N].x),
  Math.abs(crateFrames[0].y - crateFrames[N].y),
  Math.abs(leftJaw[0] - leftJaw[N]),
  Math.abs(rightJaw[0] - rightJaw[N])
);

console.log(`Срыв: t=${RELEASE_T}s, удар о платформу: t=${IMPACT_T.toFixed(2)}s (${IMPACT_X.toFixed(0)}, ${IMPACT_Y})`);
console.log(`Минимальная дистанция до базы: ${minReach.toFixed(0)} px (min ${Math.abs(L1 - L2)})`);
console.log(`Стык цикла: ${closure.toFixed(6)}`);

if (closure > 0.01) throw new Error('Цикл не замыкается — проверьте ключи траекторий.');

/* ------------------------------------------------------------------ */
/* SVG-хелперы                                                         */
/* ------------------------------------------------------------------ */

const KEYTIMES = times.map((_, i) => (i / N).toFixed(5)).join(';');
const frameIndex = FRAME === null ? 0 : clamp(Math.round((FRAME / T) * N), 0, N);

function rotAnim(list) {
  return `<animateTransform attributeName="transform" type="rotate" dur="${T}s" repeatCount="indefinite" calcMode="linear" keyTimes="${KEYTIMES}" values="${list
    .map((a) => fmt((a * 180) / Math.PI))
    .join(';')}"/>`;
}

function staticRot(list) {
  return FRAME === null ? '' : ` transform="rotate(${fmt((list[frameIndex] * 180) / Math.PI)})"`;
}

/* ------------------------------------------------------------------ */
/* Арт рук                                                             */
/* ------------------------------------------------------------------ */

function armMarkup(base, th1, th2, jawList, side) {
  // side = 1 — рука смотрит вправо, -1 — влево (зеркалим арт).
  const flip = '';
  return `
  <g transform="translate(${base[0]} ${base[1]})${flip}">
    <g${staticRot(th1)}>
      ${rotAnim(th1)}
      <circle r="42" fill="url(#padG)" stroke="#3a4048" stroke-width="2"/>
      <circle r="26" fill="url(#jointG)" stroke="#4a525c" stroke-width="1.5"/>
      <circle r="11" fill="#15171b" stroke="#5b646f" stroke-width="1.4"/>
      <path d="M14 -34 H${L1 - 24} a10 10 0 0 1 10 10 v48 a10 10 0 0 1 -10 10 H14 Z" fill="url(#armG)" stroke="#2b3037" stroke-width="1.2"/>
      <path d="M20 -30 H${L1 - 26}" stroke="#9aa3ad" stroke-width="2.2" opacity=".28"/>
      <path d="M20 28 H${L1 - 26}" stroke="#0b0d10" stroke-width="3" opacity=".5"/>

      <g transform="translate(${L1} 0)">
        <g${staticRot(th2)}>
          ${rotAnim(th2)}
          <circle r="30" fill="url(#jointG)" stroke="#4a525c" stroke-width="1.5"/>
          <circle r="13" fill="#14161a" stroke="#5b646f" stroke-width="1.3"/>
          <path d="M16 -26 H${L2 - 30} a9 9 0 0 1 9 9 v34 a9 9 0 0 1 -9 9 H16 Z" fill="url(#armG)" stroke="#2b3037" stroke-width="1.2"/>
          <path d="M20 -22 H${L2 - 32}" stroke="#9aa3ad" stroke-width="2" opacity=".26"/>

          <g transform="translate(${L2} 0)">
            <rect x="-2" y="-24" width="16" height="48" rx="6" fill="url(#jointG)" stroke="#4a525c" stroke-width="1.4"/>
            <circle r="19" fill="url(#jointG)" stroke="#4a525c" stroke-width="1.4"/>
            <circle r="8" fill="#15171b" stroke="#5b646f" stroke-width="1.2"/>
            <circle cx="0" cy="-12" r="1.8" fill="#e8b56a" opacity=".55"/>
            <circle cx="0" cy="12" r="1.8" fill="#e8b56a" opacity=".55"/>
            <g data-jaw="top" transform="translate(12 -26)">
              <g transform="rotate(${fmt(-jawList[frameIndex] * 18)} 0 0)">
                <animateTransform attributeName="transform" type="rotate" dur="${T}s" repeatCount="indefinite" calcMode="linear" keyTimes="${KEYTIMES}" values="${jawList
                  .map((v) => fmt(-v * 18))
                  .join(';')}"/>
                <path d="M-4 -7 L26 -6 Q36 -5 38 0 L34 7 L-2 6 Z" fill="url(#jawG)" stroke="#2b3037" stroke-width="1"/>
                <path d="M30 -2 L36 -1" stroke="#e8b56a" stroke-width="2.4" stroke-linecap="round" opacity=".7"/>
              </g>
            </g>
            <g data-jaw="bottom" transform="translate(12 26)">
              <g transform="rotate(${fmt(jawList[frameIndex] * 18)} 0 0)">
                <animateTransform attributeName="transform" type="rotate" dur="${T}s" repeatCount="indefinite" calcMode="linear" keyTimes="${KEYTIMES}" values="${jawList
                  .map((v) => fmt(v * 18))
                  .join(';')}"/>
                <path d="M-4 7 L26 6 Q36 5 38 0 L34 -7 L-2 -6 Z" fill="url(#jawG)" stroke="#2b3037" stroke-width="1"/>
                <path d="M30 2 L36 1" stroke="#e8b56a" stroke-width="2.4" stroke-linecap="round" opacity=".7"/>
              </g>
            </g>
          </g>
        </g>
      </g>
    </g>
  </g>`;
}

/* ------------------------------------------------------------------ */
/* Пыль и искры от удара                                               */
/* ------------------------------------------------------------------ */

const dust = [];
const SPARKS = [
  [-38, -8, -210, -260, 2.6],
  [30, -10, 200, -300, 2.2],
  [-16, -14, -90, -340, 3.0],
  [46, -4, 300, -180, 2.0],
  [-52, 0, -320, -150, 2.4],
];
for (let i = 0; i <= N; i += 1) {
  const t = times[i];
  const tau = t - IMPACT_T;
  dust.push(tau >= 0 && tau < 0.75 ? Math.sin((tau / 0.75) * Math.PI) : 0);
}
const dustOpacity = dust.map((v) => fmt(v * 0.55)).join(';');
const dustScale = dust.map((v, i) => fmt(0.35 + (i / N >= IMPACT_T / T ? clamp((times[i] - IMPACT_T) / 0.75, 0, 1) : 0) * 1.5)).join(';');

const sparkMarkup = SPARKS.map(([dx, dy, vx, vy, r]) => {
  const pts = [];
  for (let i = 0; i <= N; i += 1) {
    const tau = times[i] - IMPACT_T;
    if (tau < 0) pts.push(`${IMPACT_X} ${IMPACT_Y}`);
    else {
      const k = tau;
      pts.push(`${fmt(IMPACT_X + dx + vx * k)} ${fmt(IMPACT_Y + dy + vy * k + 0.5 * G * k * k)}`);
    }
  }
  const op = [];
  for (let i = 0; i <= N; i += 1) {
    const tau = times[i] - IMPACT_T;
    op.push(tau >= 0 && tau < 0.5 ? fmt((1 - tau / 0.5) * 0.9) : '0');
  }
  return `
    <g>
      <animateTransform attributeName="transform" type="translate" dur="${T}s" repeatCount="indefinite" calcMode="linear" keyTimes="${KEYTIMES}" values="${pts.join(';')}"/>
      <circle r="${r}" fill="#ffcf82" opacity="0">
        <animate attributeName="opacity" dur="${T}s" repeatCount="indefinite" calcMode="linear" keyTimes="${KEYTIMES}" values="${op.join(';')}"/>
      </circle>
    </g>`;
}).join('');

/* ------------------------------------------------------------------ */
/* Блок                                                                */
/* ------------------------------------------------------------------ */

const crateBase = FRAME === null ? '' : ` transform="translate(${fmt(crateFrames[frameIndex].x)} ${fmt(crateFrames[frameIndex].y)})"`;
const crateSpinBase = FRAME === null ? '' : ` transform="rotate(${fmt(crateFrames[frameIndex].spin)})"`;
const crateScaleBase = FRAME === null ? '' : ` transform="scale(${fmt(crateFrames[frameIndex].scale)})"`;
const crateOpacityBase = FRAME === null ? '' : ` opacity="${fmt(crateFrames[frameIndex].opacity)}"`;

const crateMarkup = `
  <g class="crate"${crateBase}>
    <animateTransform attributeName="transform" type="translate" dur="${T}s" repeatCount="indefinite" calcMode="linear" keyTimes="${KEYTIMES}" values="${crateFrames
      .map((f) => `${fmt(f.x)} ${fmt(f.y)}`)
      .join(';')}"/>
    <g${crateSpinBase}>
      <animateTransform attributeName="transform" type="rotate" dur="${T}s" repeatCount="indefinite" calcMode="linear" keyTimes="${KEYTIMES}" values="${crateFrames
        .map((f) => fmt(f.spin))
        .join(';')}"/>
      <g${crateScaleBase}>
        <animateTransform attributeName="transform" type="scale" dur="${T}s" repeatCount="indefinite" calcMode="linear" keyTimes="${KEYTIMES}" values="${crateFrames
          .map((f) => fmt(f.scale))
          .join(';')}"/>
        <g${crateOpacityBase}>
          <animate attributeName="opacity" dur="${T}s" repeatCount="indefinite" calcMode="linear" keyTimes="${KEYTIMES}" values="${crateFrames
            .map((f) => fmt(f.opacity))
            .join(';')}"/>
          <rect x="${-HALF}" y="${-HALF}" width="${HALF * 2}" height="${HALF * 2}" rx="7" fill="url(#crateG)" stroke="#8a5a25" stroke-width="1.4"/>
          <rect x="${-HALF + 6}" y="${-HALF + 6}" width="${HALF * 2 - 12}" height="${HALF * 2 - 12}" rx="4" fill="none" stroke="#ffd79a" stroke-width="1" opacity=".35"/>
          <rect x="${-HALF}" y="-9" width="${HALF * 2}" height="18" fill="#211a12" opacity=".45"/>
          <rect x="-9" y="${-HALF}" width="18" height="${HALF * 2}" fill="#211a12" opacity=".3"/>
          <circle r="9" fill="#ffcf82"/>
          <circle r="4.2" fill="#fff3dc"/>
          <path d="M-14 -22 L-22 -14 M14 -22 L22 -14" stroke="#c98b43" stroke-width="2" stroke-linecap="round" opacity=".8"/>
        </g>
      </g>
    </g>
    <ellipse cx="0" cy="${HALF + 6}" rx="${HALF * 0.92}" ry="9" fill="url(#shadowG)" opacity="${fmt(FRAME === null ? 1 : 0)}">
      <animate attributeName="opacity" dur="${T}s" repeatCount="indefinite" calcMode="linear" keyTimes="${KEYTIMES}" values="${crateFrames
        .map((f) => (f.y < 400 && f.opacity > 0.5 ? '0.32' : '0'))
        .join(';')}"/>
    </ellipse>
  </g>`;

/* ------------------------------------------------------------------ */
/* Фон                                                                 */
/* ------------------------------------------------------------------ */

const GRID = (() => {
  const lines = [];
  for (let x = 60; x < W; x += 60) {
    lines.push(`<path d="M${x} 300 V452" stroke="#ffffff" stroke-width="1" opacity=".028"/>`);
  }
  for (let i = 0; i < 8; i += 1) {
    const y = 300 + i * i * 3.2;
    if (y < 452) lines.push(`<path d="M0 ${y} H${W}" stroke="#ffffff" stroke-width="1" opacity=".028"/>`);
  }
  return lines.join('');
})();

const LAMPS = Array.from({ length: 9 }, (_, i) => {
  const x = 90 + i * 128;
  return `<g transform="translate(${x} 58)">
    <rect x="-15" y="-7" width="30" height="14" rx="4" fill="#1a1d21" stroke="#2c3238" stroke-width="1.2"/>
    <rect x="-10" y="-2" width="20" height="4" rx="2" fill="#e8b56a" opacity=".5">
      <animate attributeName="opacity" dur="${(2.4 + i * 0.31).toFixed(2)}s" repeatCount="indefinite" values=".28;.6;.28"/>
    </rect>
  </g>`;
}).join('');

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-labelledby="title desc">
  <title id="title">Две роборуки передают деталь, и она срывается</title>
  <desc id="desc">Тёмный цех: левая роборука снимает светящийся блок с подиума и передаёт его правой, но захват разжимается — блок падает, отскакивает от края платформы и проваливается в люк. Бесконечный цикл.</desc>
  <defs>
    <radialGradient id="bgG" cx="50%" cy="42%" r="78%">
      <stop offset="0" stop-color="#1b1f24"/>
      <stop offset="0.62" stop-color="#101317"/>
      <stop offset="1" stop-color="#07090b"/>
    </radialGradient>
    <radialGradient id="vign" cx="50%" cy="46%" r="74%">
      <stop offset="0" stop-color="#000" stop-opacity="0"/>
      <stop offset="0.62" stop-color="#000" stop-opacity="0"/>
      <stop offset="1" stop-color="#000" stop-opacity=".6"/>
    </radialGradient>
    <linearGradient id="armG" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#7b848f"/>
      <stop offset="0.38" stop-color="#4d555f"/>
      <stop offset="1" stop-color="#262b31"/>
    </linearGradient>
    <linearGradient id="jawG" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#9aa3ad"/>
      <stop offset="1" stop-color="#3a4048"/>
    </linearGradient>
    <radialGradient id="jointG" cx="38%" cy="34%" r="70%">
      <stop offset="0" stop-color="#889099"/>
      <stop offset="0.55" stop-color="#4a525c"/>
      <stop offset="1" stop-color="#22272d"/>
    </radialGradient>
    <radialGradient id="padG" cx="38%" cy="34%" r="72%">
      <stop offset="0" stop-color="#3a4149"/>
      <stop offset="1" stop-color="#181c21"/>
    </radialGradient>
    <linearGradient id="floorG" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#23282e"/>
      <stop offset="1" stop-color="#0c0e11"/>
    </linearGradient>
    <linearGradient id="pedG" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#2b3138"/>
      <stop offset="1" stop-color="#14171b"/>
    </linearGradient>
    <linearGradient id="crateG" x1="0" y1="0" x2="0.7" y2="1">
      <stop offset="0" stop-color="#ffd08a"/>
      <stop offset="0.5" stop-color="#e8a94f"/>
      <stop offset="1" stop-color="#a8691f"/>
    </linearGradient>
    <radialGradient id="glowG" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="#ffcf82" stop-opacity=".55"/>
      <stop offset="0.5" stop-color="#ffb45a" stop-opacity=".16"/>
      <stop offset="1" stop-color="#ffb45a" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="shadowG" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="#000" stop-opacity=".5"/>
      <stop offset="0.6" stop-color="#000" stop-opacity=".22"/>
      <stop offset="1" stop-color="#000" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="voidG" cx="50%" cy="0%" r="90%">
      <stop offset="0" stop-color="#000" stop-opacity=".85"/>
      <stop offset="0.55" stop-color="#05070a" stop-opacity=".9"/>
      <stop offset="1" stop-color="#000" stop-opacity=".55"/>
    </radialGradient>
  </defs>

  <rect width="${W}" height="${H}" fill="url(#bgG)"/>
  ${GRID}
  ${LAMPS}

  <!-- подиум -->
  <g transform="translate(${PEDESTAL[0]} 0)">
    <ellipse cx="0" cy="452" rx="96" ry="16" fill="url(#shadowG)"/>
    <rect x="-62" y="358" width="124" height="94" rx="8" fill="url(#pedG)" stroke="#2f353c" stroke-width="1.4"/>
    <rect x="-50" y="348" width="100" height="14" rx="5" fill="#333a42" stroke="#454d57" stroke-width="1.2"/>
    <rect x="-34" y="370" width="68" height="8" rx="4" fill="#e8b56a" opacity=".28"/>
    <circle cx="0" cy="404" r="5" fill="#e8b56a" opacity=".7">
      <animate attributeName="opacity" dur="2.2s" repeatCount="indefinite" values=".2;.85;.2"/>
    </circle>
  </g>

  <!-- пол и люк -->
  <g>
    <path d="M0 440 H640 V520 H0 Z" fill="url(#floorG)"/>
    <path d="M900 440 H${W} V520 H900 Z" fill="url(#floorG)"/>
    <path d="M0 440 H640" stroke="#3b424a" stroke-width="3"/>
    <path d="M900 440 H${W}" stroke="#3b424a" stroke-width="3"/>
    <path d="M0 452 H640" stroke="#e8b56a" stroke-width="2" opacity=".22"/>
    <path d="M900 452 H${W}" stroke="#e8b56a" stroke-width="2" opacity=".22"/>
    <path d="M640 440 H900 V520 H640 Z" fill="url(#voidG)"/>
    <path d="M640 440 H900" stroke="#4a525c" stroke-width="2" opacity=".5"/>
    <g opacity=".5">
      <path d="M660 466 H884" stroke="#e8b56a" stroke-width="1.4" stroke-dasharray="10 12" opacity=".5"/>
      <path d="M676 492 H868" stroke="#e8b56a" stroke-width="1.2" stroke-dasharray="8 14" opacity=".28"/>
    </g>
  </g>

  <!-- тени рук -->
  <ellipse cx="${BASE_L[0] + 160}" cy="446" rx="230" ry="12" fill="url(#shadowG)"/>
  <ellipse cx="${BASE_R[0] - 160}" cy="446" rx="230" ry="12" fill="url(#shadowG)"/>

  <!-- свечение блока -->
  <g class="crate-glow"${crateBase}>
    <animateTransform attributeName="transform" type="translate" dur="${T}s" repeatCount="indefinite" calcMode="linear" keyTimes="${KEYTIMES}" values="${crateFrames
      .map((f) => `${fmt(f.x)} ${fmt(f.y)}`)
      .join(';')}"/>
    <g opacity="${fmt(FRAME === null ? 1 : 0)}">
      <animate attributeName="opacity" dur="${T}s" repeatCount="indefinite" calcMode="linear" keyTimes="${KEYTIMES}" values="${crateFrames
        .map((f) => (f.y < 470 ? fmt(0.75 * f.opacity) : '0'))
        .join(';')}"/>
      <circle r="86" fill="url(#glowG)"/>
    </g>
  </g>

  <!-- пыль от удара -->
  <g transform="translate(${fmt(IMPACT_X)} ${IMPACT_Y})">
    <g>
      <animateTransform attributeName="transform" type="scale" dur="${T}s" repeatCount="indefinite" calcMode="linear" keyTimes="${KEYTIMES}" values="${dustScale}"/>
      <circle r="34" fill="#cbb79a" opacity="0">
        <animate attributeName="opacity" dur="${T}s" repeatCount="indefinite" calcMode="linear" keyTimes="${KEYTIMES}" values="${dustOpacity}"/>
      </circle>
    </g>
    ${sparkMarkup}
  </g>

  <!-- руки -->
  ${armMarkup(BASE_L, leftAng, leftAng.th2, leftJaw, 1)}
  ${armMarkup(BASE_R, rightAng, rightAng.th2, rightJaw, -1)}

  <!-- блок -->
  ${crateMarkup}

  <rect width="${W}" height="${H}" fill="url(#vig)"/>
</svg>
`;

writeFileSync(OUT, svg);
console.log(`Готово: ${OUT}, ${(svg.length / 1024).toFixed(1)} KB`);
