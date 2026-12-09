/**
 * Генератор README-анимации «терминал-приветствие».
 *
 * Стилизовано под настоящий терминал Ubuntu: тёмно-сливовое окно,
 * зелёное приглашение, светлый моноширинный текст. Посимвольно
 * набирается приветствие, затем проявляется список работ, команда и ИИ.
 * В конце контент мягко гаснет, остаётся пустой промпт — цикл замыкается.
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
const H = 340;
const T = 8; // цикл, секунды
const F = (t) => Number((t / T).toFixed(5));

const C = {
  win: '#2b0a27',
  bar: '#3a1035',
  border: '#54204d',
  icon: '#d7c3d6',
  text: '#f0e9f2',
  bright: '#f8f3f9',
  dim: '#c3a9c4',
  green: '#5ad36a',
  iconBg: '#471740',
};

const MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, 'Liberation Mono', monospace";

const WIN = { x: 50, y: 20, w: 1100, h: 300, r: 12 };
const BODY_X = 96;

const GREETING = 'Привет! Это моё портфолио';
const L2 = '4 сайта — лендинги и сайты для бизнеса';
const L3 = 'Telegram-бот — заказы, статусы и админ-панель';
const L4 = 'Сложные задачи — могу подключить команду';
const L5 = 'Сайты от 5 000 ₽ · для фото могу использовать ИИ';

const FS_GREET = 26;
const CW_GREET = FS_GREET * 0.602;
const PROMPT = 'user@portfolio:~$ ';
const GREET_X = BODY_X + PROMPT.length * CW_GREET;
const GREET_W = GREETING.length * CW_GREET + 8;

const Y = { greet: 106, l2: 160, l3: 192, l4: 224, l5: 256 };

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
    ${anim('opacity', [0, F(t), F(t + 0.25), F(7.25), F(7.8), 1], ['0', '0', '1', '1', '0', '0'])}
    <g>
      ${anim('transform', [0, F(t), F(t + 0.3), 1], ['0 8', '0 8', '0 0', '0 0'], { type: 'translate' })}
      ${content}
    </g>
  </g>`;
}

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-labelledby="title desc">
  <title id="title">Терминал: приветствие, работы и команда</title>
  <desc id="desc">Окно терминала в стиле Ubuntu. Набирается «Привет! Это моё портфолио», затем появляется список: четыре сайта, Telegram-бот, работа с командой разработчиков и ИИ, цена от 5 000 рублей. Цикл повторяется.</desc>
  <defs>
    <clipPath id="greetClip">
      <rect x="${GREET_X}" y="${Y.greet - 30}" width="0" height="42">
        ${anim('width', [0, F(0.6), F(2.9), 1], ['0', '0', String(GREET_W), String(GREET_W)])}
      </rect>
    </clipPath>
  </defs>

  <!-- окно -->
  <rect x="${WIN.x}" y="${WIN.y}" width="${WIN.w}" height="${WIN.h}" rx="${WIN.r}" fill="${C.win}" stroke="${C.border}" stroke-width="1.5"/>
  <path d="M${WIN.x + 1} ${WIN.y + 43} H${WIN.x + WIN.w - 1}" stroke="#1e071c" stroke-width="2"/>
  <path d="M${WIN.x}" y="${WIN.y}" fill="none"/>
  <path d="M${WIN.x + WIN.r} ${WIN.y} H${WIN.x + WIN.w - WIN.r} Q${WIN.x + WIN.w} ${WIN.y} ${WIN.x + WIN.w} ${WIN.y + WIN.r} V${WIN.y + 44} H${WIN.x} V${WIN.y + WIN.r} Q${WIN.x} ${WIN.y} ${WIN.x + WIN.r} ${WIN.y} Z" fill="${C.bar}"/>

  <!-- иконка терминала слева -->
  <rect x="72" y="30" width="30" height="26" rx="6" fill="${C.iconBg}"/>
  <text x="78" y="49" font-family="${MONO}" font-size="14" fill="${C.green}">&gt;_</text>

  <!-- заголовок -->
  <text x="600" y="48" text-anchor="middle" font-family="${MONO}" font-size="13" fill="${C.dim}">user@portfolio:~</text>

  <!-- иконки справа -->
  <g fill="none" stroke="${C.icon}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
    <circle cx="1002" cy="42" r="6"/><path d="M1006.5 46.5 L1011 51"/>
    <path d="M1038 38 H1052 M1038 42 H1052 M1038 46 H1052"/>
    <path d="M1078 42 H1092"/>
    <rect x="1106" y="36" width="12" height="12" rx="2"/>
    <path d="M1134 36 L1146 48 M1146 36 L1134 48"/>
  </g>

  <!-- строка 1: приглашение + приветствие -->
  <text x="${BODY_X}" y="${Y.greet}" font-family="${MONO}" font-size="${FS_GREET}" fill="${C.green}">${PROMPT}</text>

  <g opacity="0">
    ${anim('opacity', [0, F(0.15), F(7.25), F(7.8), 1], ['0', '1', '1', '0', '0'])}
    <g clip-path="url(#greetClip)">
      <text x="${GREET_X}" y="${Y.greet}" font-family="${MONO}" font-size="${FS_GREET}" font-weight="600" fill="${C.bright}">${GREETING}</text>
    </g>
  </g>

  <!-- курсор: едет за печатью, затем возвращается к промпту -->
  <g>
    <rect y="${Y.greet - 23}" width="11" height="27" fill="${C.green}">
      ${anim('x', [0, F(0.6), F(2.9), F(7.2), F(7.5), 1], [String(GREET_X), String(GREET_X), String(GREET_X + GREET_W), String(GREET_X + GREET_W), String(GREET_X), String(GREET_X)])}
      ${anim('opacity', [0, 0.45, 0.5, 0.95, 1], ['1', '1', '0', '0', '1'], { dur: 1.0 })}
    </rect>
  </g>

  <!-- строки списка -->
  ${lineReveal(
    3.15,
    `<text x="${BODY_X}" y="${Y.l2}" font-family="${MONO}" font-size="18" fill="${C.text}"><tspan fill="${C.green}">›</tspan>  ${L2}</text>`
  )}
  ${lineReveal(
    3.55,
    `<text x="${BODY_X}" y="${Y.l3}" font-family="${MONO}" font-size="18" fill="${C.text}"><tspan fill="${C.green}">›</tspan>  ${L3}</text>`
  )}
  ${lineReveal(
    3.95,
    `<text x="${BODY_X}" y="${Y.l4}" font-family="${MONO}" font-size="18" fill="${C.text}"><tspan fill="${C.green}">›</tspan>  ${L4}</text>`
  )}
  ${lineReveal(
    4.35,
    `<text x="${BODY_X}" y="${Y.l5}" font-family="${MONO}" font-size="18" fill="${C.text}"><tspan fill="${C.green}">›</tspan>  ${L5}</text>`
  )}
</svg>
`;

const output = SEEK === null
  ? svg
  : svg.replace(/<(animate|animateTransform) /g, `<$1 begin="-${SEEK}s" `);

writeFileSync(OUT, output);
console.log(`Готово: ${OUT}, ${(output.length / 1024).toFixed(1)} KB${SEEK === null ? '' : `, seek=${SEEK}s`}`);
