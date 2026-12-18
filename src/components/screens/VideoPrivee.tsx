import React, { useEffect, useRef, useState } from 'react';
import { Download, Film, Lock } from 'lucide-react';
import { getDeviceId, getSavedName } from '@/game/leaderboard';
import { cleOfficielle } from '@/game/tchat-officiel';

const API = 'https://sprinter-leaderboard.benbezi-sprinter.workers.dev/marques/tchat/';
const bouton = 'flex items-center justify-center gap-2 text-xs font-black py-2.5 px-3 rounded-xl bg-sky-300 text-black disabled:opacity-50';
const identite = () => ({ name: getSavedName() || '', device_id: getDeviceId() });
const normaliser = (s: string) => s.normalize('NFC').trim().toLowerCase();

export function EnvoiVideo({ pour, fr }: { pour: string; fr: boolean }) {
  const champ = useRef<HTMLInputElement>(null);
  const [f, choisir] = useState<File | null>(null);
  const [message, dire] = useState('');
  const [occupe, attente] = useState(false);
  const [src, url] = useState('');
  useEffect(() => {
    if (!f) return;
    const lien = URL.createObjectURL(f);
    url(lien);
    return () => URL.revokeObjectURL(lien);
  }, [f]);
  const selection = (file?: File) => {
    choisir(null); dire('');
    if (!file) return;
    if (!/\.mp4$/i.test(file.name) || !file.size || file.size > 12*1024*1024) {
      dire(fr ? 'Choisis un MP4 de 12 Mo maximum.' : 'Choose an MP4 up to 12 MB.'); return;
    }
    const pseudo = /^Dossard - (.+)\.mp4$/i.exec(file.name)?.[1];
    if (pseudo && normaliser(pseudo) !== normaliser(pour)) {
      dire(fr ? 'Le pseudo du fichier ne correspond pas au destinataire.' : 'File name does not match the recipient.'); return;
    }
    choisir(file);
  };
  const envoi = async () => {
    if (!f || occupe) return;
    attente(true); dire('');
    try {
      const body = new FormData();
      for (const [k,v] of Object.entries(identite())) body.set(k,v);
      body.set('pour', pour); body.set('video', f, 'video.mp4');
      const cle = cleOfficielle();
      const r = await fetch(API+'officiel/video', {method:'POST', body, headers:cle ? {'X-Sprinter-Tchat':cle} : {}});
      if (!r.ok) {
        dire(r.status===403 ? (fr ? 'Compte officiel requis.' : 'Official account required.')
          : r.status===404 ? (fr ? 'Compte du destinataire introuvable.' : 'Recipient not found.')
          : (fr ? 'Envoi refusé. Vérifie le MP4.' : 'Upload rejected. Check your MP4.'));
        return;
      }
      choisir(null); dire((fr ? 'Vidéo envoyée en privé à ' : 'Video sent privately to ') + pour);
    } catch { dire(fr ? 'Envoi non confirmé. Vérifie ta connexion.' : 'Upload not confirmed. Check your connection.'); }
    finally { attente(false); }
  };
  return <div className="flex flex-col gap-1 text-[11px] text-sky-200">
    <input type="file" ref={champ} hidden accept=".mp4,video/mp4" onChange={e => { selection(e.target.files?.[0]); e.target.value=''; }}/>
    {!f ? <button className="flex items-center gap-2 py-1.5 font-bold" onClick={()=>champ.current?.click()}>
      <Film size={16}/>SprinterGame · {fr ? 'Vidéo privée' : 'Private video'} → {pour}</button>
      : <div className="flex gap-2 items-center rounded-xl bg-sky-900/30 p-2">
        {src && <video src={src} muted playsInline controls preload="metadata" className="w-16 h-28 object-contain"/>}
        <div className="min-w-0 flex-1">
          <div className="truncate">{f.name}</div>
          <b className="block my-1 break-words">SprinterGame → {pour}</b>
          <div className="flex gap-2"><button className={bouton} disabled={occupe} onClick={envoi}><Lock size={13}/>
            {occupe?'…':fr?'Envoyer en privé':'Send privately'}</button>
            <button disabled={occupe} onClick={()=>choisir(null)}>{fr?'Annuler':'Cancel'}</button></div>
        </div></div>}
    {message && <span role="status">{message}</span>}
  </div>;
}

const hex = (b: Uint8Array) => Array.from(b, n => n.toString(16).padStart(2,'0')).join('');
const base64 = (f: File) => new Promise<string>((ok,ko) => {
  const r = new FileReader();
  r.onerror = () => ko(r.error);
  r.onload = () => ok(String(r.result).split(',')[1]);
  r.readAsDataURL(f);
});

