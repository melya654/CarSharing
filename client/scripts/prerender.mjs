// Пререндер (SSG): після `vite build` рендерить кожну сторінку в готовий HTML з даними.
// Браузер показує сторінку одразу, ще до JavaScript, а React потім «оживляє» її (hydration)
// і тихо оновлює дані з API. Запуск: npm run build.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const readJson = f => JSON.parse(fs.readFileSync(path.join(root, 'public', f), 'utf8'));

const cars = readJson('cars.json');
const pricing = readJson('pricing.json');
const reviews = readJson('reviews.json').filter(r => r.approved !== false);

// Ті самі дані, які сторінка отримала б з API або з public/*.json
function resolve(url) {
  const p = url.replace(/^https?:\/\/[^/]+/, ''); // адреса API без домену
  if (p === '/api/cars' || p === '/cars.json') return cars;
  const one = p.match(/^\/api\/cars\/(\d+)$/);
  if (one) return cars.find(c => c.id === Number(one[1])) ?? null;
  if (p === '/api/pricing') { const { promos, ...rest } = pricing; return rest; }
  if (p === '/pricing.json') return pricing;
  if (p === '/api/reviews') return [...reviews].sort((a, b) => b.date.localeCompare(a.date));
  if (p === '/reviews.json') return reviews;
  return null;
}

const routes = ['/', '/cars', '/compare', '/contacts', '/terms', '/booking-status', '/admin', ...cars.map(c => `/cars/${c.id}`)];

// Шрифти заголовків і тексту (кирилиця) вантажимо одразу, щоб текст не «стрибав» після заміни шрифту
const fonts = fs.readdirSync(path.join(dist, 'assets'))
  .filter(f => /^(unbounded-650|commissioner-420)-cyrillic-.*\.woff2$/.test(f))
  .map(f => `<link rel="preload" href="/assets/${f}" as="font" type="font/woff2" crossorigin />`).join('\n    ');
const template = fs.readFileSync(path.join(dist, 'index.html'), 'utf8')
  .replace('</head>', process.env.NO_FONT_PRELOAD ? '</head>' : `  ${fonts}\n  </head>`);
// Порожня оболонка для сторінок без пререндеру (адмінка, 404): vercel.json веде на неї
fs.writeFileSync(path.join(dist, 'app.html'), template);

const { render } = await import(pathToFileURL(path.join(root, 'dist-ssr', 'entry-server.js')).href);
const escape = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
// JSON усередині <script>: екрануємо «<», щоб текст даних не міг закрити тег
const safeJson = o => JSON.stringify(o).replace(/</g, '\u003c');

for (const url of routes) {
  let used;
  const run = () => {
    used = {};
    globalThis.__AUTOM_SSR__ = {
      resolve(u) { const d = resolve(u); if (d !== null) used[u] = d; return d; },
      head: null,
    };
    return render(url);
  };
  // Перший прохід довантажує ліниві сторінки (React.lazy). Другий рендерить їх одразу в HTML:
  // інакше React кладе вміст у прихований блок і показує його скриптом із затримкою (гірший LCP).
  await run();
  const html = await run();
  const head = globalThis.__AUTOM_SSR__.head;

  let page = template.replace('<div id="root"></div>',
    `<div id="root">${html}</div><script>window.__AUTOM_DATA__=${safeJson(used)};window.__AUTOM_ROUTE__=${JSON.stringify(url)}</script>`);
  // Сторінку вже видно з HTML, тому JavaScript вантажимо, коли браузер відмалював найбільший
  // елемент першого екрана (LCP), або одразу при першій дії користувача, або щонайпізніше через 4 с.
  // Так JS не конкурує з першим кадром, а посилання до того працюють як звичайні.
  page = page.replace(/\s*<link rel="modulepreload"[^>]*>/g, '')
    .replace(/<script type="module" crossorigin src="([^"]+)"><\/script>/,
      (_, src) => `<script type="module">let s=()=>{if(!s.d){s.d=1;import(${JSON.stringify(src)})}};` +
        `try{new PerformanceObserver(()=>setTimeout(s,150)).observe({type:'largest-contentful-paint',buffered:true})}catch(e){addEventListener('load',s)}` +
        `['pointerdown','keydown','touchstart','scroll'].forEach(e=>addEventListener(e,s,{once:true,passive:true}));setTimeout(s,4000)</script>`);
  if (head?.title) page = page.replace(/<title>[^<]*<\/title>/, `<title>${escape(head.title)} | AUTOM</title>`);
  if (head?.description) page = page.replace(/(<meta name="description" content=")[^"]*(")/, `$1${escape(head.description)}$2`);

  // /cars → cars.html і cars/index.html: так сторінку знайде і Vercel, і vite preview
  const files = url === '/' ? ['index.html'] : [`${url.slice(1)}.html`, `${url.slice(1)}/index.html`];
  for (const f of files) {
    fs.mkdirSync(path.dirname(path.join(dist, f)), { recursive: true });
    fs.writeFileSync(path.join(dist, f), page);
  }
  console.log(`prerendered ${url.padEnd(16)} ${(page.length / 1024).toFixed(1)} KB`);
}

fs.rmSync(path.join(root, 'dist-ssr'), { recursive: true, force: true });
