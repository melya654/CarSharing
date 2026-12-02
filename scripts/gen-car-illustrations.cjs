// Використання: node scripts/gen-car-illustrations.cjs client/public/images '[{"shape":"sedan","color":"#c9ccd1","title":"Renault Logan","file":"renault-logan.svg"}]'
// shape: sedan | hatchback | crossover | offroad | minivan | pickup | cabrio
// Генерує SVG-ілюстрації авто (вид збоку) за типом кузова і кольором.
// node gen-cars.cjs <outDir>
const fs = require('fs');
const path = require('path');
const out = process.argv[2];

const SHAPES = {
  sedan: {
    body: 'M30,205 L32,170 Q38,148 85,142 L175,136 Q205,100 245,90 L365,88 Q405,92 438,130 L525,140 Q565,146 570,172 L570,205 Z',
    windows: ['M190,134 Q215,104 250,97 L300,96 L300,134 Z', 'M310,96 L360,95 Q392,99 420,132 L310,134 Z'],
    wheels: [140, 462], r: 36, bottom: 205,
  },
  hatchback: {
    body: 'M30,205 L32,170 Q38,148 85,142 L175,134 Q205,98 245,88 L420,86 Q452,88 472,122 L492,150 Q497,170 497,205 Z',
    windows: ['M190,132 Q215,102 250,95 L305,94 L305,132 Z', 'M315,94 L412,93 Q436,96 455,128 L315,132 Z'],
    wheels: [135, 412], r: 36, bottom: 205, rear: 497,
  },
  crossover: {
    body: 'M30,210 L30,165 Q36,140 80,132 L165,126 Q195,88 235,74 L430,72 Q470,74 500,110 L540,128 Q568,138 570,165 L570,210 Z',
    windows: ['M180,124 Q205,92 240,82 L310,81 L310,124 Z', 'M320,81 L425,80 Q460,83 482,118 L320,122 Z'],
    wheels: [145, 460], r: 41, bottom: 210,
  },
  offroad: {
    body: 'M30,212 L30,160 Q34,138 70,132 L170,126 L215,74 L480,70 Q520,72 535,110 L545,130 Q570,138 570,160 L570,212 Z',
    windows: ['M185,124 L222,82 L320,80 L320,124 Z', 'M330,80 L470,78 Q505,82 518,118 L330,122 Z'],
    wheels: [145, 465], r: 43, bottom: 212,
  },
  minivan: {
    body: 'M30,210 L30,160 Q36,138 75,128 L130,120 Q170,70 220,62 L520,60 Q560,62 568,110 L570,210 Z',
    windows: ['M145,118 Q178,78 222,72 L300,71 L300,118 Z', 'M310,71 L400,70 L400,118 L310,118 Z', 'M410,70 L515,70 Q545,74 552,112 L410,116 Z'],
    wheels: [140, 470], r: 38, bottom: 210,
  },
  pickup: {
    body: 'M30,208 L30,165 Q36,142 80,135 L170,128 Q195,88 235,78 L340,76 Q355,78 360,110 L362,130 L570,132 L570,208 Z',
    windows: ['M185,126 Q208,94 240,86 L335,85 Q345,90 348,124 Z'],
    extra: '<path d="M362,132 L570,132" stroke="#000" stroke-opacity=".35" stroke-width="3"/>',
    wheels: [135, 470], r: 42, bottom: 208,
  },
  cabrio: {
    body: 'M30,200 L32,172 Q38,152 90,146 L210,140 L255,106 L263,108 L232,140 L540,142 Q568,148 570,172 L570,200 Z',
    windows: [],
    extra: '<path d="M300,140 Q305,118 330,116 L350,118 Q356,126 356,140 Z" fill="#111" opacity=".7"/>',
    wheels: [140, 465], r: 35, bottom: 200,
  },
};

function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const c = [n >> 16, (n >> 8) & 255, n & 255].map(v => Math.max(0, Math.min(255, Math.round(v * k))));
  return '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');
}

function svg({ shape, color, title }) {
  const s = SHAPES[shape];
  const cy = s.bottom - 2;
  const id = Math.random().toString(36).slice(2, 7);
  const wheels = s.wheels.map(x => `
    <circle cx="${x}" cy="${cy}" r="${s.r + 7}" fill="#0b0b0c"/>
    <circle cx="${x}" cy="${cy}" r="${s.r}" fill="#151515"/>
    <circle cx="${x}" cy="${cy}" r="${s.r * 0.62}" fill="url(#rim${id})"/>
    <circle cx="${x}" cy="${cy}" r="${s.r * 0.16}" fill="#2a2a2a"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 260" width="600" height="260" role="img" aria-label="${title}">
  <title>${title}</title>
  <defs>
    <linearGradient id="b${id}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${shade(color, 1.35)}"/>
      <stop offset=".45" stop-color="${color}"/>
      <stop offset="1" stop-color="${shade(color, 0.55)}"/>
    </linearGradient>
    <linearGradient id="g${id}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#9fb4c8"/><stop offset="1" stop-color="#2b3540"/>
    </linearGradient>
    <radialGradient id="rim${id}"><stop offset="0" stop-color="#d9d9d9"/><stop offset="1" stop-color="#6b6b6b"/></radialGradient>
  </defs>
  <ellipse cx="300" cy="${s.bottom + s.r - 4}" rx="275" ry="9" fill="#000" opacity=".35"/>
  <path d="${s.body}" fill="url(#b${id})"/>
  ${s.windows.map(w => `<path d="${w}" fill="url(#g${id})" opacity=".92"/>`).join('')}
  ${s.extra || ''}
  <path d="M60,${s.bottom - 30} L${(s.rear || 570) - 30},${s.bottom - 32}" stroke="#fff" stroke-opacity=".18" stroke-width="2"/>
  <rect x="33" y="${s.bottom - 44}" width="16" height="9" rx="3" fill="#ffd28a"/>
  <rect x="${(s.rear || 570) - 13}" y="${s.bottom - 44}" width="11" height="9" rx="3" fill="#c0262d"/>
  ${wheels}
</svg>
`;
}

const CARS = JSON.parse(process.argv[3]);
for (const c of CARS) {
  fs.writeFileSync(path.join(out, c.file), svg(c));
  console.log('wrote', c.file);
}
