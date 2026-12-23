import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Flame, Send, Flag, Loader2 } from 'lucide-react';
import { lireFeu, reserverPourLire, posterFeu, signalerFeu, ecouterFeu, phraseRefus, REACTIONS, type MessageFeu, type Salon, type OuvertureFeu } from '@/game/feu-de-camp';
import { clanDe } from '@/game/noel-clans';
import type { TableauEq, FilEq } from '@/game/noel-equipes';
import { getSavedName } from '@/game/leaderboard';

/* ---------------------------------------------------------------------------
   LE FEU DE CAMP — le tchat de la Treve (demande de l'auteur, 10/12/2026) :
   « des reactions a chaud apres des defaites ou des victoires, ou par rapport
   aux equipes, s'ils voient qu'ils sont en retard ».

   Deux salons : TOUS LES CLANS (chaque nom a la couleur de son clan, et les
   faits du fil s'y intercalent, pour qu'on reagisse a ce qui vient d'arriver)
   et MON CLAN (entre membres). Le salon commun est ouvert a tout joueur qui a
   un nom, membre d'un clan ou non (l'auteur, 10/12 : « les joueurs doivent
   pouvoir ecrire ce qu'ils souhaitent ») ; le filtre du jeu reste. Sous la boite, des reactions d'un appui, qui
   changent selon le salon et la place du clan. Le serveur : tchat-treve.js.
--------------------------------------------------------------------------- */

const RELIRE_MS = 4000;
const MAX = 280;              // worker/src/tchat-treve.js, FEU_MAX
const SANS_CLAN = '#e5e7eb';  // qui ecrit sans avoir rejoint de clan
const GARDER = 120;

type Ligne = { cle: string; quand: number; m?: MessageFeu; f?: FilEq };

