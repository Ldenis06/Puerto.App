import React,{useEffect,useState} from 'react';
import type { Expense,RouletteResult } from './types';
import {supabase,getNotebookSessionUserId} from './services/supabase';
import {getStoredExpenses,saveStoredExpenses,saveStoredRoulette} from './services/storage';

type Change={op:string;kind:'expense'|'paid'|'clear'|'spin'|'note';item:unknown};
type Status='checking'|'join'|'online'|'offline'|'retry';
const queueKey=(member:string)=>'puerto-pending-'+member;
function queue(member:string):Change[]{return JSON.parse(localStorage.getItem(queueKey(member))||'[]')}
const ping=()=>window.dispatchEvent(new Event('puerto-refresh'));
export function enqueue(member:string,kind:Change['kind'],item:unknown){
  const list=queue(member);
  if(kind==='spin')for(let i=list.length-1;i>=0;i--)if(list[i].kind==='spin')list.splice(i,1);
  list.push({op:crypto.randomUUID(),kind,item});
  localStorage.setItem(queueKey(member),JSON.stringify(list));
  ping();
}
async function call(member:string,body:Record<string,unknown>){
  await getNotebookSessionUserId();
  const {data,error}=await supabase.functions.invoke('puerto-sync',{body:{member,...body},signal:AbortSignal.timeout(15000)});
  if(error||!data)throw new Error('Sin conexión al grupo');
  return data;
}
export async function joinGroup(member:string,password:string){
  const data=await call(member,{action:'join',password});
  if(!data.joined)throw new Error('Verificá tu clave');
  ping();
}

export function useGroup(member:string|undefined,expenses:(v:Expense[])=>void,spin:(v:RouletteResult)=>void){
  const [status,set]=useState<Status>('checking');
  useEffect(()=>{
    if(!member)return;
    const id=member;
    let closed=false,busy=false,again=false;
    let channel:ReturnType<typeof supabase.channel>|undefined;
    set('checking');
    function connect(){
      if(channel||closed)return;
      channel=supabase.channel('puerto-sync-'+crypto.randomUUID())
        .on('postgres_changes',{event:'*',schema:'public',table:'puerto_signal'},change=>{
          const topic=(change.new as {topic:string}).topic;
          if(topic==='puerto_state')void refresh();
          else window.dispatchEvent(new Event('puerto-'+topic));
        }).subscribe(state=>{if(state==='SUBSCRIBED')void refresh()});
    }
    async function refresh(){
      if(closed)return;
      if(!navigator.onLine){set('offline');return}
      if(busy){again=true;return}
      busy=true;
      try{
        for(const change of queue(id)){
          if(closed)return;
          const response=await call(id,{action:'change',...change});
          if(response.join){set('join');return}
          if(!response.ok)throw new Error();
          localStorage.setItem(queueKey(id),JSON.stringify(queue(id).filter(x=>x.op!==change.op)));
        }
        const data=await call(id,{action:'read'});
        if(closed)return;
        if(data.join){set('join');return}
        connect();
        if(queue(id).length){again=true;return}
        const local=getStoredExpenses().filter(e=>!e.id.startsWith('exp-sync-'));
        const merged=[...Object.values(data.expenses) as Expense[],...local].sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
        saveStoredExpenses(merged);expenses(merged);
        if(data.spin){saveStoredRoulette(data.spin);spin(data.spin)}
        set('online');
      }catch{if(!closed)set(navigator.onLine?'retry':'offline')}
      finally{busy=false;if(again&&!closed){again=false;void refresh()}}
    }
    const resume=()=>{if(!document.hidden)void refresh()};
    const offline=()=>set('offline');
    const timer=setInterval(resume,60000);
    window.addEventListener('online',resume);
    window.addEventListener('offline',offline);
    window.addEventListener('puerto-refresh',refresh);
    document.addEventListener('visibilitychange',resume);
    void refresh();
    return ()=>{
      closed=true;clearInterval(timer);
      if(channel)void supabase.removeChannel(channel);
      window.removeEventListener('online',resume);
      window.removeEventListener('offline',offline);
      window.removeEventListener('puerto-refresh',refresh);
      document.removeEventListener('visibilitychange',resume);
    };
  },[member,expenses,spin]);
  return status;
}

export function GroupPanel({member,status}:{member:string;status:Status}){
  const [password,pass]=useState('');
  const [message,show]=useState('');
  const [busy,wait]=useState(false);
  const [active,mark]=useState(false);
  const supported='serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;
  useEffect(()=>{
    if(!supported)return;
    navigator.serviceWorker.ready.then(async reg=>{
      const sub=await reg.pushManager.getSubscription();
      mark(!!sub&&localStorage.getItem('puerto-push-owner')===member);
    }).catch(()=>mark(false));
  },[member,supported]);
  async function toggle(){
    wait(true);show('');
    try{
      if(!active && await Notification.requestPermission()!=='granted'){
        show('Permití las notificaciones en los ajustes del navegador.');return;
      }
      const reg=await navigator.serviceWorker.getRegistration();
      if(!reg?.active)throw new Error();
      let sub=await reg.pushManager.getSubscription();
      if(!active&&!sub){
        const {key}=await call(member,{action:'key'});
        if(!key)throw new Error();
        sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});
      }
      const result=await call(member,{action:'push',endpoint:active?null:sub?.endpoint});
      if(!result.ok)throw new Error();
      if(active)await sub?.unsubscribe();
      localStorage.setItem('puerto-push-owner',active?'':member);mark(!active);
    }catch{show('No se pudo cambiar el permiso. Revisá la conexión y los ajustes de notificaciones.')}
    finally{wait(false)}
  }
  return <section className="rounded-3xl border border-white/10 bg-white/5 p-4 space-y-3 col-span-full">
    <h2 className="font-bold">Sincronización del grupo</h2>
    <p className="text-sm text-zinc-300">{{checking:'Conectando…',online:'Conectado · Gastos nuevos y última ruleta compartidos.',offline:'Sin conexión. Tus cambios quedan pendientes.',retry:'Conexión interrumpida. Vamos a reintentar.',join:'Confirmá tu clave para conectar este dispositivo.'}[status]}</p>
    {status==='join'&&<form className="flex flex-wrap gap-2" onSubmit={async e=>{
      e.preventDefault();wait(true);show('');
      try{await joinGroup(member,password);pass('')}catch{show('Verificá la clave y tu conexión.')}finally{wait(false)}
    }}><input className="bg-black/40 p-3 rounded-xl min-w-0" type="password" autoComplete="current-password" placeholder="Tu clave" aria-label="Tu clave" required value={password} onChange={e=>pass(e.target.value)}/><button className="bg-blue-600 px-4 py-2 rounded-xl" disabled={busy}>Conectar</button></form>}
    {status==='online'&&(supported?<button className="bg-blue-600 rounded-xl p-3 text-sm font-bold" disabled={busy} onClick={toggle}>{active?'Desactivar notificaciones':'Activar notificaciones'}</button>:<p className="text-sm">Este navegador no admite avisos push. Probá con la app instalada.</p>)}
    {message&&<p role="status" className="text-sm">{message}</p>}
  </section>
}
