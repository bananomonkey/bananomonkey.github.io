/**
 * Генератор README-анимации «терминал-приветствие».
 *
 * Светлая плоская карточка терминала без подложки и градиентов:
 * посимвольно набирается приветствие, затем проявляется список того,
 * что лежит в репозитории — сайты и Telegram-бот. Никаких ников и
 * статусов «online». В конце контент гаснет, остаётся пустой промпт,
 * цикл замыкается.
 *
 * Только SVG + SMIL, без JS и внешних шрифтов: работает внутри <img>,
 * в том числе в GitHub README.
 *
 * Запуск:  node docs/terminal-deploy-gen.mjs
 * Кадр:    node docs/terminal-deploy-gen.mjs --seek=4.2 --out=/tmp/t.svg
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
const SEEK = argv.seek !== undefined ? Number(argv.seek) : null;
const OUT = argv.out || join(__dirname, 'terminal-deploy.svg');

const W = 1200;
const H = 300;
const T = 8; // цикл, секунды
const F = (t) => Number((t / T).toFixed(5));

const C = {
  page: 'none',
  win: '#f6f8fa',
  bar: '#eaeef2',
  border: '#d0d7de',
  rule: '#d8dee4',
  text: '#1f2328',
  dim: '#57606a',
  faint: '#8c959f',
  sand: '#9a6700',
  green: '#1a7f37',
  blue: '#0969da',
  red: '#ff5f56',
  yellow: '#ffbd2e',
  dot: '#27c93f',
};

const MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, 'Liberation Mono', monospace";

const WIN = { x: 50, y: 20, w: 1100, h: 252, r: 14 };
const BODY_X = 96;

const GREETING = 'Привет! Это моё портфолио';
const L2 = 'В этом репозитории:';
const L3 = '4 сайта — лендинги и сайты для бизнеса';
const L4 = 'Telegram-бот — заказы, статусы и админ-панель';

const FS_GREET = 26;
const CW_GREET = FS_GREET * 0.602;
const PROMPT = '~ $ ';
const GREET_X = BODY_X + PROMPT.length * CW_GREET;
const GREET_W = GREETING.length * CW_GREET + 8;

const Y = { greet: 118, l2: 170, l3: 204, l4: 238 };

function anim(attr, keyTimes, values, opts = {}) {
  const tag = opts.type ? 'animateTransform' : 'animate';
  const attrName = opts.type
    ? `attributeName="transform" type="${opts.type}"`
    : `attributeName="${attr}"`;
  const calc = opts.calc || 'linear';
  return `<${tag} ${attrName} dur="${opts.dur || T}s" repeatCount="indefinite" calcMode="${calc}" keyTimes="${keyTimes
    .map((k) => k.toFixed(5))
    .join(';')}" values="${values.join(';')}"/>`;
}

function lineReveal(t, content) {
  return `
  <g opacity="0">
    ${anim('opacity', [0, F(t), F(t + 0.25), F(7.35), F(7.9), 1], ['0', '0', '1', '1', '0', '0'])}
    <g>
      ${anim('transform', [0, F(t), F(t + 0.3), 1], ['0 8', '0 8', '0 0', '0 0'], { type: 'translate' })}
      ${content}
    </g>
  </g>`;
}

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-labelledby="title desc">
  <title id="title">Терминал: приветствие и что есть в репозитории</title>
  <desc id="desc">Светлое окно терминала. Набирается приветствие «Привет! Это моё портфолио», затем появляется список: четыре сайта и Telegram-бот с заказами и админ-панелью. Цикл повторяется.</desc>
  <defs>
    <clipPath id="greetClip">
      <rect x="${GREET_X}" y="${Y.greet - 30}" width="0" height="42">
        ${anim('width', [0, F(0.6), F(2.9), 1], ['0', '0', String(GREET_W), String(GREET_W)])}
      </rect>
    </clipPath>
  </defs>

  <!-- окно: плоская светлая карточка, без подложки и градиентов -->
  <rect x="${WIN.x}" y="${WIN.y}" width="${WIN.w}" height="${WIN.h}" rx="${WIN.r}" fill="${C.win}" stroke="${C.border}" stroke-width="1.5"/>
  <path d="M${WIN.x} ${WIN.y + 42} H${WIN.x + WIN.w}" stroke="${C.rule}" stroke-width="1.2"/>
  <path d="M${WIN.x + 1} ${WIN.y + 43} H${WIN.x + WIN.w - 1}" stroke="#ffffff" stroke-width="1" opacity=".7"/>

  <!-- кнопки окна -->
  <circle cx="82" cy="41" r="6" fill="${C.red}"/>
  <circle cx="104" cy="41" r="6" fill="${C.yellow}"/>
  <circle cx="126" cy="41" r="6" fill="${C.dot}"/>
  <text x="158" y="47" font-family="${MONO}" font-size="14" fill="${C.dim}">portfolio</text>

  <!-- строка 1: промпт + приветствие -->
  <text x="${BODY_X}" y="${Y.greet}" font-family="${MONO}" font-size="${FS_GREET}" fill="${C.faint}">${PROMPT}</text>

  <g opacity="0">
    ${anim('opacity', [0, F(0.15), F(7.35), F(7.9), 1], ['0', '1', '1', '0', '0'])}
    <g clip-path="url(#greetClip)">
      <text x="${GREET_X}" y="${Y.greet}" font-family="${MONO}" font-size="${FS_GREET}" font-weight="600" fill="${C.text}">${GREETING}</text>
    </g>
  </g>

  <!-- курсор: едет за печатью, затем возвращается к промпту -->
  <g>
    <rect y="${Y.greet - 23}" width="11" height="27" fill="${C.sand}">
      ${anim('x', [0, F(0.6), F(2.9), F(6.7), F(7.0), 1], [String(GREET_X), String(GREET_X), String(GREET_X + GREET_W), String(GREET_X + GREET_W), String(GREET_X), String(GREET_X)])}
      ${anim('opacity', [0, 0.45, 0.5, 0.95, 1], ['1', '1', '0', '0', '1'], { dur: 1.05 })}
    </rect>
  </g>

  <!-- строка 2: подводка -->
  ${lineReveal(
    3.2,
    `<text x="${BODY_X}" y="${Y.l2}" font-family="${MONO}" font-size="18" fill="${C.dim}">${L2}</text>`
  )}

  <!-- строка 3: сайты -->
  ${lineReveal(
    3.7,
    `<text x="${BODY_X}" y="${Y.l3}" font-family="${MONO}" font-size="18" fill="${C.text}"><tspan fill="${C.sand}">›</tspan>  ${L3}</text>`
  )}

  <!-- строка 4: бот -->
  ${lineReveal(
    4.2,
    `<text x="${BODY_X}" y="${Y.l4}" font-family="${MONO}" font-size="18" fill="${C.text}"><tspan fill="${C.sand}">›</tspan>  ${L4}</text>`
  )}
</svg>
`;

const output = SEEK === null
  ? svg
  : svg.replace(/<(animate|animateTransform) /g, `<$1 begin="-${SEEK}s" `);

writeFileSync(OUT, output);
console.log(`Готово: ${OUT}, ${(output.length / 1024).toFixed(1)} KB${SEEK === null ? '' : `, seek=${SEEK}s`}`);
