import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/geist';
import '@fontsource-variable/geist-mono';
import './index.css';
import { App } from './App';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { startBridge } from '@/native/bridge';
import { checkForUpdateNow } from '@/lib/update';

const root = document.getElementById('root')!;

/**
 * Last line of defence: if the app ever fails so badly that nothing is on screen, say so (with the
 * error, so it can be reported) instead of leaving a blank black screen. Plain DOM, no React.
 */
function showCrash(error: unknown) {
  if (document.getElementById('crash')) return;
  const message = error instanceof Error ? `${error.message}\n\n${error.stack ?? ''}` : String(error);
  const box = document.createElement('div');
  box.id = 'crash';
  box.setAttribute('style', 'position:fixed;inset:0;z-index:9999;overflow:auto;background:#000;color:#fff;padding:56px 20px 32px;font:15px/1.5 system-ui,sans-serif');
  const line = (tag: string, text: string, style: string) => {
    const el = document.createElement(tag);
    el.textContent = text;
    el.setAttribute('style', style);
    box.appendChild(el);
    return el;
  };
  line('p', `Lock In ${__APP_VERSION__}`, 'font:11px monospace;text-transform:uppercase;opacity:.5;margin:0');
  line('h1', 'Something went wrong', 'font-size:30px;letter-spacing:-.03em;margin:12px 0');
  line('p', 'Your data is safe and reminders keep ringing. Take a screenshot of this and send it over, then tap Reload.', 'opacity:.65;margin:0 0 16px');
  line('pre', message, 'white-space:pre-wrap;word-break:break-word;font:11px/1.45 monospace;border:1px solid rgba(255,255,255,.25);padding:12px;opacity:.8');
  const reload = line('button', 'RELOAD', 'margin-top:16px;width:100%;height:48px;border:0;background:#fff;color:#000;font:12px monospace');
  reload.addEventListener('click', () => location.reload());
  document.body.appendChild(box);
}

window.addEventListener('error', (e) => {
  // Only when the app has nothing on screen; small errors elsewhere shouldn't cover it.
  setTimeout(() => !root.hasChildNodes() && showCrash(e.error ?? e.message), 50);
});

try {
  startBridge();
} catch (e) {
  console.error('Lock In: bridge failed to start', e);
}
checkForUpdateNow();

createRoot(root, {
  onUncaughtError: (error) => showCrash(error),
}).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
