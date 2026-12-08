/**
 * Генератор анимации «боя двух танков» для README.
 *
 * Идея: танки не «нарисованы по ключевым кадрам вручную», а живут
 * в маленькой top-down симуляции. У каждого есть патрульная траектория,
 * башня наводится на соперника с упреждением, а от каждого снаряда
 * танк делает рывок в сторону. Снаряды всегда проходят мимо — попасть
 * физически невозможно, поэтому бой бесконечный.
 *
 * Скрипт считает симуляцию (14 секунд, 30 fps) и запекает её в
 * самодостаточный SVG: SMIL-анимации работают прямо в <img> на GitHub.
 *
 * Запуск:  node docs/tank-battle-gen.mjs
 */

import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));

const W = 1200;
const H = 520;
const T = 14; // длина идеального цикла, секунды
const FPS = 30;
const N = T * FPS;

// --frame=2.4  — отрисовать статичный кадр (для проверки через ffmpeg),
// --out=...    — куда сохранить SVG.
const frameArg = process.argv.find((a) => a.startsWith('--frame='));
const FRAME = frameArg ? Number(frameArg.slice(8)) : 0;
const outArg = process.argv.find((a) => a.startsWith('--out='));
const OUT = outArg ? outArg.slice(6) : join(dirname(fileURLToPath(import.meta.url)), 'tank-battle.svg');
const TAU = Math.PI * 2;
const w = TAU / T;

const BULLET_SPEED = 760; // px/s
const DODGE = 62; // боковой рывок, px
const TRACK_RANGE = 1500;

const ARENA = { x: 32, y: 32, w: W - 64, h: H - 64 };

// Бетонные укрытия и ящики. Танки катаются по открытым коридорам,
// а снаряды, промахнувшись, высекают искры из этих стен.
const WALLS = [
  { x: 560, y: 32, w: 80, h: 98, r: 6 }, // верхняя колонна
  { x: 560, y: 390, w: 80, h: 98, r: 6 }, // нижняя колонна
  { x: 44, y: 120, w: 34, h: 170, r: 5 }, // левый парапет
  { x: 1122, y: 230, w: 34, h: 170, r: 5 }, // правый парапет
  { x: 300, y: 32, w: 120, h: 28, r: 4 }, // верхняя балка
  { x: 780, y: 460, w: 120, h: 28, r: 4 }, // нижняя балка
  { x: 462, y: 64, w: 34, h: 34, r: 3 }, // ящик
  { x: 486, y: 82, w: 22, h: 22, r: 3 }, // ящик поменьше
  { x: 704, y: 422, w: 34, h: 34, r: 3 }, // ящик
];

const rad = (d) => (d * Math.PI) / 180;
const deg = (r) => (r * 180) / Math.PI;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const len = (x, y) => Math.hypot(x, y);
const fmt = (n) => {
  const r = Math.round(n * 100) / 100;
  return Object.is(r, -0) ? '0' : String(r);
};

/* ------------------------------------------------------------------ */
/* Патрульные траектории                                              */
/* ------------------------------------------------------------------ */

// Плавные замкнутые кривые: основной круг + небольшая восьмёрка.
// Все гармоники кратны 2π/T, поэтому позиция в t=T совпадает с t=0.
const BASE = {
  A: (t) => ({
    x: 320 + 88 * Math.sin(w * t) + 14 * Math.sin(3 * w * t + 1.2),
    y: 285 + 76 * Math.sin(2 * w * t + 0.6) + 10 * Math.sin(w * t + 2.0),
  }),
  B: (t) => ({
    x: 880 + 92 * Math.sin(w * t + Math.PI) + 12 * Math.sin(3 * w * t + 0.4),
    y: 255 + 74 * Math.sin(2 * w * t + Math.PI + 0.9) + 8 * Math.sin(w * t + 1.0),
  }),
};

const other = (who) => (who === 'A' ? 'B' : 'A');

// Рывки уклонения. Каждый снаряд добавляет своей цели короткий
// боковой импульс с центром в момент подлёта.
const PULSES = { A: [], B: [] };

