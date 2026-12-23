import '@fontsource/nunito/800.css';
import '@fontsource/nunito/900.css';
import '@fontsource/dm-sans/500.css';
import '@fontsource/dm-sans/700.css';
import './ui/tokens.css';
import { render } from 'preact';
import { initPhysics } from './game/physics/world';
import { safeStorage } from './game/store/safe-storage';
import { loadSettings } from './game/store/settings';
import { setLang, t } from './i18n';

// index.html already shows the static logo until the game is ready.
const root = document.getElementById('app')!;

async function boot() {
  const [{ App }] = await Promise.all([import('./ui/App'), initPhysics()]);
  root.innerHTML = '';
  render(<App />, root);
}

boot().catch((err) => {
  console.error(err);
  try {
    setLang(loadSettings(safeStorage()).lang);
  } catch {
    // No storage: the default language stays.
  }
  root.innerHTML = `<div style="position:fixed;inset:0;display:grid;place-items:center;padding:24px;text-align:center">${t('app.bootError')}</div>`;
});
