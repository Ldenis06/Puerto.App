import { panorama } from './panorama'
import {Volume2, VolumeX, RotateCcw, Pause,Play,Hand,Timer,ChevronRight,Maximize,Minimize} from 'lucide-react'
import {createRoot} from 'react-dom/client'
import {createElement} from 'react'
const $=(id:string)=>document.getElementById(id)!
const icons=new Map()
function icon(id:string,component:any,size=22){
 if(!icons.has(id))icons.set(id,createRoot($(id)))
 icons.get(id).render(createElement(component,{size,strokeWidth:2,'aria-hidden':true}))
}
panorama($('dock') as HTMLCanvasElement,3,null)
icon('sound',Volume2);icon('pauseIcon',Pause,18);icon('resetIcon',RotateCcw,18);icon('fullscreen',Maximize,19)
if(!document.fullscreenEnabled)$('fullscreen').hidden=true
$('fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen({navigationUI:'hide'})}catch{}}
document.onfullscreenchange=()=>icon('fullscreen',document.fullscreenElement?Minimize:Maximize,19)
let audio:AudioContext|undefined, sound=true, tones:OscillatorNode[]=[]
function enable(){
 if(!sound)return
 try{audio??=new (window.AudioContext||(window as any).webkitAudioContext)();if(audio.state!=='running')void audio.resume().catch(()=>{} )}catch{$('sound').hidden=true}
}
function silence(){for(const o of tones){try{o.stop()}catch{}}tones=[]}
function tone(freq:number,delay:number,len:number,volume=.22,type:OscillatorType='sine'){
 if(!sound||!audio)return
 const a=audio,t=a.currentTime+delay,o=a.createOscillator(),g=a.createGain()
 o.type=type;o.frequency.value=freq
 g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(volume,t+.008);g.gain.exponentialRampToValueAtTime(.0001,t+len)
 o.connect(g).connect(a.destination);o.start(t);o.stop(t+len+.01);tones.push(o)
}
function schedule(ms:number){
 silence()
 for(let i=3;i>0;i--)if(ms>1000*i)tone(730+(3-i)*100,ms/1000-i,.13,.25)
 for(let i=0;i<6;i++){
  const t=ms/1000+i*.225
  tone(i%2?490:740,t,.42,.36,'triangle');tone(i%2?247:370,t,.38,.21,'square')
 }
}
let seconds=10,turn=1,end=0,remaining=10000,phase='ready',frame=0,timeout=0,lock:any
async function wake(){
 if(phase!=='live'){await lock?.release();lock=null;return}
 if(!lock||lock.released)try{lock=await navigator.wakeLock?.request('screen');if(phase!=='live')await lock?.release()}catch{}
}
function paint(){
 const value=Math.max(0,Math.ceil(remaining/1000))
 $('value').textContent=String(value).padStart(2,'0')
 $('progress').style.strokeDashoffset=String(100-100*remaining/(seconds*1000))
 document.body.classList.toggle('danger',phase==='lost'||(phase==='live'&&value<=3))
}
function view(){
 document.body.dataset.phase=phase
 const ready=phase==='ready', lost=phase==='lost', paused=phase==='paused'
 $('status').textContent=ready?'Por turno':lost?'¡Perdiste!':paused?'En pausa':'Turno '+turn
 $('prompt').textContent=ready?'Tocá para empezar':lost?'Tiempo agotado':paused?'Continuar':'Pasar turno'
 $('pad').setAttribute('aria-label',$('prompt').textContent!)
 $('pad').toggleAttribute('disabled',lost)
 $('pauseText').textContent=paused?'Continuar':'Pausa'
 $('resetText').textContent=lost?'Nueva partida':'Reiniciar'
 icon('pauseIcon',paused?Play:Pause,18)
 icon('actionIcon',lost?Timer:ready||paused?Play:Hand,18)
 $('hint').textContent=ready?'Respondé y tocá el contador para pasar el turno.':lost?'Turno '+turn+' · Se terminó el tiempo.':paused?'El tiempo quedó en pausa.':'El próximo jugador recibe '+seconds+' segundos.'
 document.querySelectorAll<HTMLButtonElement>('#options button').forEach(b=>{b.disabled=!ready&&!lost;b.setAttribute('aria-pressed',String(+b.value===seconds))})
 paint();void wake()
}
function stop(){cancelAnimationFrame(frame);clearTimeout(timeout)}
function finish(){
 if(phase!=='live')return
 if(performance.now()<end){timeout=window.setTimeout(finish,end-performance.now()+1);return}
 stop();phase='lost';remaining=0;view();navigator.vibrate?.([230,90,230,90,300])
}
function tick(){
 remaining=Math.max(0,end-performance.now())
 if(remaining<=0){finish();return}
 paint();frame=requestAnimationFrame(tick)
}
function start(ms:number){
 stop();enable();phase='live';remaining=ms;end=performance.now()+ms
 schedule(ms);tone(680,0,.1);tone(960,.055,.14)
 timeout=window.setTimeout(finish,ms+1);view();tick()
}
$('pad').onclick=()=>{
 if(phase==='live'){if(performance.now()>=end)return finish();turn++;navigator.vibrate?.(24)}
 if(phase!=='lost')start(phase==='paused'?remaining:seconds*1000)
}
$('pause').onclick=()=>{
 if(phase==='paused')return start(remaining)
 if(phase!=='live')return
 remaining=end-performance.now();if(remaining<=0)return finish()
 phase='paused';stop();silence();view()
}
function reset(){stop();silence();navigator.vibrate?.(0);phase='ready';turn=1;remaining=seconds*1000;view()}
$('reset').onclick=reset
document.querySelectorAll<HTMLButtonElement>('#options button').forEach(b=>b.onclick=()=>{seconds=+b.value;reset();enable();tone(840,0,.1,.12)})
$('sound').onclick=()=>{
 sound=!sound;icon('sound',sound?Volume2:VolumeX)
 $('sound').setAttribute('aria-pressed',String(sound))
 silence();enable()
 if(sound){if(phase==='live'&&end>performance.now())schedule(end-performance.now());tone(920,0,.18)}
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&phase==='live'){if(performance.now()>=end)finish();else void wake()}})
document.onkeydown=e=>{if(e.repeat&&(e.key===' '||e.key==='Enter'))e.preventDefault()}
view()
window.addEventListener('pagehide',reset)