function pos(who, t) {
  const p = BASE[who](t);
  for (const d of PULSES[who]) {
    const dt = t - d.t;
    if (Math.abs(dt) >= d.half) continue;
    const u = (dt + d.half) / (2 * d.half); // 0..1
    const k = Math.sin(Math.PI * u) ** 2; // 0 → 1 → 0
    p.x += d.vx * k;
    p.y += d.vy * k;
  }
  return p;
}

/* ------------------------------------------------------------------ */
/* Геометрия: луч и стены                                             */
/* ------------------------------------------------------------------ */

function rayRect(ox, oy, dx, dy, r) {
  // slab-метод; возвращает t входа в прямоугольник или Infinity
  let tmin = -Infinity;
  let tmax = Infinity;
  const axes = [
    [ox, dx, r.x, r.x + r.w],
    [oy, dy, r.y, r.y + r.h],
  ];
  for (const [o, d, lo, hi] of axes) {
    if (Math.abs(d) < 1e-9) {
      if (o < lo || o > hi) return Infinity;
      continue;
    }
    let t1 = (lo - o) / d;
    let t2 = (hi - o) / d;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return Infinity;
  }
  return tmin > 0.001 ? tmin : Infinity;
}

function raycast(ox, oy, dx, dy) {
  let best = Infinity;
  for (const wall of WALLS) {
    const t = rayRect(ox, oy, dx, dy, wall);
    if (t < best) best = t;
  }
  // границы арены
  const bounds = [
    [ox, dx, ARENA.x],
    [ox, dx, ARENA.x + ARENA.w],
    [oy, dy, ARENA.y],
    [oy, dy, ARENA.y + ARENA.h],
  ];
  for (const [o, d, edge] of bounds) {
    if (Math.abs(d) < 1e-9) continue;
    const t = (edge - o) / d;
    if (t > 0.001 && t < best) best = t;
  }
  if (!Number.isFinite(best)) best = TRACK_RANGE;
  return Math.min(best, TRACK_RANGE);
}

/* ------------------------------------------------------------------ */
/* Расписание выстрелов                                               */
/* ------------------------------------------------------------------ */

// side — в какую сторону уходит цель (относительно линии огня),
// back — чуть откатывается вдоль линии, чтобы движения не были одинаковыми.
const PLAN = [
  { shooter: 'A', t: 1.15, side: 1, back: 8 },
  { shooter: 'B', t: 3.35, side: -1, back: 12 },
  { shooter: 'A', t: 5.15, side: 1, back: 4 },
  { shooter: 'B', t: 7.55, side: 1, back: 10 },
  { shooter: 'A', t: 9.45, side: -1, back: 12 },
  { shooter: 'B', t: 11.85, side: -1, back: 6 },
];

const shots = [];

for (const plan of PLAN) {
  const shooter = plan.shooter;
  const target = other(shooter);
  const from = pos(shooter, plan.t); // импульсы на стрелка сейчас не действуют
  let flight = 0.8;
  let aim;

  // Упреждение: целимся туда, где цель будет через время полёта снаряда.
  for (let i = 0; i < 4; i += 1) {
    aim = BASE[target](plan.t + flight);
    const d = len(aim.x - from.x, aim.y - from.y);
    flight = d / BULLET_SPEED;
  }

  const dx = (aim.x - from.x) / len(aim.x - from.x, aim.y - from.y);
  const dy = (aim.y - from.y) / len(aim.x - from.x, aim.y - from.y);
  const muzzle = { x: from.x + dx * 44, y: from.y + dy * 44 };

  // Цель уходит вбок от линии огня — именно поэтому снаряд не попадает.
  const px = -dy;
  const py = dx;
  PULSES[target].push({
    t: plan.t + flight,
    half: 0.62,
    vx: px * plan.side * DODGE + dx * plan.back,
    vy: py * plan.side * DODGE + dy * plan.back,
  });

  const distance = raycast(muzzle.x, muzzle.y, dx, dy);
  shots.push({
    ...plan,
    target,
    angle: Math.atan2(dy, dx),
    muzzle,
    end: { x: muzzle.x + dx * distance, y: muzzle.y + dy * distance },
    fire: plan.t,
    impact: plan.t + distance / BULLET_SPEED,
    flight,
  });
}

