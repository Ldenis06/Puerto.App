import { createContext, useContext, useEffect, useState } from 'react';

const endpoint = 'https://api.open-meteo.com/v1/forecast?latitude=-34.6083&longitude=-58.3644&current=temperature_2m,weather_code,cloud_cover,is_day,precipitation&timeformat=unixtime';
const period = 15 * 60_000;
type Weather = { time:number; temperature:number; cover:number; day:boolean; condition:string; rain:boolean; snow:boolean };
export const WeatherContext = createContext<Weather | null>(null);

export function WeatherLabel(){
  const w = useContext(WeatherContext);
  if (!w) return <span>Puerto Madero • 6 Integrantes</span>;
  return <a href="https://open-meteo.com/" target="_blank" rel="noreferrer"
    title={'Puerto Madero · '+w.condition+' · Datos de Open-Meteo'}
    aria-label={'Puerto Madero, '+w.temperature+' grados, '+w.condition+'. Datos de Open-Meteo'}>
    Puerto Madero · {w.temperature}° · {w.condition}
  </a>;
}

export function useWeather(){
  const [weather,setWeather] = useState<Weather|null>(null);
  useEffect(()=>{
    let last = 0;
    let pending:AbortController | undefined;
    let disposed = false;
    async function refresh(){
      const now = Date.now();
      setWeather(old => old && now-old.time < 2*period ? old : null);
      if (document.hidden || pending || now-last < period) return;
      const controller = new AbortController();
      pending = controller;
      const timer = window.setTimeout(()=>controller.abort(),9000);
      try {
        const response = await fetch(endpoint,{cache:'no-store',signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer'});
        if (!response.ok) return;
        const {current:c} = await response.json();
        if (!c || ![c.time,c.temperature_2m,c.weather_code,c.cloud_cover,c.is_day].every(Number.isFinite)
            || Math.abs(now-c.time*1000)>2*period || disposed) return;
        const code = c.weather_code;
        const snow = (code>=71 && code<=77) || code===85 || code===86;
        // Open-Meteo reports modeled accumulation for the preceding interval.
        // Ignore traces below 0.1 mm per 15 minutes in both the label and canvas.
        const rain = code>=51 && !snow && Number.isFinite(c.precipitation)
          && Number.isFinite(c.interval) && c.interval>0 && c.precipitation >= 0.1*c.interval/900;
        const sky = c.cloud_cover>=85?'Cubierto':c.cloud_cover>=45?'Nublado':c.cloud_cover>=15?'Pocas nubes':'Despejado';
        const condition = snow?'Nevada':rain?
          (code>=95?'Tormenta':code>=80?'Chaparrón':code>=61?'Lluvia':'Llovizna'):
          code>=51?sky:code>=45?'Niebla':code===3?'Cubierto':code===2?'Nublado':code===1?'Pocas nubes':'Despejado';
        last = now;
        setWeather({time:c.time*1000,temperature:Math.round(c.temperature_2m),day:!!c.is_day,
          cover:rain||snow||[3,45,48].includes(code)?1:c.cloud_cover/100,condition,rain,snow});
      } catch { /* Keep the time-based panorama when offline. */ }
      finally {clearTimeout(timer);pending=undefined}
    }
    refresh();
    const timer = window.setInterval(refresh,60000);
    document.addEventListener('visibilitychange',refresh);
    window.addEventListener('online',refresh);
    return ()=>{disposed=true;pending?.abort();clearInterval(timer);document.removeEventListener('visibilitychange',refresh);window.removeEventListener('online',refresh)};
  },[]);
  return weather;
}

export function clouds(ctx:CanvasRenderingContext2D,w:Weather){
  if(w.cover<.1)return;
  ctx.save();
  const dense = w.cover>.85;
  if(dense){
    ctx.fillStyle=w.rain?'#172640af':w.day?'#52698470':'#10162794';
    ctx.fillRect(-510,-62,1440,162);
  }
  for(let i=0;i<Math.round(w.cover*64);i++){
    const x=(i*397%1440)-510, y=(i*73%100)-38;
    const color=w.day&&!w.rain?'#deebfa':'#798eab';
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(1,.32);
    const g=ctx.createRadialGradient(0,0,0,0,0,86);
    g.addColorStop(0,color+(w.day?'89':'49'));g.addColorStop(1,color+'00');
    ctx.fillStyle=g;ctx.fillRect(-86,-86,172,172);
    ctx.restore();
  }
  ctx.restore();
}

// Sample the static waterfront in narrow strips. Only the water moves.
export function animateDock(canvas:HTMLCanvasElement,w:Weather|null){
  const ctx=canvas.getContext('2d')!;
  ctx.resetTransform();
  const source=document.createElement('canvas');
  source.width=canvas.width;source.height=canvas.height;
  source.getContext('2d')!.drawImage(canvas,0,0);
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  let visible=false,frame=0,last=0;
  function draw(now:number){
    frame=requestAnimationFrame(draw);
    if(now-last<50)return;
    last=now;
    const t=now/1000;
    const width=Math.min(canvas.width,Math.ceil(canvas.clientWidth*500/canvas.clientHeight)+20);
    const left=Math.floor((canvas.width-width)/2);
    if(w?.rain || w?.snow){
      ctx.drawImage(source,left,0,width,324,left,0,width,324);
      ctx.beginPath();
      for(let i=0;i<width/10;i++){
        const x=left+(i*193+(w.snow?9:-65)*t%width+width)%width;
        const y=(i*67+t*(w.snow?35:380))%324;
        ctx.moveTo(x,y);ctx.lineTo(x-(w.snow?0:2),y+(w.snow?3:11));
      }
      ctx.strokeStyle='#d2edff80';ctx.lineWidth=w.snow?3:1.4;ctx.stroke();
    }
    for(let y=324;y<500;y+=3){
      const d=y-324;
      const offset=(2.4*Math.sin(d*.28+t*1.8)+1.7*Math.sin(d*.11-t*1.3))*Math.min(1,d/20);
      ctx.drawImage(source,left,y,width,3,left+offset,y,width,3);
      if(d<110){
        ctx.globalAlpha=.21*(1-d/110);
        ctx.drawImage(source,left,320-d,width,3,left+offset*1.8,y,width,3);
        ctx.globalAlpha=1;
      }
    }
  }
  function sync(){
    cancelAnimationFrame(frame);
    if(visible&&!document.hidden&&!motion.matches)frame=requestAnimationFrame(draw);
    else if(motion.matches)ctx.drawImage(source,0,0);
  }
  const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync()});
  observer.observe(canvas);
  motion.addEventListener('change',sync);
  document.addEventListener('visibilitychange',sync);
  return ()=>{observer.disconnect();cancelAnimationFrame(frame);motion.removeEventListener('change',sync);document.removeEventListener('visibilitychange',sync)};
}
