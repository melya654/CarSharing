// Рендер сторінки в HTML під час збірки (див. scripts/prerender.mjs)
import { StrictMode } from 'react';
import { prerenderToNodeStream } from 'react-dom/static';
import { StaticRouter } from 'react-router-dom';
import App from './App.jsx';

export async function render(url) {
  // prerender чекає, поки завантажаться ліниві сторінки (React.lazy), і віддає готовий HTML
  const { prelude } = await prerenderToNodeStream(
    <StrictMode>
      <StaticRouter location={url}>
        <App />
      </StaticRouter>
    </StrictMode>,
    // великі блоки (каталог) не виносимо в окремий прихований шматок: увесь HTML одразу видно
    { progressiveChunkSize: Infinity },
  );
  let html = '';
  for await (const chunk of prelude) html += chunk;
  return html;
}