/* ------------------------------------------------------------------ */
/* Наведение и углы                                                   */
/* ------------------------------------------------------------------ */

function hullAngle(who, t) {
  const self = pos(who, t);
  const foe = pos(other(who), t);
  let a = Math.atan2(foe.y - self.y, foe.x - self.x);
  if (who === 'B' && a < 0) a += TAU; // держим угол непрерывным около π
  a += 0.07 * Math.sin(3 * w * t + (who === 'A' ? 0.4 : 2.1));
  return a;
}

function turretAngle(who, t) {
  const self = pos(who, t);
  let lead = 0.72;
  let aim;
  // Башня целится в «расчётную» точку, не подглядывая за рывком.
  // Именно поэтому снаряд уходит в молоко, когда цель смещается.
  for (let i = 0; i < 3; i += 1) {
    aim = BASE[other(who)](t + lead);
    lead = len(aim.x - self.x, aim.y - self.y) / BULLET_SPEED;
  }
  let a = Math.atan2(aim.y - self.y, aim.x - self.x);
  if (who === 'B' && a < 0) a += TAU;
  return a;
}

/* ------------------------------------------------------------------ */
/* Проверка честности боя                                             */
/* ------------------------------------------------------------------ */

let worst = Infinity;
for (const shot of shots) {
  const dx = (shot.end.x - shot.muzzle.x) / len(shot.end.x - shot.muzzle.x, shot.end.y - shot.muzzle.y);
  const dy = (shot.end.y - shot.muzzle.y) / len(shot.end.x - shot.muzzle.x, shot.end.y - shot.muzzle.y);
  const total = len(shot.end.x - shot.muzzle.x, shot.end.y - shot.muzzle.y);
  for (let s = 0; s <= total; s += 4) {
    const t = shot.fire + s / BULLET_SPEED;
    const b = shot.muzzle.x + dx * s;
    const c = shot.muzzle.y + dy * s;
    const p = pos(shot.target, t);
    worst = Math.min(worst, len(p.x - b, p.y - c));
  }
}
console.log(`Минимальная дистанция «снаряд — борт»: ${worst.toFixed(1)} px`);
if (worst < 36) {
  throw new Error('Снаряд задел танк — увеличьте DODGE или уменьшите скорость снаряда.');
}

/* ------------------------------------------------------------------ */
/* Сэмплирование для SVG                                              */
/* ------------------------------------------------------------------ */

function series(who) {
  const translate = [];
  const hull = [];
  const turret = [];
  for (let i = 0; i <= N; i += 1) {
    const t = (i * T) / N;
    const p = pos(who, t);
    const h = hullAngle(who, t);
    translate.push(`${fmt(p.x)} ${fmt(p.y)}`);
    hull.push(fmt(deg(h)));
    turret.push(fmt(deg(turretAngle(who, t) - h)));
  }
  // гарантируем бесшовный стык цикла
  translate[N] = translate[0];
  hull[N] = hull[0];
  turret[N] = turret[0];
  return { translate: translate.join(';'), hull: hull.join(';'), turret: turret.join(';') };
}

const keyTimes = Array.from({ length: N + 1 }, (_, i) => (i / N).toFixed(5)).join(';');
const tracks = { A: series('A'), B: series('B') };

/* ------------------------------------------------------------------ */
/* Мелкие анимации                                                    */
/* ------------------------------------------------------------------ */

