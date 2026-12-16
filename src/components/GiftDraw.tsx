import { useEffect, useRef, useState } from 'react';
import { Gift, X } from 'lucide-react';
import { INITIAL_USERS } from '../data/initialData';
import { christmasYear, nextGift } from '../data/gifts';

const names = INITIAL_USERS.map(user => user.name);

export function GiftDraw() {
  const [year, setYear] = useState(() => christmasYear(new Date()));
  useEffect(() => {
    const check = () => setYear(christmasYear(new Date()));
    const timer = setInterval(check, 30000);
    document.addEventListener('visibilitychange', check);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
    };
  }, []);
  return year && <Round year={year} />;
}

function Round({ year }: { year: number }) {
  const key = 'puerto-gifts-' + year;
  const dialog = useRef<HTMLDialogElement>(null);
  const [drawn, setDrawn] = useState<string[]>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(key) || '[]');
      if (Array.isArray(saved) && saved.every(n => names.includes(n))) return [...new Set<string>(saved)];
    } catch {}
    return [];
  });
  const current = drawn[drawn.length - 1];
  const complete = drawn.length === names.length;
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);

  function save(next: string[]) {
    setDrawn(next);
    try { localStorage.setItem(key, JSON.stringify(next)); } catch {}
  }

  return <>
    <button className="flex items-center justify-center gap-2 bg-emerald-950 text-amber-200 py-3 pt-[max(12px,env(safe-area-inset-top))] font-semibold"
      onClick={() => dialog.current?.showModal()}>
      <Gift size={18} /> Amigo invisible
    </button>
    <dialog ref={dialog} aria-labelledby="gift-title"
      className="m-auto w-[90vw] max-w-sm rounded-3xl border border-emerald-800 bg-gradient-to-b from-emerald-950 to-zinc-950 p-7 text-center text-white backdrop:bg-black/80">
      <button aria-label="Cerrar sorteo" className="absolute right-2 top-2 p-3" onClick={() => dialog.current?.close()}><X size={20}/></button>
      <Gift className="mx-auto mb-4 text-amber-200" size={42}/>
      <p className="text-xs uppercase tracking-widest text-amber-200">Navidad {year}</p>
      <h2 id="gift-title" className="mt-1 text-2xl font-bold">Amigo invisible</h2>
      <div aria-live="polite" aria-atomic="true" className="my-6">
        {current ? <>
          <p>Turno {drawn.length} de {names.length}</p>
          <p><strong className="block my-2 text-4xl text-amber-200">{current}</strong> entrega el regalo del amigo invisible.</p>
        </> : <p>¿Quién entrega el primer regalo?</p>}
      </div>
      <ul className="grid grid-cols-3 gap-2 mb-6 text-sm">
        {names.map(name => <li key={name} className={drawn.includes(name) ? 'text-amber-200' : 'text-white/70'}>
          {drawn.includes(name) && '✓ '}{name}
        </li>)}
      </ul>
      <button className="w-full rounded-2xl bg-amber-200 py-3 font-bold text-emerald-950"
        onClick={() => complete ? dialog.current?.close() : save(nextGift(names, drawn))}>
        {complete ? 'Terminar' : current ? 'Sortear siguiente' : 'Sortear primero'}
      </button>
      {complete && <button className="mt-4 underline" onClick={() => save([])}>Nueva ronda</button>}
      <p className="mt-4 text-xs text-white/70">Usen un solo celular. La ronda se guarda en este dispositivo.</p>
    </dialog>
  </>;
}