export function FeuDeCamp({ t, fr, couleurs, phraseFil, ouverture }: {
  ouverture: OuvertureFeu | null;
  t: TableauEq; fr: boolean; couleurs: string[]; phraseFil: (f: FilEq) => string;
}) {
  const moi = t.moi;
  const [salon, setSalon] = useState<Salon>('tous');
  const [tous, setTous] = useState<MessageFeu[]>([]);
  const [clan, setClan] = useState<MessageFeu[]>([]);
  // Une notification du commun ne doit pas y transporter un brouillon prive.
  const [brouillons, setBrouillons] = useState({ tous: '', clan: '' });
  const texte = brouillons[salon];
  const setTexte = (s: string) => setBrouillons(b => ({ ...b, [salon]: s }));
  const [envoi, setEnvoi] = useState(false);
  const [refus, setRefus] = useState<string | null>(null);
  const [signales, setSignales] = useState<Set<number>>(() => new Set());
  const dernier = useRef(0);       // le dernier message recu du salon commun
  const dernierClan = useRef(0);   // ... et de celui du clan
  const equipeLue = useRef<number | null>(null);
  const boite = useRef<HTMLDivElement>(null);
  const section = useRef<HTMLElement>(null);
  const enBas = useRef(true);

  const ajouter = useCallback((r: { tous: MessageFeu[]; clan: MessageFeu[] }) => {
    const fondre = (a: MessageFeu[], b: MessageFeu[]) => {
      if (!b.length) return a;
      const vus = new Set(a.map(m => m.id));
      return [...a, ...b.filter(m => !vus.has(m.id))].sort((x, y) => x.id - y.id).slice(-GARDER);
    };
    setTous(a => fondre(a, r.tous));
    setClan(a => fondre(a, r.clan));
    for (const m of r.tous) dernier.current = Math.max(dernier.current, m.id);
    for (const m of r.clan) dernierClan.current = Math.max(dernierClan.current, m.id);
  }, []);

  const relire = useCallback(async () => {
    try {
      let r = await lireFeu(dernier.current, dernierClan.current);
      // membre du clan pour le tableau, mais le serveur ne le reconnait pas : le nom n'est pas encore reserve ici
      if (r.equipe == null && moi && await reserverPourLire()) r = await lireFeu(dernier.current, dernierClan.current);
      // le clan a change (serment, elimination) : son salon repart de zero
      if (r.equipe !== equipeLue.current) {
        equipeLue.current = r.equipe;
        setClan([]); dernierClan.current = 0;
        if (r.equipe != null) r = { ...r, clan: (await lireFeu(dernier.current, 0)).clan };
      }
      ajouter(r);
    } catch { /* on relira */ }
  }, [ajouter, moi?.equipe]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    relire();
    const id = setInterval(() => { if (document.visibilityState === 'visible') relire(); }, RELIRE_MS);
    const fin = ecouterFeu(relire);
    return () => { clearInterval(id); fin(); };
  }, [relire]);

  useEffect(() => { if (!moi && salon === 'clan') setSalon('tous'); }, [moi, salon]);

  useEffect(() => {
    if (!ouverture) return;
    enBas.current = true;
    setSalon(ouverture.salon);
    setRefus(null);
    const id = requestAnimationFrame(() => {
      section.current?.scrollIntoView({ block: 'center' });
      if (boite.current) boite.current.scrollTop = boite.current.scrollHeight;
    });
    return () => cancelAnimationFrame(id);
  }, [ouverture]);

  const lignes: Ligne[] = useMemo(() => {
    if (salon === 'clan') return clan.map(m => ({ cle: `m${m.id}`, quand: m.quand, m }));
    const debut = tous.length ? tous[0].quand : 0;
    const faits = t.fil.filter(f => f.quand >= debut).map((f, i) => ({ cle: `f${f.quand}-${i}`, quand: f.quand, f }));
    return [...tous.map(m => ({ cle: `m${m.id}`, quand: m.quand, m })), ...faits].sort((a, b) => a.quand - b.quand);
  }, [salon, tous, clan, t.fil]);

  // On reste colle au bas tant qu'on n'est pas remonte lire. Sur les lignes, pas sur leur nombre : trente annonces
  // remplacees par trente messages, ou un fil plein qui perd son plus vieux message, n'en changent pas le compte.
  useEffect(() => {
    const b = boite.current;
    if (b && enBas.current) b.scrollTop = b.scrollHeight;
  }, [lignes]);

  const envoyer = async (phrase: string) => {
    const s = phrase.trim();
    if (!s || envoi) return;
    setEnvoi(true); setRefus(null);
    const r = await posterFeu(salon, s);
    setEnvoi(false);
    if (r.ok) { if (phrase === texte) setTexte(''); enBas.current = true; ajouter(salon === 'tous' ? { tous: [r.message], clan: [] } : { tous: [], clan: [r.message] }); }
    else setRefus(phraseRefus(r.refus, fr));
  };

  const signaler = async (m: MessageFeu) => {
    if (!window.confirm(fr ? `Signaler ce message de ${m.name} ?` : `Report this message from ${m.name}?`)) return;
    if (await signalerFeu(m.id)) setSignales(s => new Set(s).add(m.id));
  };

  // Les reactions proposees : en clan, selon la place du clan ; sinon, pour tout le monde.
  const reactions = useMemo(() => {
    const l = fr ? 'fr' : 'en';
    if (salon === 'tous' || !moi || t.phase !== 'manche') return REACTIONS.tous[l];
    const actives = t.equipes.filter(e => e.eliminee == null);
    const meilleur = Math.max(...actives.map(e => e.score));
    const mien = t.equipes.find(e => e.n === moi.equipe);
    return mien && mien.score >= meilleur ? REACTIONS.devant[l] : REACTIONS.retard[l];
  }, [salon, moi, t, fr]);

  const heure = (q: number) => new Date(q).toLocaleTimeString(fr ? 'fr-FR' : 'en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' });
  const maCouleur = moi ? couleurs[moi.equipe] : '#ffd426';
  const couleur = (n: number) => couleurs[n] ?? SANS_CLAN;
  const aUnNom = !!(getSavedName() || '').trim() && (getSavedName() || '').trim().toLowerCase() !== 'anonyme';
  const peutEcrire = salon === 'clan' ? !!moi : aUnNom;
  const nomClan = moi ? (fr ? clanDe(moi.equipe).nom[0] : clanDe(moi.equipe).nom[1]) : '';

  return (
    <section ref={section} className="w-full rounded-2xl border px-3 py-3 flex flex-col gap-2" data-feu-de-camp
      style={{ borderColor: maCouleur + '66', background: 'rgba(0,0,0,0.35)' }}>
      <div className="flex items-center gap-2">
        <Flame className="w-4 h-4" style={{ color: '#ff9a3c' }} aria-hidden />
        <h3 className="text-[11px] font-black tracking-[0.2em] uppercase text-white/90 flex-1">{fr ? 'Le feu de camp' : 'The campfire'}</h3>
      </div>
      <div className="grid grid-cols-2 gap-1" role="tablist">
        {(['tous', 'clan'] as Salon[]).map(s => {
          const actif = s === salon;
          const ferme = s === 'clan' && !moi;
          return (
            <button key={s} role="tab" aria-selected={actif} disabled={ferme} onClick={() => { enBas.current = true; setSalon(s); setRefus(null); }}
              className="rounded-lg py-1.5 text-[11px] font-black border disabled:opacity-35"
              style={actif ? { background: maCouleur, color: 'black', borderColor: maCouleur } : { borderColor: 'rgba(255,255,255,0.15)' }}>
              {s === 'tous' ? (fr ? 'Tous les clans' : 'All clans') : (moi ? nomClan : (fr ? 'Mon clan' : 'My clan'))}
            </button>
          );
        })}
      </div>

      <div ref={boite} onScroll={e => { const b = e.currentTarget; enBas.current = b.scrollHeight - b.scrollTop - b.clientHeight < 24; }}
        className="h-64 overflow-y-auto overscroll-contain flex flex-col gap-1.5 pr-1" aria-live="polite">
        {lignes.length === 0 && (
          <p className="m-auto text-xs text-muted-foreground text-center px-4">
            {salon === 'clan'
              ? (fr ? 'Personne n’a encore parlé dans ton clan. Lance le premier mot !' : 'Nobody has spoken in your clan yet. Say the first word!')
              : (fr ? 'Le feu vient d’être allumé. Réagis à la dernière course !' : 'The fire has just been lit. React to the last race!')}
          </p>
        )}
        {lignes.map(l => l.f ? (
          <div key={l.cle} className="text-[11px] italic text-center px-2 py-0.5 rounded" style={{ color: (couleurs[l.f.equipe] || '#fff') + 'cc', background: 'rgba(255,255,255,0.04)' }}>
            {heure(l.quand)} · {phraseFil(l.f)}
          </div>
        ) : l.m && (
          <div key={l.cle} className={`group flex gap-2 items-start ${l.m.a_moi ? 'flex-row-reverse' : ''}`}>
            <div className={`max-w-[85%] rounded-xl px-2.5 py-1.5 ${l.m.a_moi ? 'rounded-tr-sm' : 'rounded-tl-sm'}`}
              style={{ background: l.m.a_moi ? maCouleur + '26' : 'rgba(255,255,255,0.07)', borderLeft: l.m.a_moi ? undefined : `3px solid ${couleur(l.m.equipe)}` }}>
              <div className="text-[10px] font-black flex items-center gap-1.5" style={{ color: couleur(l.m.equipe) }}>
                <span className="truncate">{l.m.a_moi ? (fr ? 'Toi' : 'You') : l.m.name}</span>
                <span className="text-muted-foreground font-normal tabular-nums">{heure(l.m.quand)}</span>
              </div>
              <div className="text-sm text-white break-words">{signales.has(l.m.id) ? <span className="italic text-muted-foreground">{fr ? 'Message signalé' : 'Message reported'}</span> : l.m.texte}</div>
            </div>
            {!l.m.a_moi && !signales.has(l.m.id) && (
              <button onClick={() => signaler(l.m!)} aria-label={fr ? 'Signaler' : 'Report'} className="p-1 mt-1 text-white/25 hover:text-white/70">
                <Flag className="w-3 h-3" aria-hidden />
              </button>
            )}
          </div>
        ))}
      </div>

      {peutEcrire ? (
        <>
          <div className="flex gap-1.5 overflow-x-auto pb-0.5 -mx-1 px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {reactions.map(r => (
              <button key={r} onClick={() => envoyer(r)} disabled={envoi}
                className="shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-bold whitespace-nowrap disabled:opacity-50"
                style={{ borderColor: maCouleur + '88', color: maCouleur }}>
                {r}
              </button>
            ))}
          </div>
          <form className="flex gap-1.5" onSubmit={e => { e.preventDefault(); envoyer(texte); }}>
            <input value={texte} onChange={e => setTexte(e.target.value.slice(0, MAX))} maxLength={MAX} enterKeyHint="send"
              placeholder={salon === 'clan' ? (fr ? `Parle à ${nomClan}…` : `Talk to ${nomClan}…`) : (fr ? 'Réagis à chaud…' : 'React live…')}
              className="flex-1 min-w-0 rounded-xl bg-white/10 border border-white/15 px-3 py-2 text-sm text-white placeholder:text-white/40 outline-none focus:border-white/40" />
            <button type="submit" disabled={envoi || !texte.trim()} aria-label={fr ? 'Envoyer' : 'Send'}
              className="rounded-xl px-3 font-black text-black disabled:opacity-40" style={{ background: maCouleur }}>
              {envoi ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden /> : <Send className="w-4 h-4" aria-hidden />}
            </button>
          </form>
          {refus && <p className="text-[11px] text-center" style={{ color: '#ff8a8a' }}>{refus}</p>}
        </>
      ) : (
        <p className="text-[11px] text-center text-muted-foreground">{fr ? 'Choisis ton nom pour parler au feu de camp.' : 'Pick your name to speak at the campfire.'}</p>
      )}
    </section>
  );
}