function pulseTimeline(events, valuesFor) {
  // events: [{t, ...}] в секундах. Возвращает keyTimes/values для SMIL.
  const kt = [0];
  const vals = [valuesFor(null)];
  const sorted = [...events].sort((a, b) => a.t - b.t);
  for (const e of sorted) {
    const start = clamp(e.t - 0.004, 0, 1);
    const hit = clamp(e.t, 0, 1);
    const peak = clamp(e.t + 0.055, 0, 1);
    const out = clamp(e.t + 0.19, 0, 1);
    kt.push(start, hit, peak, out);
    vals.push(valuesFor(null), valuesFor('hit'), valuesFor('peak'), valuesFor(null));
  }
  kt.push(1);
  vals.push(valuesFor(null));
  // убираем возможные дубли времени
  const outK = [];
  const outV = [];
  for (let i = 0; i < kt.length; i += 1) {
    if (outK.length && kt[i] <= outK[outK.length - 1]) {
      outK[outK.length - 1] = kt[i];
      outV[outV.length - 1] = vals[i];
    } else {
      outK.push(kt[i]);
      outV.push(vals[i]);
    }
  }
  return {
    keyTimes: outK.map((x) => x.toFixed(5)).join(';'),
    values: outV.join(';'),
  };
}

const shotsA = shots.filter((s) => s.shooter === 'A');
const shotsB = shots.filter((s) => s.shooter === 'B');

const flashA = pulseTimeline(shotsA, (phase) => (phase === 'hit' ? 1 : phase === 'peak' ? 0.8 : 0));
const flashB = pulseTimeline(shotsB, (phase) => (phase === 'hit' ? 1 : phase === 'peak' ? 0.8 : 0));
const scaleA = pulseTimeline(shotsA, (phase) => (phase === 'hit' ? 1.25 : phase === 'peak' ? 1.55 : 0.45));
const scaleB = pulseTimeline(shotsB, (phase) => (phase === 'hit' ? 1.25 : phase === 'peak' ? 1.55 : 0.45));
const recoilA = pulseTimeline(shotsA, (phase) => (phase === 'hit' ? '-7' : phase === 'peak' ? '-3' : '0'));
const recoilB = pulseTimeline(shotsB, (phase) => (phase === 'hit' ? '-7' : phase === 'peak' ? '-3' : '0'));

/* ------------------------------------------------------------------ */
/* Арт танка                                                          */
/* ------------------------------------------------------------------ */

