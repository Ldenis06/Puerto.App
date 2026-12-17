import { WeatherContext, useWeather, clouds, animateDock } from './weather'
import type { ReactNode } from "react"
import {useEffect,useRef,useState} from 'react'
import './dock.css'
const palettes=[['#071629','#54c5fd','#b6edff'],['#030d2a','#1463dc','#8adfff'],['#180c38','#9453ce','#ff9960'],['#030924','#153782','#388bff'],['#020416','#12134b','#5365b3']]
function panorama(canvas:HTMLCanvasElement,m:number,weather:ReturnType<typeof useWeather>){
 const c=canvas.getContext('2d')!, [top,mid,edge]=palettes[m]
 let seed=475;const r=()=> (seed=seed*16807%2147483647)/2147483647
 c.setTransform(2,0,0,2,1020,124)
 function rect(x:number,y:number,w:number,h:number,color:string|CanvasGradient){c.fillStyle=color;c.fillRect(x,y,w,h)}
 function line(x:number,y:number,u:number,v:number,color:string,w:number){c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.lineWidth=w;c.strokeStyle=color;c.stroke()}
 let sky=c.createLinearGradient(0,-62,0,188);sky.addColorStop(0,top);sky.addColorStop(.49,mid);sky.addColorStop(.635,edge);sky.addColorStop(.65,mid);sky.addColorStop(1,'#050c1b');rect(-510,-62,1440,250,sky)
 c.save()
 if(weather?.day ?? (m<2))c.globalAlpha=0
 for(let i=0;i<(m===4?230:85);i++)rect(r()*1440-510,r()*134-62,r()+.2,.8,'#ffffff88')
 c.restore()
 if(!weather || weather.cover<.86){
 if(weather?.day ?? (m<3)){
 if(m!==2){
   const x=m===0?131:284,y=m===0?48:28
   const glow=c.createRadialGradient(x,y,8,x,y,48)
   glow.addColorStop(0,'#fffba5ed');glow.addColorStop(.32,'#ffbe4280');glow.addColorStop(1,'#ffc44300')
   rect(x-48,y-48,96,96,glow)
   c.save();c.lineCap='round'
   for(let i=0;i<12;i++){
     const dx=Math.cos(i*Math.PI/6),dy=Math.sin(i*Math.PI/6),len=i%2?18:22
     line(x+dx*14,y+dy*14,x+dx*len,y+dy*len,'#ffe788',1.65)
   }
   const disk=c.createLinearGradient(x,y-11,x,y+11)
   disk.addColorStop(0,'#fff9a2');disk.addColorStop(.55,'#ffda37');disk.addColorStop(1,m===0?'#ff921c':'#ffb219')
   c.fillStyle=disk;c.beginPath();c.arc(x,y,11,0,2*Math.PI);c.fill()
   c.restore()
 }else{
   c.fillStyle='#ffe6ae';c.beginPath();c.arc(286,78,16,0,7);c.fill()
 }
 }else{
 c.shadowBlur=42;c.shadowColor=edge;c.fillStyle='#e7f7ff';c.beginPath();c.arc(286,35,7,0,7);c.fill();c.shadowBlur=0
 }
 }
 if(weather)clouds(c,weather)
 for(let layer=0;layer<2;layer++)for(let x=-510;x<930;){
 let w=6+r()*16,h=7+r()*(Math.abs(x-210)>102?68:18),y=99-h
 c.globalAlpha=layer?.95:.42
 rect(x,y,w,h,'#06142b');rect(x+2,y-3,w*.6,3,'#071934');rect(x,y,w,.7,edge)
 if(h>52){rect(x+4,y-11,.6,10,'#0a1832');rect(x+4,y-12,1,1,'#ff5577')}
 for(let i=x+2;i<x+w-1;i+=3)for(let j=y+2;j<97;j+=3.5)if(r()>.42)rect(i,j,1.6,1,r()>.67?'#ffce8f':r()>.4?'#79bbff':'#29467d')
 x+=w+r()*3}
 c.globalAlpha=1
 for(let i=0;i<248;i++){let x=r()*1440-510,col=i%3?'#92daff':'#ffcb75';rect(x,98,1.7,1,col);for(let j=0;j<68;j++){c.globalAlpha=r()*.7*(1-j/68);rect(x+r()*9-4,100+j,1+r()*5,.7,col)}}
 c.globalAlpha=1
 for(let x=174;x<=281;x+=7)line(244,18,x,91,'#e1f6ffcc',.55)
 line(156,94,245,16,'#fff',3);line(157,96,244,19,'#76cfff',2)
 for(const x of [127,161,279,315])rect(x,92,6,9,'#0a1a2a')
 c.beginPath();c.moveTo(41,98);c.quadraticCurveTo(222,80,382,97);c.strokeStyle='#112341';c.lineWidth=5;c.stroke();c.strokeStyle='#fff3ca';c.lineWidth=1.6;c.stroke()
 for(let y=100;y<129;y++){c.globalAlpha=(129-y)/45;rect(157+(y-100)*1.8+r()*8,y,4+r()*10,.7,'#d0efff')}
 c.globalAlpha=1
}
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
 {event!=='Normal'&&<><div className="snow" aria-hidden>{Array.from({length:58},(_,i)=><i key={i} style={{left:i*37%100+'%',animationDelay:-i*.87+'s',animationDuration:9+i%9+'s',width:1+i%3,height:1+i%3}}/>)}</div><div className="lights" aria-hidden>{Array.from({length:19},(_,i)=><i key={i} style={{color:['#ffd989','#ff5f78','#62eaff','#79fbbb'][i%4],marginTop:Math.abs(Math.sin(i*Math.PI/6))*6,animationDelay:-i*.47+'s'}}/>)}</div></>}
 </>
}