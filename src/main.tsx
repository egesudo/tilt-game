import '@fontsource/nunito/800.css';
import '@fontsource/nunito/900.css';
import '@fontsource/dm-sans/500.css';
import '@fontsource/dm-sans/700.css';
import './ui/tokens.css';
import { render } from 'preact';
import { initPhysics } from './game/physics/world';

const root = document.getElementById('app')!;
root.innerHTML =
  '<div style="position:fixed;inset:0;display:grid;place-items:center;font:900 40px var(--font-display)">TILT<span style="color:var(--accent)">!</span></div>';

async function boot() {
  const [{ App }] = await Promise.all([import('./ui/App'), initPhysics()]);
  root.innerHTML = '';
  render(<App />, root);
}

boot().catch((err) => {
  console.error(err);
  root.innerHTML =
    '<div style="position:fixed;inset:0;display:grid;place-items:center;padding:24px;text-align:center">Oyun başlatılamadı. Tarayıcınız WebGL veya WebAssembly desteklemiyor olabilir.</div>';
});