function tankArt(who, shots, baseTime) {
  const a = who === 'A';
  const basePos = pos(who, baseTime);
  const baseHull = deg(hullAngle(who, baseTime));
  const baseTurret = deg(turretAngle(who, baseTime) - hullAngle(who, baseTime));
  const hull = a ? 'url(#hullA)' : 'url(#hullB)';
  const turret = a ? 'url(#turretA)' : 'url(#turretB)';
  const edge = a ? '#c3cd9c' : '#f0dcb5';
  const edgeSoft = a ? '#aeb987' : '#dfc396';
  const dark = a ? '#454d34' : '#7b5e39';
  const darker = a ? '#2f3425' : '#4a3a26';
  const bolt = a ? '#d5dfb0' : '#fff0cf';

  const flash = a ? flashA : flashB;
  const scale = a ? scaleA : scaleB;
  const recoil = a ? recoilA : recoilB;

  const flashes = shots
    .map(
      (s) => `
        <g opacity="${Math.abs(baseTime - s.t) < 0.07 ? 1 : 0}">
          <animate attributeName="opacity" dur="${T}s" repeatCount="indefinite"
            keyTimes="${flash.keyTimes}" values="${flash.values}"/>
          <g${Math.abs(baseTime - s.t) < 0.07 ? ' transform="scale(1.22)"' : ''}>
            <animateTransform attributeName="transform" type="scale" dur="${T}s" repeatCount="indefinite"
              keyTimes="${scale.keyTimes}" values="${scale.values}"/>
            <circle r="9" fill="#ffd98a" opacity=".32"/>
            <path d="M0-7 15 0 0 7 4 0Z" fill="#ffe6ad"/>
            <path d="M0-3.2 9 0 0 3.2Z" fill="#fffbe8"/>
          </g>
        </g>`
    )
    .join('');

  return `
    <ellipse class="tank-shadow" cx="0" cy="7" rx="40" ry="27"/>
    <g transform="rotate(${fmt(baseHull)})">
      <animateTransform attributeName="transform" type="rotate" dur="${T}s" repeatCount="indefinite"
        calcMode="linear" keyTimes="${keyTimes}" values="${tracks[who].hull}"/>

      <!-- гусеницы -->
      <rect x="-30" y="-26" width="60" height="13" rx="6.5" fill="#1c1d19" stroke="${dark}" stroke-width="1.4"/>
      <rect x="-30" y="13" width="60" height="13" rx="6.5" fill="#1c1d19" stroke="${dark}" stroke-width="1.4"/>
      <path class="tread" d="M-25-19.5h50" stroke="${edgeSoft}" stroke-width="2.4" stroke-dasharray="3 6"/>
      <path class="tread" d="M-25 19.5h50" stroke="${edgeSoft}" stroke-width="2.4" stroke-dasharray="3 6"/>
      <circle cx="-22" cy="-19.5" r="2.6" fill="${darker}"/>
      <circle cx="0" cy="-19.5" r="2.6" fill="${darker}"/>
      <circle cx="22" cy="-19.5" r="2.6" fill="${darker}"/>
      <circle cx="-22" cy="19.5" r="2.6" fill="${darker}"/>
      <circle cx="0" cy="19.5" r="2.6" fill="${darker}"/>
      <circle cx="22" cy="19.5" r="2.6" fill="${darker}"/>

      <!-- корпус -->
      <path d="M-26-14 24-14 36 0 24 14-26 14-32 0Z" fill="${hull}" stroke="${edge}" stroke-width="1.5"/>
      <path d="M24-11 33 0 24 11Z" fill="${edgeSoft}" stroke="${edge}" stroke-width="1.1"/>
      <path d="M-25-10h11M-25 10h11" stroke="${dark}" stroke-width="1.3" opacity=".8"/>
      <path d="M-13-13v26" stroke="${dark}" stroke-width="1.1" opacity=".55"/>
      <circle cx="-16" cy="-8" r="1.5" fill="${bolt}" opacity=".7"/>
      <circle cx="-16" cy="8" r="1.5" fill="${bolt}" opacity=".7"/>
      <path d="M18-12 23-9M18 12 23 9" stroke="${bolt}" stroke-width="1.1" opacity=".5"/>

      <!-- башня -->
      <g transform="rotate(${fmt(baseTurret)})">
        <animateTransform attributeName="transform" type="rotate" dur="${T}s" repeatCount="indefinite"
          calcMode="linear" keyTimes="${keyTimes}" values="${tracks[who].turret}"/>
        <g transform="translate(${shots.some((s) => baseTime >= s.t && baseTime < s.t + 0.12) ? -4 : 0} 0)">
          <animateTransform attributeName="transform" type="translate" dur="${T}s" repeatCount="indefinite"
            keyTimes="${recoil.keyTimes}" values="${recoil.values}"/>
          <rect x="5" y="-3.2" width="40" height="6.4" rx="3.2" fill="${dark}" stroke="${darker}" stroke-width="1.2"/>
          <rect x="41" y="-4.6" width="9" height="9.2" rx="2.2" fill="${darker}"/>
          <rect x="47" y="-3.2" width="3" height="6.4" rx="1" fill="#0d0e0b"/>
          <g transform="translate(50 0)">${flashes}</g>
        </g>
        <circle r="14" fill="${turret}" stroke="${edge}" stroke-width="1.6"/>
        <circle r="6" fill="${dark}" stroke="${edgeSoft}" stroke-width="1"/>
        <circle cx="-4" cy="-5" r="2.1" fill="${bolt}" opacity=".85"/>
        <path d="M-10 7 4 12" stroke="${dark}" stroke-width="1.2" opacity=".7"/>
        <path d="M-10-14-17-27" stroke="${darker}" stroke-width="1.6" stroke-linecap="round"/>
        <circle cx="-17" cy="-27" r="1.5" fill="${edge}"/>
      </g>
    </g>`;
}

