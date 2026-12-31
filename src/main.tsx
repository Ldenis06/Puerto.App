import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.addEventListener('message',e=>{if(e.data==='refresh')window.dispatchEvent(new Event('puerto-refresh'))});
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, { updateViaCache: 'none' })
      .then(registration => {
        const update = () => registration.update().catch(() => {});
        window.addEventListener('online', update);
        document.addEventListener('visibilitychange', () => {
          if (!document.hidden) update();
        });
      })
      .catch((error) => console.warn('No se pudo activar el modo sin conexión.', error));
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Keep the focused field visible when the on-screen keyboard overlays the layout.
let pending = 0;
function revealField(){
  const field = document.activeElement;
  if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement)) return;
  clearTimeout(pending);
  pending = window.setTimeout(()=>{
    if (document.activeElement !== field) return;
    const viewport = window.visualViewport;
    const top = viewport?.offsetTop ?? 0;
    const rect = field.getBoundingClientRect();
    if (rect.top < top+10 || rect.bottom > top+(viewport?.height ?? innerHeight)-90)
      field.scrollIntoView({block:'center',inline:'nearest'});
  },150);
}
window.visualViewport?.addEventListener('resize',revealField);
document.addEventListener('focusin',revealField);
