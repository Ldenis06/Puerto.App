import { useCallback, useEffect, useState } from 'react';
import type { TabType } from './components/TabBar';

const order: TabType[] = ['ruleta', 'impostor', 'mapa', 'salidas', 'libretas', 'gastos', 'perfil'];

function readTab(): TabType {
  const tab = history.state?.puertoTab;
  return order.includes(tab) ? tab : 'ruleta';
}

export function useTabNavigation(enabled: boolean) {
  const [active, setActive] = useState(readTab);
  const show = useCallback((tab: TabType) => {
    setActive(tab);
    document.querySelector('.app-scroll')?.scrollTo(0, 0);
  }, []);
  const navigate = useCallback((tab: TabType) => {
    if (tab !== active) {
      history.pushState({ ...history.state, puertoTab: tab }, '');
      navigator.vibrate?.(12);
    }
    show(tab);
  }, [active, show]);

  useEffect(() => {
    if (!enabled) return;
    let start: Touch | undefined;
    const cancel = () => { start = undefined; };
    const restore = () => { cancel(); show(readTab()); };
    const blocked = () => document.querySelector('dialog[open], .fixed.inset-0:not(.snow)') ||
      (window.visualViewport?.scale ?? 1) > 1.01;
    function begin(e: TouchEvent) {
      cancel();
      if (e.touches.length !== 1 || blocked() || !(e.target instanceof Element)) return;
      if (!e.target.closest('.app-scroll, .harbor nav') ||
          e.target.closest('input,textarea,select,a,[contenteditable],.leaflet-container,.overflow-x-auto,dialog')) return;
      const t = e.touches[0];
      // Reserve the edges for Android and iOS navigation.
      if (t.clientX > 25 && t.clientX < innerWidth - 25) start = t;
    }
    function move(e: TouchEvent) {
      if (!start || e.touches.length !== 1) return cancel();
      const t = e.touches[0];
      const dy = Math.abs(t.clientY - start.clientY);
      const dx = Math.abs(t.clientX - start.clientX);
      if (dy > 10 && dy >= dx) cancel();
      else if (dx > Math.max(7, dy * 2) && e.cancelable) e.preventDefault();
    }
    function end(e: TouchEvent) {
      const origin = start;
      cancel();
      const t = e.changedTouches[0];
      if (!origin || !t || e.touches.length || origin.identifier !== t.identifier || blocked()) return;
      const dx = t.clientX - origin.clientX;
      if (Math.abs(dx) < Math.min(100, Math.max(58, innerWidth * .17)) ||
          Math.abs(dx) < 2 * Math.abs(t.clientY - origin.clientY)) return;
      const next = order[order.indexOf(active) + (dx < 0 ? 1 : -1)];
      if (!next) return;
      if (e.cancelable) e.preventDefault();
      navigate(next);
    }
    document.addEventListener('touchstart', begin, { passive: true });
    document.addEventListener('touchmove', move, { passive: false });
    document.addEventListener('touchend', end, { passive: false });
    document.addEventListener('touchcancel', cancel);
    window.addEventListener('popstate', restore);
    return () => {
      document.removeEventListener('touchstart', begin);
      document.removeEventListener('touchmove', move);
      document.removeEventListener('touchend', end);
      document.removeEventListener('touchcancel', cancel);
      window.removeEventListener('popstate', restore);
    };
  }, [active, enabled, navigate, show]);
  return [active, navigate] as const;
}