function bullets(baseTime) {
  return shots
    .map((s) => {
      const kt = `0;${(s.fire / T).toFixed(5)};${((s.fire + 0.002) / T).toFixed(5)};${(s.impact / T).toFixed(5)};${(
        (s.impact + 0.01) / T
      ).toFixed(5)};1`;
      const op = `0;0;1;1;0;0`;
      const u = (baseTime - s.fire) / (s.impact - s.fire);
      const on = u >= 0 && u <= 1;
      const bx = on ? s.muzzle.x + (s.end.x - s.muzzle.x) * u : s.muzzle.x;
      const by = on ? s.muzzle.y + (s.end.y - s.muzzle.y) * u : s.muzzle.y;
      return `
      <g class="bullet" transform="translate(${fmt(bx)} ${fmt(by)})" opacity="${on ? 1 : 0}">
        <animateTransform attributeName="transform" type="translate" dur="${T}s" repeatCount="indefinite"
          calcMode="linear" keyTimes="0;${(s.fire / T).toFixed(5)};${(s.impact / T).toFixed(5)};1"
          values="${fmt(s.muzzle.x)} ${fmt(s.muzzle.y)};${fmt(s.muzzle.x)} ${fmt(s.muzzle.y)};${fmt(
            s.end.x
          )} ${fmt(s.end.y)};${fmt(s.end.x)} ${fmt(s.end.y)}"/>
        <g>
          <animate attributeName="opacity" dur="${T}s" repeatCount="indefinite"
            keyTimes="${kt}" values="${op}"/>
          <g transform="rotate(${fmt(deg(s.angle))})">
            <line x1="-26" y1="0" x2="-3" y2="0" stroke="#ffd98a" stroke-width="3.2" stroke-linecap="round" opacity=".45"/>
            <line x1="-16" y1="0" x2="-2" y2="0" stroke="#fff3c8" stroke-width="1.6" stroke-linecap="round" opacity=".9"/>
            <circle r="3.1" fill="#fff8e2"/>
            <circle r="6.5" fill="#ffd98a" opacity=".18"/>
          </g>
        </g>
      </g>`;
    })
    .join('');
}

function dodges(baseTime) {
  return shots
    .map((s) => {
      const t0 = s.fire + s.flight;
      const p = BASE[s.target](t0);
      const kt = `0;${(t0 / T).toFixed(5)};${((t0 + 0.06) / T).toFixed(5)};${((t0 + 0.52) / T).toFixed(5)};1`;
      const op = `0;0;.42;0;0`;
      const sc = `0.55;0.55;1;1.7;1.7`;
      const on = baseTime >= t0 && baseTime <= t0 + 0.55;
      const tint = s.target === 'A' ? '#c9d49c' : '#e6c795';
      return `
      <g transform="translate(${fmt(p.x)} ${fmt(p.y)})" opacity="${on ? 0.4 : 0}" filter="url(#dust-blur)">
        <animate attributeName="opacity" dur="${T}s" repeatCount="indefinite"
          keyTimes="${kt}" values="${op}"/>
        <g>
          <animateTransform attributeName="transform" type="scale" dur="${T}s" repeatCount="indefinite"
            keyTimes="${kt}" values="${sc}"/>
          <circle cx="-9" cy="4" r="10" fill="${tint}"/>
          <circle cx="9" cy="-3" r="8" fill="${tint}"/>
          <circle cx="2" cy="8" r="6" fill="${tint}"/>
        </g>
      </g>`;
    })
    .join('');
}