export function RetraitVideo({ id, fr, titre }: { id: number; fr: boolean; titre?: string }) {
  const [ticket] = useState(() => hex(crypto.getRandomValues(new Uint8Array(16))));
  const [pret, charger] = useState<{ file: File; sha: string } | null>(null);
  const [occupe, attente] = useState(false);
  const [erreur, dire] = useState('');
  const [sauve, demander] = useState(false);
  const [fini, terminer] = useState(false);
  const [source, setSource] = useState('');
  useEffect(() => {
    if (!pret) { setSource(''); return; }
    const url = URL.createObjectURL(pret.file);
    setSource(url);
    return () => URL.revokeObjectURL(url);
  }, [pret]);
  const requete = (action: string, sha?: string) => fetch(API+'video', {
    method:'POST', cache:'no-store', headers:{'Content-Type':'application/json'},
    body:JSON.stringify({...identite(), action, id, ticket, sha}),
  });
  const ouvrir = async () => {
    if (occupe) return;
    attente(true); dire('');
    try {
      const r=await requete('ouvrir');
      if (r.status===404) { terminer(true); return; }
      if (r.status===409) { dire(fr?'Retrait en cours. Réessaie dans cinq minutes.':'Already open. Retry in five minutes.'); return; }
      if (!r.ok || !r.headers.get('content-type')?.includes('video/mp4')) throw Error();
      const contenu=await r.arrayBuffer();
      const sha=hex(new Uint8Array(await crypto.subtle.digest('SHA-256',contenu)));
      charger({file:new File([contenu],'SprinterGame-'+id+'.mp4',{type:'video/mp4'}),sha});
    } catch { dire(fr?'Téléchargement interrompu. Réessaie.':'Download interrupted. Try again.'); }
    finally { attente(false); }
  };
  const confirmer = async () => {
    if (!pret) return;
    attente(true); dire('');
    try {
      const r=await requete('confirmer',pret.sha);
      if (!r.ok && r.status!==404) throw Error();
      charger(null); terminer(true);
    } catch { dire(fr?'Retrait non confirmé. Réessaie.':'Removal not confirmed. Retry.'); }
    finally { attente(false); }
  };
  const enregistrer = async () => {
    if (!pret || occupe) return;
    const {file}=pret;
    attente(true); dire('');
    try {
      const p=(window as any).Capacitor?.Plugins;
      if (p?.Filesystem && p?.Share) {
        const path='sprinter-'+ticket+'.mp4';
        const temp=await p.Filesystem.writeFile({path,directory:'CACHE',data:await base64(file)});
        try { await p.Share.share({files:[temp.uri],title:file.name}); }
        finally { await p.Filesystem.deleteFile({path,directory:'CACHE'}).catch(()=>{}); }
      } else if ((window as any).showSaveFilePicker) {
        const handle=await (window as any).showSaveFilePicker({suggestedName:file.name,types:[{description:'MP4',accept:{'video/mp4':['.mp4']}}]});
        const flux=await handle.createWritable();
        await flux.write(file); await flux.close();
        demander(true); await confirmer(); return;
      } else if (navigator.canShare?.({files:[file]})) {
        await navigator.share({files:[file],title:file.name});
      } else {
        const a=document.createElement('a');
        a.href=URL.createObjectURL(file); a.download=file.name;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(()=>URL.revokeObjectURL(a.href),60000);
      }
      // Le système a ouvert le partage ou le téléchargement. Il ne garantit
      // pas l'écriture du fichier. Garder la vidéo jusqu'à confirmation.
      demander(true);
    } catch { dire(fr?'Enregistrement annulé ou impossible. La vidéo reste disponible.':'Not saved. Your video is still available.'); }
    finally { attente(false); }
  };
  if (fini) return <p className="text-xs">{fr?'Vidéo retirée du tchat.':'Video removed from chat.'}</p>;
  return <div className="my-2 flex flex-col gap-2 text-xs" onPointerUp={e=>e.stopPropagation()} onClick={e=>e.stopPropagation()}>
    {pret && source && <video src={source} controls playsInline preload="metadata"
      aria-label={titre || (fr ? 'Vidéo privée' : 'Private video')}
      className="w-full max-h-72 rounded-lg bg-black" />}
    <button className={bouton} disabled={occupe} onClick={pret?enregistrer:ouvrir}>
      {pret ? <Download size={15}/> : <Film size={15}/>}
      {occupe?'…':!pret?(titre || (fr?'Récupérer la vidéo':'Get video')):(fr?'Enregistrer la vidéo':'Save video')}</button>
    {sauve ? <>
      <p>{fr?'Vérifie le fichier avant de confirmer. La vidéo sera supprimée du tchat.':'Check your saved file first. The video will be removed from chat.'}</p>
      <button disabled={occupe} className="font-bold text-sky-200 py-2" onClick={confirmer}>
        {fr?'Vidéo enregistrée · Retirer du tchat':'Saved · Remove from chat'}</button>
    </> : <p>{fr?'Enregistre une copie avant le retrait définitif.':'Save a copy before removal.'}</p>}
    {pret && !occupe && <button onClick={()=>{void requete('annuler').catch(()=>{});charger(null);demander(false);dire('');}}>
      {fr?'Plus tard':'Later'}</button>}
    {erreur && <p role="alert">{erreur}</p>}
  </div>;
}
