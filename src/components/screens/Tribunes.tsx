import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ChevronRight, Check, Vote, Trophy } from 'lucide-react';
import type { Edition, Partant } from '@/game/championnats';
import type { FicheAthlete } from '@/game/fiches-champ';
import { SprinterApp } from '@/game/engine';
import { Drapeau, nomDuRang } from '@/components/Insignes';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';

type Fiche = FicheAthlete & { rang: number | null; record: number | null };
type Sondage = { ouverte: boolean; fin: number; votes: { name_key: string; voix: number }[] };
const api = 'https://sprinter-leaderboard.benbezi-sprinter.workers.dev/champ/tribunes?edition=';
const prefixe = 'sprinter.tribunes.';
const lire = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
function jeton(k: string) {
  const ancien = lire(k);
  if (ancien && /^[a-f0-9]{64}$/.test(ancien)) return ancien;
  const valeur = Array.from(crypto.getRandomValues(new Uint8Array(32)), x => x.toString(16).padStart(2, '0')).join('');
  localStorage.setItem(k, valeur);
  return valeur;
}

function Profil({ adresse }: { adresse: string }) {
  const [fiche, charger] = useState<Fiche | null>();
  const [essai, recommencer] = useState(0);
  const en = SprinterApp.N.getLang() === 'en';
  useEffect(() => {
    const controller = new AbortController();
    charger(undefined);
    fetch(adresse, { signal: controller.signal }).then(r => r.ok ? r.json() : null)
      .then(x => { if (!controller.signal.aborted) charger(x); })
      .catch(() => { if (!controller.signal.aborted) charger(null); });
    return () => controller.abort();
  }, [adresse, essai]);
  if (fiche === undefined) return <p role="status">{en ? 'Loading stats…' : 'Chargement des stats…'}</p>;
  if (!fiche) return <button onClick={() => recommencer(n => n + 1)}>{en ? 'Stats unavailable · Retry' : 'Stats indisponibles · Réessayer'}</button>;
  const { bilan, rang, record, niveau, palmares } = fiche;
  const couleurs = [1, 2, 3].map(p => palmares.filter(m => m.place === p).reduce((a, m) => a + m.n, 0));
  return <>
    <div className="grid grid-cols-2 gap-2 text-[11px] font-bold text-slate-300">
      <div className="bg-white/[0.065] p-3 rounded-xl">{en ? '60 m duel rank' : 'Rang en duels · 60 m'}
        <p className="text-xl font-black text-teal-300">{rang ? '#' + rang : en ? 'Unranked' : 'Non classé'}</p>
        {rang && niveau && <p className="text-[10px]">{nomDuRang(niveau.etage, niveau.division)} · {niveau.lp} LP</p>}
      </div>
      <div className="bg-white/[0.065] p-3 rounded-xl">{en ? 'Best 60 m' : 'Meilleur 60 m'}
        <p className="text-xl font-black text-white">{record ? (record / 1000).toFixed(3).replace('.', en ? '.' : ',') + ' s' : '—'}</p>
        <p className="text-[10px]">{record ? (en ? 'Leaderboard' : 'Classement chrono') : (en ? 'No time recorded' : 'Aucun chrono')}</p>
      </div>
    </div>
    <div>
      <h3 className="text-xs font-bold text-slate-300">{en ? '60 m duels' : 'Duels sur 60 m'}</h3>
      <div className="grid grid-cols-3 text-center mt-1 text-[11px]">
        {[bilan.v, bilan.n, bilan.d].map((n, i) => <div key={i}><b className="block text-xl">{n}</b>
          {(en ? ['Wins', 'Draws', 'Losses'] : ['Victoires', 'Nuls', 'Défaites'])[i]}</div>)}
      </div>
    </div>
    <div className="rounded-xl border border-white/10 p-3 text-xs">
      <p className="font-bold mb-1 text-slate-300">{en ? 'Championship medals' : 'Médailles en championnat'}</p>
      {palmares.length ? <div className="flex justify-around text-sm font-bold">{couleurs.map((n, i) =>
        <span key={i}>{['🥇','🥈','🥉'][i]} {n}</span>)}</div>
        : (en ? 'No medals yet' : 'Aucune médaille à ce jour')}
    </div>
  </>;
}