function impacts(baseTime) {
  return shots
    .map((s, i) => {
      const hit = (s.impact / T).toFixed(5);
      const kt = `0;${hit};${(s.impact / T + 0.004).toFixed(5)};${(s.impact / T + 0.12).toFixed(5)};1`;
      const op = `0;0;1;0.55;0`;
      const sc = `0.3;0.3;1;1.45;1.45`;
      const on = baseTime >= s.impact && baseTime <= s.impact + 0.2;
      return `
      <g transform="translate(${fmt(s.end.x)} ${fmt(s.end.y)})" opacity="${on ? 1 : 0}">
        <animate attributeName="opacity" dur="${T}s" repeatCount="indefinite"
          keyTimes="${kt}" values="${op}"/>
        <g transform="rotate(${(i * 53) % 360})">
          <animateTransform attributeName="transform" type="scale" additive="sum" dur="${T}s" repeatCount="indefinite"
            keyTimes="${kt}" values="${sc}"/>
          <circle r="5" fill="#ffe6ad"/>
          <path d="M0 0 15-10M0 0 17 9M0 0-11-9M0 0-13 8M0 0 4-16M0 0-4 15"
            stroke="#ffd98a" stroke-width="2.2" stroke-linecap="round"/>
          <circle r="12" fill="none" stroke="#ffd98a" stroke-width="1.2" opacity=".45"/>
        </g>
      </g>`;
    })
    .join('');
}

/* ------------------------------------------------------------------ */
/* Стены и поле                                                       */
/* ------------------------------------------------------------------ */

