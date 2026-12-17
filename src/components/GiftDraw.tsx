import confetti from 'canvas-confetti';
import { useEffect, useRef, useState } from 'react';
import { Gift, X, Check, Dices, ChevronRight } from 'lucide-react';
import { INITIAL_USERS } from '../data/initialData';
import { christmasYear, nextGift } from '../data/gifts';

const names = INITIAL_USERS.map(user => user.name);

export function GiftDraw({ users }: { users: typeof INITIAL_USERS }) {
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
  return year && <Round users={users} year={year} />;
}

function Round({ year, users }: { year: number; users: typeof INITIAL_USERS }) {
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

  const [spot, setSpot] = useState('');
  const canvas = useRef<HTMLCanvasElement>(null);
  const frame = useRef(0);
  const fireworks = useRef<ReturnType<typeof confetti.create> | null>(null);
  useEffect(() => () => {
    cancelAnimationFrame(frame.current);
    fireworks.current?.reset();
  }, []);

  function draw() {
    if (spot || complete) return;
    const next = nextGift(names, drawn);
    const pool = names.filter(n => !drawn.includes(n));
    const winner = next[next.length - 1];
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      save(next);
      return;
    }
    const steps = Math.ceil(18 / pool.length) * pool.length + pool.indexOf(winner);
    const duration = pool.length === 1 ? 1300 : 3400;
    const start = performance.now();
    let last = -1;
    function spin(now: number) {
      const t = Math.max(0, (now - start) / duration);
      if (t < 1) {
        const step = Math.floor(steps * (1 - (1-t) ** 1.8));
        if (last !== step) {
          last = step;
          setSpot(pool[step % pool.length]);
        }
        frame.current = requestAnimationFrame(spin);
        return;
      }
      setSpot('');
      save(next);
      if (!canvas.current || !dialog.current?.open) return;
      const surface = canvas.current;
      surface.width = surface.clientWidth;
      surface.height = surface.clientHeight;
      fireworks.current ??= confetti.create(surface);
      for (const x of [0.05, 0.95]) {
        void fireworks.current({ origin: { x, y: 0.73 }, angle: x < 0.5 ? 66 : 114,
          spread: 64, startVelocity: 30, gravity: 0.9, ticks: 115, scalar: 0.72,
          particleCount: 65, colors: ['#0A84FF', '#5AC8FA', '#FFFFFF', '#99EDFF', '#9373FF'] });
      }
    }
    spin(start);
  }

  function save(next: string[]) {
    setDrawn(next);
    try { localStorage.setItem(key, JSON.stringify(next)); } catch {}
  }

  return <>
    <div className="w-full max-w-xl mx-auto px-4 pt-3">
      <button className="giftLink flex w-full items-center gap-2 bg-white/[0.04] border border-white/10 rounded-2xl p-3 text-sm text-white font-bold"
        onClick={() => dialog.current?.showModal()}>
        <span aria-hidden="true" style={{fontSize:19}}>🎁</span> Amigo invisible
        <ChevronRight size={16} className="ml-auto text-zinc-400" />
      </button>
    </div>
    <dialog ref={dialog} aria-labelledby="gift-title"
      className="m-auto w-[calc(100%-2rem)] max-w-sm bg-zinc-950 text-white border border-white/15 rounded-[26px] p-5 shadow-[0_20px_50px_rgba(0,0,0,0.9)] max-h-[85dvh] overflow-y-auto backdrop:bg-black/80 backdrop:backdrop-blur-md">
      <canvas aria-hidden="true" ref={canvas} className="pointer-events-none absolute inset-0 z-10 w-full h-full" />
      <div className="flex items-center gap-2 mb-5">
        <Gift size={18} className="text-[#0A84FF]" />
        <h2 id="gift-title" className="text-base font-bold">Amigo invisible</h2>
        <button aria-label="Cerrar sorteo" className="ml-auto p-1.5 rounded-full bg-white/5 hover:bg-white/10 text-zinc-400 hover:text-white transition" onClick={() => dialog.current?.close()}><X size={16}/></button>
      </div>
      <div aria-live="polite" aria-atomic="true" className="text-center">
        <span className="text-[10px] text-[#5AC8FA] font-black uppercase tracking-widest bg-[#0A84FF]/20 px-2 py-1 rounded-md">
          {spot ? 'Sorteando…' : current ? 'Turno ' + drawn.length + ' de ' + names.length : 'Navidad ' + year}
        </span>
        {spot ? <div className="gift-charge mt-3 flex h-14 items-center justify-center">
          <Gift className="text-[#5AC8FA]" size={30}/>
        </div> : current ? <p key={current} className="gift-reveal text-sm text-zinc-300"><strong className="block mt-3 text-3xl font-black tracking-tight text-white">{current}</strong> entrega el regalo del amigo invisible.</p>
          : <p className="mt-3 text-xl font-bold tracking-tight">¿Quién entrega el primer regalo?</p>}
        {!spot && current === "Alan" && (
          <p className="gift-reveal mt-3 text-sm font-bold text-[#5AC8FA]">🎨 ¿Alan regaló un dibujo?</p>
        )}
      </div>
      <ul className="grid grid-cols-3 gap-2 my-5">
        {names.map(name => {
          const member = users.find(u => u.name === name);
          const selected = (spot || current) === name;
          const done = drawn.includes(name);
          return <li key={name} className={`${selected ? (spot ? "gift-focus" : "gift-winner") : ""} flex flex-col items-center gap-1.5 py-3 rounded-2xl border text-xs font-semibold ${selected ? 'border-[#0A84FF] bg-[#0A84FF]/20' : 'border-white/10 bg-white/[0.04]'} ${done && !selected ? 'opacity-60' : ''}`}>
            <div className="relative">
              <img src={member?.avatarUrl} alt="" className="w-11 h-11 rounded-full object-cover" />
              {done && <span className="absolute -bottom-1 -right-1 bg-[#0A84FF] rounded-full p-1 ring-2 ring-zinc-950"><Check aria-label="Ya salió" size={11} strokeWidth={3}/></span>}
            </div>
            {name}
          </li>;
        })}
      </ul>
      <button className="w-full py-3.5 px-6 rounded-2xl bg-gradient-to-r from-[#0A84FF] to-[#5AC8FA] hover:opacity-95 active:scale-[0.98] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-[0_0_25px_rgba(10,132,255,0.5)] transition"
        disabled={!!spot} onClick={() => complete ? dialog.current?.close() : draw()}>
        {complete ? <Check size={18}/> : <Dices className={spot ? "animate-spin" : ""} size={18}/>}
        {spot ? 'Eligiendo…' : complete ? 'Terminar' : current ? 'Sortear siguiente' : 'Sortear primero'}
      </button>
      {complete && <button className="w-full mt-4 text-sm font-semibold text-[#5AC8FA]" onClick={() => save([])}>Nueva ronda</button>}
      <p className="mt-4 text-center text-xs text-zinc-400">La ronda se guarda en este dispositivo.</p>
    </dialog>
  </>;
}
