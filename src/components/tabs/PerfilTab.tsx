import React, { useEffect, useRef, useState } from 'react';
import { Maximize, Minimize, Camera, Check, Repeat2, Save, ShieldCheck, Sparkles, Trash2, Upload, User as UserIcon } from 'lucide-react';
import { User } from '../../types';

interface Props { currentUser: User | null; users: User[]; onUpdateUser: (updatedUser: User) => void; onUpdateAvatar: (avatarUrl: string, password?: string) => Promise<void>; onUpdateAiDescription: (userId: string, description: string, password: string) => Promise<void>; isAdmin: boolean; onClearAllExpenses: () => void; canChangeProfile: boolean; unlimitedProfileChange?: boolean; onUseProfileChange: () => void; }

function ScreenMode(){
  const [full,setFull]=useState(!!document.fullscreenElement)
  const [error,setError]=useState(false)
  useEffect(()=>{
    const sync=()=>setFull(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange',sync)
    return ()=>document.removeEventListener('fullscreenchange',sync)
  },[])
  if(!document.fullscreenEnabled || matchMedia('(display-mode: fullscreen)').matches && !full)return null
  return <div>
    <button type="button" className="flex items-center gap-2 p-3 rounded-2xl border border-white/15 text-sm w-full bg-white/5" onClick={async()=>{
      setError(false)
      try{
        if(document.fullscreenElement)await document.exitFullscreen()
        else await document.documentElement.requestFullscreen({navigationUI:'hide'})
      }catch{setError(true)}
    }}>{full?<Minimize size={18}/>:<Maximize size={18}/>}{full?'Salir de pantalla completa':'Pantalla completa'}</button>
    {error&&<p role="status">El navegador no permitió cambiar el modo de pantalla.</p>}
  </div>
}

export const PerfilTab: React.FC<Props> = ({ currentUser, users, onUpdateUser, onUpdateAvatar, onUpdateAiDescription, isAdmin, onClearAllExpenses, canChangeProfile, unlimitedProfileChange = false, onUseProfileChange }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const [personalBio, setPersonalBio] = useState(currentUser?.bio || '');
  const [saved, setSaved] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [avatarSaving, setAvatarSaving] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmProfileChange, setConfirmProfileChange] = useState(false);
  const [selectedDescriptionUserId, setSelectedDescriptionUserId] = useState('');
  const [managedDescription, setManagedDescription] = useState('');
  const [descriptionSaving, setDescriptionSaving] = useState(false);
  const [descriptionError, setDescriptionError] = useState<string | null>(null);
  const selectedDescriptionUser = users.find((member) => member.id === selectedDescriptionUserId) || users[0] || null;
  useEffect(() => {
    if (selectedDescriptionUser) setManagedDescription(selectedDescriptionUser.aiDescription);
  }, [selectedDescriptionUser?.id, selectedDescriptionUser?.aiDescription]);
  if (!currentUser) return null;
  const updateAvatar = (file: File) => {
    setAvatarError(null);
    if (!file.type.startsWith('image/')) return setAvatarError('Elegí una imagen válida.');
    const reader = new FileReader();
    reader.onload = (event) => {
      const image = new Image();
      image.onload = async () => {
        const ratio = Math.min(192 / image.width, 192 / image.height, 1);
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(image.width * ratio)); canvas.height = Math.max(1, Math.round(image.height * ratio));
        canvas.getContext('2d')?.drawImage(image, 0, 0, canvas.width, canvas.height);
        const avatarUrl = canvas.toDataURL('image/jpeg', 0.72);
        const password = isAdmin ? window.prompt('Ingresá la contraseña de Denis para sincronizar la foto.') || undefined : undefined;
        if (isAdmin && !password) return;
        try {
          setAvatarSaving(true);
          await onUpdateAvatar(avatarUrl, password);
        } catch (reason) { setAvatarError(reason instanceof Error ? reason.message : 'No se pudo sincronizar la foto.'); }
        finally { setAvatarSaving(false); }
      };
      image.onerror = () => setAvatarError('No se pudo procesar la imagen.'); image.src = String(event.target?.result || '');
    };
    reader.readAsDataURL(file);
  };
  const saveBio = (event: React.FormEvent) => { event.preventDefault(); onUpdateUser({ ...currentUser, bio: personalBio.trim().slice(0, 280) }); setSaved(true); window.setTimeout(() => setSaved(false), 1800); };
  const saveManagedDescription = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedDescriptionUser || !managedDescription.trim() || descriptionSaving) return;
    const password = window.prompt('Ingresá la contraseña de Denis para guardar esta descripción.');
    if (!password) return;
    try {
      setDescriptionSaving(true); setDescriptionError(null);
      await onUpdateAiDescription(selectedDescriptionUser.id, managedDescription.trim(), password);
    } catch (reason) { setDescriptionError(reason instanceof Error ? reason.message : 'No se pudo guardar la descripción.'); }
    finally { setDescriptionSaving(false); }
  };
  return <div className="space-y-4 pb-24 animate-fadeIn">
    <ScreenMode/>
    <a href="https://open-meteo.com/" target="_blank" rel="noreferrer" className="block text-xs text-zinc-400 underline col-span-full">Clima de Puerto Madero · Open-Meteo</a>
    <section className="relative overflow-hidden rounded-[26px] border border-white/15 bg-gradient-to-b from-white/[0.06] to-zinc-950/80 p-5 text-center backdrop-blur-xl">
      <div className="relative mx-auto mb-3 w-24"><div className="h-24 w-24 rounded-full bg-gradient-to-tr from-[#0A84FF] to-[#5AC8FA] p-1 shadow-[0_0_20px_rgba(10,132,255,0.4)]"><img src={currentUser.avatarUrl} alt={currentUser.name} className="h-full w-full rounded-full bg-black object-cover" /></div><div className="absolute bottom-0 right-0 flex gap-1"><button type="button" onClick={() => fileInputRef.current?.click()} className="rounded-full border-2 border-black bg-[#0A84FF] p-2 text-white" title="Subir foto"><Upload className="h-3.5 w-3.5" /></button><button type="button" onClick={() => cameraInputRef.current?.click()} className="rounded-full border-2 border-black bg-zinc-800 p-2 text-white" title="Tomar foto"><Camera className="h-3.5 w-3.5" /></button></div><input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={(event) => event.target.files?.[0] && updateAvatar(event.target.files[0])} /><input ref={cameraInputRef} type="file" accept="image/*" capture="user" className="hidden" onChange={(event) => event.target.files?.[0] && updateAvatar(event.target.files[0])} /></div>
      <h2 className="text-xl font-extrabold text-white">{currentUser.name}</h2>{isAdmin && <span className="mt-2 inline-flex items-center gap-1 rounded-full border border-[#0A84FF]/40 bg-[#0A84FF]/15 px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-[#5AC8FA]"><ShieldCheck className="h-3.5 w-3.5" /> Administración</span>}<p className="mt-1 text-xs text-zinc-400">🎂 Cumpleaños: {currentUser.birthday} <span className="px-1">•</span> 📍 Puerto Madero</p>{avatarSaving && <p className="mt-3 text-xs text-[#5AC8FA]">Sincronizando foto...</p>}{avatarError && <p className="mt-3 text-xs text-red-300">{avatarError}</p>}
    </section>
    <section className="rounded-[26px] border border-white/10 bg-white/[0.04] p-4 backdrop-blur-xl"><div className="mb-2 flex items-center justify-between"><span className="flex items-center gap-1.5 text-xs font-bold text-white"><UserIcon className="h-4 w-4 text-[#0A84FF]" /> Bio personal</span><span className="text-[10px] text-zinc-500">{personalBio.length}/280</span></div><form onSubmit={saveBio} className="space-y-2.5"><textarea maxLength={280} rows={3} value={personalBio} onChange={(event) => setPersonalBio(event.target.value)} className="w-full rounded-xl border border-white/15 bg-black/60 p-3 text-xs leading-relaxed text-white outline-none focus:border-[#0A84FF]" placeholder="Escribí unas palabras sobre vos..." /><div className="flex justify-end"><button type="submit" className="flex items-center gap-1.5 rounded-xl bg-[#0A84FF] px-3 py-1.5 text-xs font-bold text-white">{saved ? <><Check className="h-3.5 w-3.5" /> Guardado</> : <><Save className="h-3.5 w-3.5" /> Guardar bio</>}</button></div></form></section>
    <section className="rounded-[26px] border border-[#0A84FF]/30 bg-[#0A84FF]/10 p-4"><div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[#5AC8FA]"><Sparkles className="h-4 w-4" /> Descripción IA</div><p className="rounded-xl border border-white/10 bg-black/50 p-3 text-xs italic leading-relaxed text-zinc-200">“{currentUser.aiDescription}”</p></section>
    {isAdmin && <section className="rounded-[26px] border border-[#0A84FF]/35 bg-white/[0.04] p-4"><div className="mb-3 flex items-center gap-1.5 text-xs font-bold text-[#5AC8FA]"><ShieldCheck className="h-4 w-4" /> Administrar descripciones IA</div><form onSubmit={saveManagedDescription} className="space-y-2.5"><label className="block text-[11px] font-semibold text-zinc-300" htmlFor="description-member">Perfil</label><select id="description-member" value={selectedDescriptionUser?.id || ''} onChange={(event) => { setSelectedDescriptionUserId(event.target.value); setDescriptionError(null); }} className="w-full rounded-xl border border-white/15 bg-black/60 px-3 py-2.5 text-sm text-white outline-none focus:border-[#0A84FF]">{users.map((member) => <option key={member.id} value={member.id}>{member.name}</option>)}</select><label className="block text-[11px] font-semibold text-zinc-300" htmlFor="description-ia">Descripción</label><textarea id="description-ia" value={managedDescription} onChange={(event) => setManagedDescription(event.target.value)} maxLength={280} rows={4} className="w-full resize-none rounded-xl border border-white/15 bg-black/60 p-3 text-xs leading-relaxed text-white outline-none focus:border-[#0A84FF]" />{descriptionError && <p role="alert" className="text-xs text-red-300">{descriptionError}</p>}<div className="flex items-center justify-between gap-3"><span className="text-[10px] text-zinc-500">{managedDescription.length}/280</span><button type="submit" disabled={descriptionSaving || !managedDescription.trim()} className="flex items-center gap-1.5 rounded-xl bg-[#0A84FF] px-3 py-2 text-xs font-bold text-white disabled:opacity-50">{descriptionSaving ? 'Guardando...' : <><Save className="h-3.5 w-3.5" /> Guardar descripción</>}</button></div></form></section>}
    {canChangeProfile && <section className="rounded-[26px] border border-amber-400/25 bg-amber-400/5 p-4"><div className="flex items-start justify-between gap-3"><div><div className="flex items-center gap-1.5 text-xs font-bold text-amber-200"><Repeat2 className="h-4 w-4" /> {unlimitedProfileChange ? 'Cambiar perfil' : '¿Elegiste el perfil equivocado?'}</div><p className="mt-1 text-[11px] leading-relaxed text-zinc-400">{unlimitedProfileChange ? 'Podés elegir otro perfil sin volver a ingresar una contraseña.' : 'Podés volver a elegir tu perfil una única vez en este dispositivo.'}</p></div><button type="button" onClick={() => setConfirmProfileChange(true)} className="shrink-0 rounded-xl border border-amber-400/35 bg-amber-400/10 px-3 py-2 text-[11px] font-bold text-amber-200">{unlimitedProfileChange ? 'Cambiar perfil' : 'Cambiar una vez'}</button></div></section>}
    {isAdmin && <section className="rounded-[26px] border border-red-500/30 bg-red-500/10 p-4"><div className="flex items-start justify-between gap-3"><div><div className="flex items-center gap-1.5 text-xs font-bold text-red-200"><ShieldCheck className="h-4 w-4" /> Administración de gastos</div><p className="mt-1 text-[11px] leading-relaxed text-zinc-400">Podés borrar todo el historial de gastos guardado en este dispositivo.</p></div><button type="button" onClick={() => setConfirmClear(true)} className="shrink-0 rounded-xl border border-red-500/35 bg-red-500/15 p-2 text-red-300"><Trash2 className="h-4 w-4" /></button></div></section>}
    {confirmClear && <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/85 p-4 backdrop-blur-md"><div role="alertdialog" aria-modal="true" className="w-full max-w-sm rounded-[26px] border border-red-500/40 bg-zinc-950 p-5"><h3 className="font-bold text-white">¿Borrar todos los gastos?</h3><p className="mt-2 text-xs text-zinc-400">Se borrarán únicamente los gastos de este dispositivo.</p><div className="mt-5 grid grid-cols-2 gap-2"><button type="button" onClick={() => setConfirmClear(false)} className="rounded-xl border border-white/15 py-2.5 text-xs font-bold text-zinc-300">Cancelar</button><button type="button" onClick={() => { onClearAllExpenses(); setConfirmClear(false); }} className="rounded-xl bg-red-500 py-2.5 text-xs font-bold text-white">Borrar</button></div></div></div>}
    {confirmProfileChange && <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/85 p-4 backdrop-blur-md"><div role="alertdialog" aria-modal="true" className="w-full max-w-sm rounded-[26px] border border-amber-400/35 bg-zinc-950 p-5"><h3 className="font-bold text-white">{unlimitedProfileChange ? 'Cambiar perfil' : 'Cambiar perfil una única vez'}</h3><p className="mt-2 text-xs leading-relaxed text-zinc-400">{unlimitedProfileChange ? 'Vas a volver a la pantalla de selección y podrás entrar a otro perfil sin contraseña.' : 'Vas a volver a la pantalla de selección. Después de elegir el perfil correcto, no podrás cambiarlo nuevamente desde la app.'}</p><div className="mt-5 grid grid-cols-2 gap-2"><button type="button" onClick={() => setConfirmProfileChange(false)} className="rounded-xl border border-white/15 py-2.5 text-xs font-bold text-zinc-300">Cancelar</button><button type="button" onClick={onUseProfileChange} className="rounded-xl bg-amber-400 py-2.5 text-xs font-bold text-black">Continuar</button></div></div></div>}
  </div>;
};