export function Tribunes({ e, maintenant, cible, choisir }: {
  e: Edition; maintenant: number; cible: string | null; choisir: (cle: string | null) => void;
}) {
  const en = SprinterApp.N.getLang() === 'en';
  const base = api + encodeURIComponent(e.id);
  const stockage = prefixe + e.id;
  const [choix, noter] = useState(() => lire(stockage + '.choix'));
  const [sondage, mettre] = useState<Sondage | null>();
  const [envoi, envoyer] = useState(false);
  const [erreur, signaler] = useState('');
  const version = useRef(0);
  const charger = async () => {
    const v = ++version.current;
    try {
      const r = await fetch(base, { cache: 'no-store' });
      if (!r.ok) throw Error();
      const d = await r.json();
      if (v === version.current) mettre(d);
    } catch { if (v === version.current) mettre(null); }
  };
  useEffect(() => {
    const relire = () => { if (!document.hidden && !envoi) void charger(); };
    relire();
    const id = setInterval(relire, 45000);
    const synchroniser = () => { noter(lire(stockage + '.choix')); relire(); };
    window.addEventListener('storage', synchroniser);
    document.addEventListener('visibilitychange', relire);
    return () => {
      version.current++;
      clearInterval(id);
      window.removeEventListener('storage', synchroniser);
      document.removeEventListener('visibilitychange', relire);
    };
  }, [base, envoi, e.etat]);
  useEffect(() => signaler(''), [cible]);
  const voix = new Map(sondage?.votes.map(v => [v.name_key, v.voix]));
  const total = [...voix.values()].reduce((a, n) => a + n, 0);
  const ath = e.partants.find(p => p.name_key === cible);
  const favori = e.partants.find(p => p.name_key === choix);
  const ouvert = sondage?.ouverte && maintenant < sondage.fin && e.etat === 'ouverte';
  const voter = async (p: Partant) => {
    if (envoi || !ouvert || p.sorti_en) return;
    envoyer(true); signaler('');
    try {
      const r = await fetch(base, { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ athlete: p.name_key, jeton: jeton(stockage) }) });
      if (!r.ok) {
        signaler(r.status === 409 ? (en ? 'Voting closed or athlete eliminated.' : 'Vote clos ou athlète éliminé.')
          : (en ? 'Please try again in a minute.' : 'Réessaie dans une minute.'));
        return;
      }
      mettre(await r.json());
      noter(p.name_key);
      localStorage.setItem(stockage + '.choix', p.name_key);
    } catch { signaler(en ? 'Check your connection and browser storage.' : 'Vérifie ta connexion et le stockage du navigateur.'); }
    finally { envoyer(false); }
  };
  const compteur = (p: Partant) => {
    const n = voix.get(p.name_key) || 0;
    return n + (n > 1 ? ' votes' : ' vote') + (total ? ' · ' + Math.round(100*n/total) + ' %' : '');
  };
  const titre = en ? 'Who takes gold?' : 'Qui va prendre l’or ?';
  const infos = !sondage ? (sondage === null ? (en ? 'Voting unavailable' : 'Vote indisponible') : '…')
    : ouvert ? (en ? 'One free vote per browser. Change it until the final.' : 'Un vote gratuit par navigateur, modifiable jusqu’au départ de la finale.')
      : (en ? 'Voting closed' : 'Votes clos');
  return <>
    <button onClick={() => choisir('')} className="text-left rounded-2xl bg-gradient-to-br from-teal-900 to-slate-950 border border-teal-300/40 p-4 text-white">
      <span className="flex gap-2 items-center text-[10px] uppercase font-black tracking-[0.18em] text-teal-200">
        <Vote size={16}/> {en ? 'Fan vote' : 'Vote du public'} {sondage && ' · ' + total + (total > 1 ? ' votes' : ' vote')}
      </span>
      <strong className="block text-xl my-1">{titre}</strong>
      <span className="text-xs block text-slate-200">{favori ? (en ? 'Your pick · ' : 'Ton choix · ') + favori.nom + (favori.sorti_en ? (en ? ' · Out' : ' · Éliminé') : '') : infos}</span>
      <span className="mt-3 flex items-center justify-between font-black text-teal-200 text-sm">
        {ouvert ? (en ? 'View stats & vote' : 'Voir les stats et voter') : (en ? 'View athletes' : 'Voir les athlètes')}<ChevronRight size={17}/>
      </span>
    </button>
    <Dialog open={cible !== null} onOpenChange={v => { if (!v && !envoi) choisir(null); }}>
      <DialogContent className="w-[92vw] max-w-sm rounded-3xl border-teal-300/30 bg-[#081327] p-5 text-white font-sans gap-3">
        {ath && <button className="flex gap-1 items-center text-teal-200 text-xs font-bold w-fit" disabled={envoi} onClick={() => choisir('')}>
          <ArrowLeft size={16}/>{en ? 'All athletes' : 'Tous les athlètes'}</button>}
        <DialogTitle className="font-black text-2xl break-words pr-6">{ath ? <><Drapeau pays={ath.pays}/> {ath.nom}</> : titre}</DialogTitle>
        <DialogDescription className="text-xs text-slate-300">{infos}</DialogDescription>
        {sondage === null && <button onClick={charger} className="text-teal-300">{en ? 'Retry' : 'Réessayer'}</button>}
        {ath ? <>
          <Profil key={ath.name_key} adresse={base+'&athlete='+encodeURIComponent(ath.name_key)}/>
          {sondage && <div className="flex items-center justify-between text-sm font-bold text-teal-200">
            <span>{en ? 'Fan vote' : 'Vote du public'}</span><span>{compteur(ath)}</span></div>}
          {ath.sorti_en && <p className="text-xs">{en ? 'Eliminated' : 'Éliminé de la compétition'}</p>}
          {ath === favori ? <p role="status" className="flex gap-2 items-center justify-center bg-teal-300/10 text-teal-200 rounded-xl p-3 font-bold">
            <Check size={18}/>{en ? 'Your pick' : 'Ton vote enregistré'}</p>
            : ouvert && !ath.sorti_en && <button onClick={() => voter(ath)} disabled={envoi}
              className="bg-teal-300 text-slate-950 font-black rounded-xl py-3 px-2 break-words disabled:opacity-70">
              {envoi ? '…' : (favori ? (en ? 'Switch to ' : 'Changer pour ') : (en ? 'Vote for ' : 'Voter pour ')) + ath.nom}
            </button>}
          {erreur && <p role="alert" className="text-red-300 text-sm">{erreur}</p>}
        </> : <div className="max-h-[50dvh] overflow-y-auto overscroll-contain divide-y divide-white/10">
          {[...e.partants].sort((a,b) => (voix.get(b.name_key) || 0) - (voix.get(a.name_key) || 0) || a.nom.localeCompare(b.nom)).map(p =>
            <button key={p.name_key} onClick={() => choisir(p.name_key)} className="flex gap-2 items-center w-full text-left text-sm py-3">
              {p === favori ? <Trophy size={16} className="text-yellow-300"/> : <Drapeau pays={p.pays}/>}
              <strong className="flex-1 break-words min-w-0">{p.nom}{p.sorti_en && <small className="block text-slate-400">{en ? 'Out' : 'Éliminé'}</small>}</strong>
              {sondage && <span className="text-teal-200 text-[11px]">{compteur(p)}</span>}<ChevronRight size={15}/>
            </button>)}
        </div>}
      </DialogContent>
    </Dialog>
  </>;
}
