/**
 * Генератор README-анимации «терминал с деплоем».
 *
 * Тёмная карточка терминала: команда печатается посимвольно, затем
 * по очереди проходят build → test → deploy, загорается зелёный `live`,
 * появляется ссылка и мигающий курсор. В конце экран мягко гаснет и
 * возвращается к пустому промпту — цикл замыкается.
 *
 * Только SVG + SMIL, без JS и внешних шрифтов: работает внутри <img>,
 * в том числе в GitHub README.
 *
 * Запуск:  node docs/terminal-deploy-gen.mjs
 * Кадр:    node docs/terminal-deploy-gen.mjs --seek=5.6 --out=/tmp/t.svg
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
const H = 360;
const T = 8; // цикл, секунды
const F = (t) => Number((t / T).toFixed(5)); // секунды → keyTimes

const C = {
  bg: '#070a0e',
  win: '#0d1117',
  bar: '#161b22',
  line: '#30363d',
  text: '#c9d1d9',
  dim: '#6e7681',
  faint: '#3d444d',
  sand: '#e8d6b0',
  green: '#3fb950',
  greenDim: '#1f6f34',
  blue: '#58a6ff',
  red: '#ff5f56',
  yellow: '#ffbd2e',
  dot: '#27c93f',
};

const MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, 'Liberation Mono', monospace";
const FS = 21;
const CW = FS * 0.602; // ширина символа моноширинного шрифта ≈ 12.6 px
const BODY_X = 92;

function anim(attr, keyTimes, values, opts = {}) {
  const tag = opts.type ? 'animateTransform' : 'animate';
  const attrName = opts.type
    ? `attributeName="transform" type="${opts.type}"`
    : `attributeName="${attr}"`;
  const calc = opts.calc || 'linear';
  const splines = opts.splines ? ` keySplines="${opts.splines}"` : '';
  const extra = opts.extra ? ` ${opts.extra}` : '';
  return `<${tag} ${attrName} dur="${opts.dur || T}s" repeatCount="indefinite" calcMode="${calc}" keyTimes="${keyTimes
    .map((k) => k.toFixed(5))
    .join(';')}" values="${values.join(';')}"${splines}${extra}/>`;
}

const dot =
  (x, y, r, fill, opacity = 1) =>
    `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" opacity="${opacity}"/>`;

/* ------------------------------------------------------------------ */
/* Строки и их тайминги                                                */
/* ------------------------------------------------------------------ */

const CMD = 'git push origin main';
const PROMPT = 'vlad@portfolio';
const PROMPT2 = ' ~ % ';
const PROMPT_W = (PROMPT.length + PROMPT2.length) * CW;
const CMD_X = BODY_X + PROMPT_W;
const CMD_W = CMD.length * CW + 6;

const URL_TEXT = 'bananamonkey.github.io';
const URL_X = BODY_X + 28;

/* ------------------------------------------------------------------ */
/* Сборка SVG                                                          */
/* ------------------------------------------------------------------ */

const Y = {
  l1: 116,
  l2: 154,
  l3: 192,
  l4: 230,
  l5: 268,
  l6: 308,
};

// Дорожки progress-баров.
const BAR_X = 232;
const BAR_W = 210;

