import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

const rootEl = document.getElementById('root');
if (!rootEl) {
  throw new Error('Root-Element #root wurde in index.html nicht gefunden.');
}

try {
  createRoot(rootEl).render(<App />);
} catch (err) {
  const msg = err instanceof Error ? err.stack || err.message : String(err);
  const pre = document.createElement('pre');
  pre.textContent = `Startfehler: ${msg}`;
  pre.setAttribute(
    'style',
    'margin:16px;padding:16px;background:#0b1220;color:#fca5a5;border:2px solid #ef4444;border-radius:6px;white-space:pre-wrap;font-family:monospace;'
  );
  rootEl.replaceChildren(pre);
}