function wallArt() {
  return WALLS.map(
    (r) => `
    <g>
      <rect class="wall" x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" rx="${r.r}"/>
      <path class="wall-edge" d="M${r.x + 7} ${r.y + 9}h${r.w - 14}"/>
      <circle class="wall-bolt" cx="${r.x + 7}" cy="${r.y + 7}" r="1.6"/>
      <circle class="wall-bolt" cx="${r.x + r.w - 7}" cy="${r.y + r.h - 7}" r="1.6"/>
    </g>`
  ).join('');
}

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-labelledby="title desc">
  <title id="title">Бесконечный бой двух танков</title>
  <desc id="desc">Вид сверху: оливковый и песочный танки сражаются на небольшом поле с бетонными укрытиями. Каждый снаряд проходит мимо: танки делают рывок в сторону и уклоняются. Ни один танк не может быть уничтожен.</desc>
  <defs>
    <pattern id="grid" width="32" height="32" patternUnits="userSpaceOnUse">
      <path d="M32 0H0V32" fill="none" stroke="#ffffff" stroke-opacity=".028" stroke-width="1"/>
    </pattern>
    <radialGradient id="floor" cx="50%" cy="42%" r="78%">
      <stop offset="0" stop-color="#1a1b1d"/>
      <stop offset="1" stop-color="#0b0b0c"/>
    </radialGradient>
    <linearGradient id="wallTop" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#3c3d41"/>
      <stop offset="1" stop-color="#242529"/>
    </linearGradient>
    <linearGradient id="hullA" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#9aa574"/>
      <stop offset="1" stop-color="#69754d"/>
    </linearGradient>
    <radialGradient id="turretA" cx="38%" cy="32%" r="72%">
      <stop offset="0" stop-color="#a8b47f"/>
      <stop offset="1" stop-color="#667249"/>
    </radialGradient>
    <linearGradient id="hullB" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#dfc08e"/>
      <stop offset="1" stop-color="#aa8452"/>
    </linearGradient>
    <radialGradient id="turretB" cx="38%" cy="32%" r="72%">
      <stop offset="0" stop-color="#e7ca9c"/>
      <stop offset="1" stop-color="#a47d4b"/>
    </radialGradient>
    <filter id="soft-glow" x="-120%" y="-120%" width="340%" height="340%">
      <feGaussianBlur stdDeviation="3.5" result="b"/>
      <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
    <filter id="spark-glow" x="-200%" y="-200%" width="500%" height="500%">
      <feGaussianBlur stdDeviation="2.4" result="b"/>
      <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
    <filter id="dust-blur" x="-60%" y="-60%" width="220%" height="220%">
      <feGaussianBlur stdDeviation="5"/>
    </filter>
  </defs>

  <style>
    .wall { fill: url(#wallTop); stroke: #505157; stroke-width: 1.4; }
    .wall-edge { fill: none; stroke: #73747b; stroke-width: 1.2; opacity: .5; stroke-linecap: round; }
    .wall-bolt { fill: #96979d; opacity: .55; }
    .tank-shadow { fill: #000; opacity: .55; }
    .tread { animation: tread .55s linear infinite; }
    @keyframes tread { to { stroke-dashoffset: -18; } }
    @keyframes live { 0%, 55% { opacity: .9; } 70%, 100% { opacity: .2; } }
    .live { animation: live 1.8s ease-in-out infinite; }
    @media (prefers-reduced-motion: reduce) {
      .tread, .live { animation: none; }
    }
  </style>

  <rect width="${W}" height="${H}" rx="20" fill="url(#floor)"/>
  <rect x="20" y="20" width="${W - 40}" height="${H - 40}" rx="16" fill="none" stroke="#292a2e" stroke-width="1.5"/>
  <rect x="${ARENA.x}" y="${ARENA.y}" width="${ARENA.w}" height="${ARENA.h}" fill="url(#grid)"/>

  <!-- уголки и разметка -->
  <g stroke="#e8d6b0" stroke-opacity=".24" stroke-width="2" stroke-linecap="round" fill="none">
    <path d="M${ARENA.x + 12} ${ARENA.y + 34}V${ARENA.y + 12}h22"/>
    <path d="M${ARENA.x + ARENA.w - 12} ${ARENA.y + 34}V${ARENA.y + 12}h-22"/>
    <path d="M${ARENA.x + 12} ${ARENA.y + ARENA.h - 34}v22h22"/>
    <path d="M${ARENA.x + ARENA.w - 12} ${ARENA.y + ARENA.h - 34}v22h-22"/>
  </g>
  <path d="M600 ${ARENA.y + 12}v12M600 ${ARENA.y + ARENA.h - 12}v-12" stroke="#ffffff" stroke-opacity=".14" stroke-width="1.5"/>
  <path d="M${W / 2 - 90} ${H / 2}H${W / 2 + 90}" stroke="#ffffff" stroke-opacity=".05" stroke-width="1" stroke-dasharray="4 10"/>

  ${wallArt()}

  <text x="64" y="74" font-family="-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif" font-size="11" letter-spacing="4.5" fill="#e8d6b0" fill-opacity=".62">TANK BATTLE · ∞</text>
  <text x="1136" y="74" text-anchor="end" font-family="-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif" font-size="10" letter-spacing="3" fill="#ffffff" fill-opacity=".3">AI DUEL <tspan class="live" fill="#ffcf7a">●</tspan></text>

  ${dodges(FRAME)}
  ${bullets(FRAME)}

  <g class="tank tank-a" transform="translate(${fmt(pos('A', FRAME).x)} ${fmt(pos('A', FRAME).y)})">
    <animateTransform attributeName="transform" type="translate" dur="${T}s" repeatCount="indefinite"
      calcMode="linear" keyTimes="${keyTimes}" values="${tracks.A.translate}"/>
    ${tankArt('A', shotsA, FRAME)}
  </g>

  <g class="tank tank-b" transform="translate(${fmt(pos('B', FRAME).x)} ${fmt(pos('B', FRAME).y)})">
    <animateTransform attributeName="transform" type="translate" dur="${T}s" repeatCount="indefinite"
      calcMode="linear" keyTimes="${keyTimes}" values="${tracks.B.translate}"/>
    ${tankArt('B', shotsB, FRAME)}
  </g>

  ${impacts(FRAME)}

  <text x="600" y="498" text-anchor="middle" font-family="-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif" font-size="10" letter-spacing="3.2" fill="#ffffff" fill-opacity=".28">ОБА ЖИВЫ · НИ ОДИН СНАРЯД НЕ ПОПАЛ</text>
</svg>
`;

writeFileSync(OUT, svg);
console.log(`Готово: ${OUT}, ${(svg.length / 1024).toFixed(1)} KB`);