const content = `
  <!-- строка 2: git output -->
  <g opacity="0">
    ${anim('opacity', [0, F(2.2), F(2.5), 1], ['0', '0', '1', '1'])}
    <text x="${BODY_X + 28}" y="${Y.l2}" font-family="${MONO}" font-size="17" fill="${C.dim}">Enumerating objects: 42, done.</text>
  </g>

  <!-- строка 3: build -->
  <g opacity="0">
    ${anim('opacity', [0, F(2.62), F(2.8), 1], ['0', '0', '1', '1'])}
    <text x="${BODY_X}" y="${Y.l3}" font-family="${MONO}" font-size="${FS}" fill="${C.sand}">→</text>
    <text x="${BODY_X + 28}" y="${Y.l3}" font-family="${MONO}" font-size="${FS}" fill="${C.text}">build</text>
    <rect x="${BAR_X}" y="${Y.l3 - 11}" width="${BAR_W}" height="10" rx="5" fill="#232b37"/>
    <rect x="${BAR_X}" y="${Y.l3 - 11}" width="0" height="10" rx="5" fill="${C.sand}">
      ${anim('width', [0, F(2.8), F(3.55), 1], ['0', '0', String(BAR_W), String(BAR_W)])}
    </rect>
    <text x="${BAR_X + BAR_W + 14}" y="${Y.l3}" font-family="${MONO}" font-size="17" fill="${C.dim}" opacity="0">100%
      ${anim('opacity', [0, F(3.52), F(3.6), 1], ['0', '0', '1', '1'])}
    </text>
    <g opacity="0">
      ${anim('opacity', [0, F(3.58), F(3.64), 1], ['0', '0', '1', '1'])}
      <g transform="translate(${BAR_X + BAR_W + 86} ${Y.l3 - 6})">
        <g>
          ${anim('transform', [0, F(3.58), F(3.66), F(3.72), 1], ['0', '0', '1.3', '1', '1'], { type: 'scale' })}
          <text x="0" y="6" font-family="${MONO}" font-size="17" fill="${C.green}">ok</text>
        </g>
      </g>
    </g>
  </g>

  <!-- строка 4: test -->
  <g opacity="0">
    ${anim('opacity', [0, F(3.72), F(3.9), 1], ['0', '0', '1', '1'])}
    <text x="${BODY_X}" y="${Y.l4}" font-family="${MONO}" font-size="${FS}" fill="${C.sand}">→</text>
    <text x="${BODY_X + 28}" y="${Y.l4}" font-family="${MONO}" font-size="${FS}" fill="${C.text}">test</text>
    <text x="${BAR_X}" y="${Y.l4}" font-family="${MONO}" font-size="${FS}" fill="${C.blue}" opacity="0">42 passed
      ${anim('opacity', [0, F(3.95), F(4.1), 1], ['0', '0', '1', '1'])}
    </text>
    <g opacity="0">
      ${anim('opacity', [0, F(4.34), F(4.4), 1], ['0', '0', '1', '1'])}
      <g transform="translate(${BAR_X + 148} ${Y.l4 - 6})">
        <g>
          ${anim('transform', [0, F(4.34), F(4.42), F(4.48), 1], ['0', '0', '1.3', '1', '1'], { type: 'scale' })}
          <text x="0" y="6" font-family="${MONO}" font-size="17" fill="${C.green}">ok</text>
        </g>
      </g>
    </g>
  </g>

  <!-- строка 5: deploy -->
  <g opacity="0">
    ${anim('opacity', [0, F(4.66), F(4.84), 1], ['0', '0', '1', '1'])}
    <text x="${BODY_X}" y="${Y.l5}" font-family="${MONO}" font-size="${FS}" fill="${C.sand}">→</text>
    <text x="${BODY_X + 28}" y="${Y.l5}" font-family="${MONO}" font-size="${FS}" fill="${C.text}">deploy</text>
    <rect x="${BAR_X}" y="${Y.l5 - 11}" width="${BAR_W}" height="10" rx="5" fill="#232b37"/>
    <rect x="${BAR_X}" y="${Y.l5 - 11}" width="0" height="10" rx="5" fill="${C.green}">
      ${anim('width', [0, F(4.86), F(5.6), 1], ['0', '0', String(BAR_W), String(BAR_W)])}
    </rect>

    <g opacity="0">
      ${anim('opacity', [0, F(5.62), F(5.72), 1], ['0', '0', '1', '1'])}
      <g transform="translate(${BAR_X + BAR_W + 26} ${Y.l5 - 6})">
        <g>
          ${anim('transform', [0, F(5.62), F(5.7), F(5.78), 1], ['0', '0', '1.25', '1', '1'], { type: 'scale' })}
          <circle cx="0" cy="0" r="5" fill="${C.green}">
            ${anim('opacity', [0, F(5.7), F(5.78), 1], ['0', '1', '1', '1'])}
          </circle>
          <circle cx="0" cy="0" r="5" fill="${C.green}" opacity="0">
            ${anim('r', [0, F(5.7), F(6.5), F(7.2), 1], ['5', '5', '12', '5', '5'])}
            ${anim('opacity', [0, F(5.7), F(6.5), F(7.2), 1], ['0', '0.5', '0', '0.5', '0'])}
          </circle>
          <text x="16" y="6" font-family="${MONO}" font-size="17" fill="${C.green}">live</text>
        </g>
      </g>
    </g>
  </g>

  <!-- строка 6: ссылка + курсор -->
  <g opacity="0">
    ${anim('opacity', [0, F(5.9), F(6.1), 1], ['0', '0', '1', '1'])}
    <text x="${URL_X}" y="${Y.l6}" font-family="${MONO}" font-size="18" fill="${C.blue}" text-decoration="underline">${URL_TEXT}</text>
    <rect x="${URL_X + URL_TEXT.length * 18 * 0.602 + 8}" y="${Y.l6 - 15}" width="10" height="20" fill="${C.sand}" opacity="0">
      ${anim('opacity', [0, F(6.0), F(7.35), 1], ['0', '1', '1', '0'])}
      ${anim('opacity', [0, 0.45, 0.5, 0.95, 1], ['1', '1', '0', '0', '1'], { dur: 1.05 })}
    </rect>
  </g>
`;

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-labelledby="title desc">
  <title id="title">Терминал: деплой портфолио</title>
  <desc id="desc">Тёмная карточка терминала. Печатается команда git push origin main, затем по очереди выполняются build, test и deploy, загорается зелёный статус live и появляется ссылка на сайт. Цикл повторяется.</desc>
  <defs>
    <linearGradient id="winG" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#10151c"/>
      <stop offset="1" stop-color="#0b0f14"/>
    </linearGradient>
    <linearGradient id="barG" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#1b222c"/>
      <stop offset="1" stop-color="#141a22"/>
    </linearGradient>
    <linearGradient id="sdG" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#d8c49a"/>
      <stop offset="1" stop-color="#f0e3c4"/>
    </linearGradient>
    <linearGradient id="grG" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#2ea043"/>
      <stop offset="1" stop-color="#56d364"/>
    </linearGradient>
    <radialGradient id="glowG" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="#3fb950" stop-opacity=".45"/>
      <stop offset="1" stop-color="#3fb950" stop-opacity="0"/>
    </radialGradient>
    <clipPath id="cmdClip">
      <rect x="${CMD_X}" y="${Y.l1 - 24}" width="0" height="34">
        ${anim('width', [0, F(0.55), F(2.05), 1], ['0', '0', String(CMD_W), String(CMD_W)])}
      </rect>
    </clipPath>
    <filter id="soft" x="-8%" y="-12%" width="116%" height="128%">
      <feDropShadow dx="0" dy="10" stdDeviation="16" flood-color="#000" flood-opacity="0.55"/>
    </filter>
  </defs>

  <rect width="${W}" height="${H}" fill="${C.bg}"/>
  <ellipse cx="${W / 2}" cy="360" rx="470" ry="60" fill="#0f1720" opacity=".7"/>

  <g filter="url(#soft)">
    <rect x="48" y="22" width="1104" height="316" rx="16" fill="${C.line}" opacity=".9"/>
    <rect x="50" y="24" width="1100" height="312" rx="15" fill="url(#winG)"/>
    <path d="M50 68 H1150" stroke="${C.line}" stroke-width="1"/>
    <rect x="50" y="24" width="1100" height="45" rx="15" fill="url(#barG)"/>
    <rect x="50" y="54" width="1100" height="15" fill="url(#barG)"/>
    <path d="M50 69 H1150" stroke="#0a0e13" stroke-width="1"/>
  </g>

  <!-- кнопки окна -->
  ${dot(82, 47, 6, C.red)}
  ${dot(104, 47, 6, C.yellow)}
  ${dot(126, 47, 6, C.dot)}

  <text x="160" y="53" font-family="${MONO}" font-size="15" fill="${C.dim}">deploy — zsh</text>
  <g transform="translate(1064 47)">
    <circle r="4" fill="${C.sand}" opacity=".7"/>
    <text x="12" y="5" font-family="${MONO}" font-size="14" fill="${C.dim}">main</text>
  </g>

  <!-- строка 1: промпт и команда -->
  <text x="${BODY_X}" y="${Y.l1}" font-family="${MONO}" font-size="${FS}" fill="${C.sand}">${PROMPT}</text>
  <text x="${BODY_X + PROMPT.length * CW}" y="${Y.l1}" font-family="${MONO}" font-size="${FS}" fill="${C.green}">${PROMPT2}</text>
  <g opacity="0">
    ${anim('opacity', [0, F(0.15), F(6.9), F(7.5), 1], ['0', '1', '1', '0', '0'])}
    <g clip-path="url(#cmdClip)">
      <text x="${CMD_X}" y="${Y.l1}" font-family="${MONO}" font-size="${FS}" fill="${C.text}">${CMD}</text>
    </g>
  </g>

  <!-- курсор у промпта -->
  <g opacity="0">
    ${anim('opacity', [0, F(0.45), F(0.55), F(7.45), F(7.55), 1], ['1', '1', '0', '0', '1', '1'])}
    <rect x="${CMD_X}" y="${Y.l1 - 18}" width="10" height="22" fill="${C.sand}">
      ${anim('opacity', [0, 0.45, 0.5, 0.95, 1], ['1', '1', '0', '0', '1'], { dur: 1.05 })}
    </rect>
  </g>

  <!-- курсор после набранной команды -->
  <g opacity="0">
    ${anim('opacity', [0, F(2.05), F(2.15), F(2.55), F(2.65), 1], ['0', '0', '1', '1', '0', '0'])}
    <rect x="${CMD_X + CMD_W + 3}" y="${Y.l1 - 18}" width="10" height="22" fill="${C.sand}">
      ${anim('opacity', [0, 0.45, 0.5, 0.95, 1], ['1', '1', '0', '0', '1'], { dur: 1.05 })}
    </rect>
  </g>

  <!-- всё содержимое гаснет в конце -->
  <g opacity="0">
    ${anim('opacity', [0, F(0.15), F(6.9), F(7.5), 1], ['0', '1', '1', '0', '0'])}
    ${content}
  </g>

  <!-- нижний блик -->
  <path d="M50 318 Q600 342 1150 318" fill="none" stroke="#ffffff" stroke-width="1" opacity=".04"/>
</svg>
`;

const output = SEEK === null
  ? svg
  : svg.replace(/<(animate|animateTransform) /g, `<$1 begin="-${SEEK}s" `);

writeFileSync(OUT, output);
console.log(`Готово: ${OUT}, ${(output.length / 1024).toFixed(1)} KB${SEEK === null ? '' : `, seek=${SEEK}s`}`);
