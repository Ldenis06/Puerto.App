import { WeatherContext, useWeather, animateDock } from './weather'
import type { ReactNode } from "react"
import {useEffect,useRef,useState} from 'react'
import './dock.css'
import { panorama, palettes } from './panorama'
function clock(){
 const now=new Date(Date.now()-3*3600000)
 const h=now.getUTCHours()
 const day=now.toISOString().slice(0,10)
 const event=day==='2026-12-31'||day==='2027-01-01'?'Año Nuevo':day>='2026-12-17'&&day<'2026-12-31'?'Navidad':'Normal'
 return {m:h<6?4:h<12?0:h<17?1:h<21?2:3,event}
}
export function Dock({children}:{children:ReactNode}){
 const weather=useWeather()
 const canvas=useRef<HTMLCanvasElement>(null)
 const [{m,event},tick]=useState(clock)
 useEffect(()=>{
   let id:number
   function update(){
     clearTimeout(id)
     tick(clock())
     id=window.setTimeout(update,60000-Date.now()%60000)
   }
   update()
   document.addEventListener('visibilitychange',update)
   return()=>{clearTimeout(id);document.removeEventListener('visibilitychange',update)}
 },[])
 useEffect(()=>{panorama(canvas.current!,m,weather);document.documentElement.style.setProperty('--sky',palettes[m][0]);document.documentElement.style.setProperty('--tone',palettes[m][1]);return animateDock(canvas.current!,weather)},[m,weather])
 useEffect(()=>{
 if(event!=='Año Nuevo'||matchMedia('(prefers-reduced-motion: reduce)').matches)return
 const layer=document.createElement('canvas')
 layer.style.cssText='position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:60'
 document.body.append(layer)
 const w=innerWidth,h=innerHeight
 layer.width=w*2;layer.height=h*2
 const ctx=layer.getContext('2d')!
 ctx.scale(2,2)
 const start=performance.now()+ (document.querySelector('.intro')?1800:0)
 const bursts=Array.from({length:7},(_,i)=>({x:w*(.2+i*0.39%0.6),y:h*(.15+Math.random()*.32),color:['#ffc352','#7edbff','#ff658a','#bd9aff'][i%4],sparks:Array.from({length:70},(_,k)=>({angle:k*.09,speed:65+Math.random()*115}))}))
 let id=0
 function play(now:number){
 const time=(now-start)/1000
 const target=document.querySelector('dialog[aria-labelledby="gift-title"][open]') || document.body
 if(layer.parentNode!==target)target.append(layer)
 ctx.clearRect(0,0,w,h)
 ctx.globalCompositeOperation='lighter'
 bursts.forEach(({x,y,color,sparks},i)=>{
 const t=time-i*.43
 if(t<0||t>1.5)return
 ctx.strokeStyle=color;ctx.lineWidth=1.5
 ctx.globalAlpha=Math.max(0,1-t/1.5)
 for(const {angle,speed} of sparks){
 ctx.beginPath()
 for(const dt of [Math.max(0,t-.09),t]){
 const d=speed*(1-Math.exp(-2*dt))
 ctx.lineTo(x+Math.cos(angle)*d,y+Math.sin(angle)*d+46*dt*dt)
 }
 ctx.stroke()
 }
 })
 if(time<4.2)id=requestAnimationFrame(play);else layer.remove()
 }
 id=requestAnimationFrame(play)
 return()=>{cancelAnimationFrame(id);layer.remove()}},[event])
 return <><div className="sky"><canvas ref={canvas} width="2880" height="500" aria-label="Puente de la Mujer y Puerto Madero"/><WeatherContext.Provider value={weather}>{children}</WeatherContext.Provider></div>
 {event!=='Normal'&&<div className="lights" aria-hidden>{Array.from({length:19},(_,i)=><i key={i} style={{color:['#ffd989','#ff5f78','#62eaff','#79fbbb'][i%4],marginTop:Math.abs(Math.sin(i*Math.PI/6))*6,animationDelay:-i*.47+'s'}}/>)}</div>}
 </>
}