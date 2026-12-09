/**
 * Генератор README-анимации «терминал-приветствие».
 *
 * Тёмная карточка терминала: посимвольно набирается приветствие
 * «Привет! Это моё портфолио», затем аккуратно проявляются подзаголовок,
 * стек и ссылка на сайт с зелёным статусом online. В конце всё мягко
 * гаснет и возвращается к пустому промпту — цикл замыкается.
 *
 * Только SVG + SMIL, без JS и внешних шрифтов: работает внутри <img>,
 * в том числе в GitHub README.
 *
 * Запуск:  node docs/terminal-deploy-gen.mjs
 * Кадр:    node docs/terminal-deploy-gen.mjs --seek=4.5 --out=/tmp/t.svg
 *          (отрицательный begin у анимаций — удобно для скриншотов)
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
const H = 340;
const T = 9; // цикл, секунды
const F = (t) => Number((t / T).toFixed(5));

const C = {
  bg: '#070a0e',
  win: '#0d1117',
  bar: '#151b23',
  line: '#2a313b',
  text: '#e6edf3',
  dim: '#7d8792',
  faint: '#3d444d',
  sand: '#e8d6b0',
  green: '#3fb950',
  blue: '#58a6ff',
  red: '#ff5f56',
  yellow: '#ffbd2e',
  dot: '#27c93f',
};

const MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, 'Liberation Mono', monospace";

// Терминал по сетке: один левый край и предсказуемые отступы.
const WIN = { x: 50, y: 20, w: 1100, h: 300, r: 16 };
const BODY_X = 96;

const GREETING = 'Привет! Это моё портфолио';
const SUB = 'Веб-разработчик · DevOps';
const TECH = 'Сайты · Telegram-боты · инфраструктура';
const URL_TEXT = 'bananamonkey.github.io';

const FS_GREET = 27;
const CW_GREET = FS_GREET * 0.602;
const PROMPT = 'vlad@portfolio';
const PROMPT2 = ' ~ % ';
const PROMPT_W = (PROMPT.length + PROMPT2.length) * CW_GREET;
const GREET_X = BODY_X + PROMPT_W;
const GREET_W = GREETING.length * CW_GREET + 10;

const Y = { greet: 122, sub: 184, tech: 219, rule: 244, link: 282 };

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

const fadeIn = (t) => anim('opacity', [0, F(t), F(t + 0.25), F(7.9), F(8.55), 1], ['0', '0', '1', '1', '0', '0']);

// Каждая строка: появляется со сдвигом вверх + гаснет в конце.
function lineReveal(t, content) {
  return `
  <g opacity="0">
    ${anim('opacity', [0, F(t), F(t + 0.25), F(7.9), F(8.55), 1], ['0', '0', '1', '1', '0', '0'])}
    <g>
      ${anim('transform', [0, F(t), F(t + 0.3), 1], ['0 10', '0 10', '0 0', '0 0'], { type: 'translate' })}
      ${content}
    </g>
  </g>`;
}

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-labelledby="title desc">
  <title id="title">Терминал: приветствие и портфолио</title>
  <desc id="desc">Тёмное окно терминала. В приглашении командной строки посимвольно набирается «Привет! Это моё портфолио», затем появляются подзаголовок «Веб-разработчик · DevOps», направления работы и ссылка на сайт со статусом online. Цикл повторяется.</desc>
  <defs>
    <linearGradient id="winG" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#10161e"/>
      <stop offset="1" stop-color="#0a0e13"/>
    </linearGradient>
    <linearGradient id="barG" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#1a222c"/>
      <stop offset="1" stop-color="#121820"/>
    </linearGradient>
    <radialGradient id="glowG" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="#3fb950" stop-opacity=".45"/>
      <stop offset="1" stop-color="#3fb950" stop-opacity="0"/>
    </radialGradient>
    <clipPath id="greetClip">
      <rect x="${GREET_X}" y="${Y.greet - 30}" width="0" height="42">
        ${anim('width', [0, F(0.7), F(3.0), 1], ['0', '0', String(GREET_W), String(GREET_W)])}
      </rect>
    </clipPath>
    <filter id="soft" x="-10%" y="-15%" width="120%" height="135%">
      <feDropShadow dx="0" dy="14" stdDeviation="20" flood-color="#000" flood-opacity="0.55"/>
    </filter>
  </defs>

  <rect width="${W}" height="${H}" fill="${C.bg}"/>

  <g filter="url(#soft)">
    <rect x="${WIN.x - 1}" y="${WIN.y - 1}" width="${WIN.w + 2}" height="${WIN.h + 2}" rx="${WIN.r + 1}" fill="#1b222c"/>
    <rect x="${WIN.x}" y="${WIN.y}" width="${WIN.w}" height="${WIN.h}" rx="${WIN.r}" fill="url(#winG)"/>
    <rect x="${WIN.x}" y="${WIN.y}" width="${WIN.w}" height="44" rx="${WIN.r}" fill="url(#barG)"/>
    <rect x="${WIN.x}" y="${WIN.y + 24}" width="${WIN.w}" height="20" fill="url(#barG)"/>
    <path d="M${WIN.x} ${WIN.y + 44} H${WIN.x + WIN.w}" stroke="#0a0e13" stroke-width="1"/>
    <path d="M${WIN.x + 1} ${WIN.y + 45} H${WIN.x + WIN.w - 1}" stroke="#242c36" stroke-width="1"/>
  </g>

  <!-- кнопки окна -->
  <circle cx="82" cy="42" r="6" fill="${C.red}"/>
  <circle cx="104" cy="42" r="6" fill="${C.yellow}"/>
  <circle cx="126" cy="42" r="6" fill="${C.dot}"/>
  <text x="158" y="48" font-family="${MONO}" font-size="14" fill="${C.dim}">portfolio — zsh</text>
  <g transform="translate(1064 42)">
    <circle r="4" fill="${C.sand}" opacity=".65"/>
    <text x="12" y="5" font-family="${MONO}" font-size="13" fill="${C.dim}">main</text>
  </g>

  <!-- строка 1: приглашение + приветствие -->
  <text x="${BODY_X}" y="${Y.greet}" font-family="${MONO}" font-size="${FS_GREET}" fill="${C.sand}">${PROMPT}</text>
  <text x="${BODY_X + PROMPT.length * CW_GREET}" y="${Y.greet}" font-family="${MONO}" font-size="${FS_GREET}" fill="${C.green}">${PROMPT2}</text>

  <g opacity="0">
    ${anim('opacity', [0, F(0.2), F(7.9), F(8.55), 1], ['0', '1', '1', '0', '0'])}
    <g clip-path="url(#greetClip)">
      <text x="${GREET_X}" y="${Y.greet}" font-family="${MONO}" font-size="${FS_GREET}" font-weight="500" fill="${C.text}">${GREETING}</text>
    </g>
  </g>

  <!-- курсор: стоит у приглашения, едет за печатью, потом мигает в конце -->
  <g opacity="0">
    ${anim('opacity', [0, F(0.05), F(3.35), F(3.5), 1], ['0', '1', '1', '0', '0'])}
    <rect y="${Y.greet - 24}" width="12" height="28" fill="${C.sand}">
      ${anim('x', [0, F(0.7), F(3.0), 1], [String(GREET_X), String(GREET_X), String(GREET_X + GREET_W), String(GREET_X + GREET_W)])}
      ${anim('opacity', [0, 0.45, 0.5, 0.95, 1], ['1', '1', '0', '0', '1'], { dur: 1.05 })}
    </rect>
  </g>

  <!-- строка 2: роль -->
  ${lineReveal(
    3.25,
    `<text x="${BODY_X}" y="${Y.sub}" font-family="${MONO}" font-size="20" fill="${C.sand}">${SUB}</text>`
  )}

  <!-- строка 3: направления -->
  ${lineReveal(
    3.8,
    `<text x="${BODY_X}" y="${Y.tech}" font-family="${MONO}" font-size="17" fill="${C.dim}">${TECH}</text>`
  )}

  <!-- разделитель -->
  <g opacity="0">
    ${fadeIn(4.2)}
    <path d="M${BODY_X} ${Y.rule} H${WIN.x + WIN.w - 70}" stroke="${C.line}" stroke-width="1" opacity=".55"/>
  </g>

  <!-- строка 4: ссылка + статус -->
  ${lineReveal(
    4.45,
    `<text x="${BODY_X}" y="${Y.link}" font-family="${MONO}" font-size="19" fill="${C.blue}" text-decoration="underline">${URL_TEXT}</text>
     <g transform="translate(${BODY_X + URL_TEXT.length * 19 * 0.602 + 32} ${Y.link - 6})">
       <circle r="5" fill="${C.green}"/>
       <circle r="5" fill="${C.green}" opacity="0">
         ${anim('r', [0, F(5.1), F(5.9), F(6.7), F(7.5), 1], ['5', '5', '12', '5', '12', '5'])}
         ${anim('opacity', [0, F(5.1), F(5.9), F(6.7), F(7.5), 1], ['0', '.45', '0', '.45', '0', '0'])}
       </circle>
       <text x="16" y="7" font-family="${MONO}" font-size="16" fill="${C.green}">online</text>
     </g>`
  )}

  <!-- приглашение второго цикла: пустой промпт остаётся в конце -->
  <g opacity="0">
    ${anim('opacity', [0, F(8.55), F(8.7), 1], ['0', '0', '1', '1'])}
    <rect x="${GREET_X}" y="${Y.greet - 24}" width="12" height="28" fill="${C.sand}">
      ${anim('opacity', [0, 0.45, 0.5, 0.95, 1], ['1', '1', '0', '0', '1'], { dur: 1.05 })}
    </rect>
  </g>
</svg>
`;

const output = SEEK === null
  ? svg
  : svg.replace(/<(animate|animateTransform) /g, `<$1 begin="-${SEEK}s" `);

writeFileSync(OUT, output);
console.log(`Готово: ${OUT}, ${(output.length / 1024).toFixed(1)} KB${SEEK === null ? '' : `, seek=${SEEK}s`}`);
