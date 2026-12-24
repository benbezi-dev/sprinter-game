import { Voisinage } from './Voisinage';
import type { VoisinId } from '@/game/athlete/quartier';
import { Portefeuille } from './RythmeCarriere';
import { balade } from '@/game/athlete/balades';
import { groupeLieu } from '@/game/athlete/sorties';
import { jourAuProgramme } from '@/game/athlete/carriere';
import React, { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'motion/react';
import {
  MessageCircle, CalendarDays, Trophy, ListOrdered, Wallet, Users, Map as Carte, ChevronLeft,
  Footprints, Bike, Bus, Wifi, BatteryFull, Phone, Newspaper, Check,
} from 'lucide-react';
import {
  type Athlete, type Epreuve, COMPETITIONS, EPREUVES, MONDE, JEUX, SELECTION_JEUX, exigePourMonter,
  moyenneDes, niveauMaxDe, ageQuiOuvre, plafondEffectif, HEURES_SOMMET, finDeuxCycles, libelleEpreuve, etape, categorie, jourDe, heureDe,
} from '@/game/athlete/regles';
import { type Personne, GENS, PERSONNES, ouEst, lienDe, etiquette, interagir, roleDe } from '@/game/athlete/gens';
import { type Mode, type Auteur, type Echelle, ECHELLES, toutLire, nonLus, classement, nomDeLEchelle, trajet, agenda } from '@/game/athlete/telephone';
import { mot, dans } from '@/game/athlete/mots';
import { aVenir, filDActus, troisChoses, type Actu } from '@/game/athlete/actus';
import { chargerJoueurs, joueursEnCache } from '@/game/athlete/joueurs';
import { nomDuClub } from '@/game/athlete/partenaires';
import { type VueVille, type Lieu, type Donnees, LIEUX, chargerVille } from '@/game/athlete/ville';

/* ---------------------------------------------------------------------------
   LE TELEPHONE — le centre de commande de la carriere, comme dans Lagos Life
   (docs/carriere-athlete.md). Huit applis : Messages, Actus, Agenda, Carriere,
   Classement, Banque, Contacts, Carte (avec les trajets a pied, a velo, en
   bus). La logique est dans game/athlete/telephone.ts ; ici, l'ecran.
--------------------------------------------------------------------------- */

export type App = 'accueil' | 'messages' | 'actus' | 'agenda' | 'carriere' | 'classement' | 'banque' | 'contacts' | 'carte';

const VERT = '#3DDC84';
const JOURS: [string, string][] = [['Lundi', 'Monday'], ['Mardi', 'Tuesday'], ['Mercredi', 'Wednesday'], ['Jeudi', 'Thursday'], ['Vendredi', 'Friday'], ['Samedi', 'Saturday'], ['Dimanche', 'Sunday']];
const hm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(Math.floor(m % 60)).padStart(2, '0')}`;

const APPS: { id: Exclude<App, 'accueil'>; nom: [string, string]; icone: typeof Phone; fond: string }[] = [
  { id: 'messages', nom: ['Messages', 'Messages'], icone: MessageCircle, fond: 'linear-gradient(160deg,#4ADE80,#16A34A)' },
  { id: 'actus', nom: ['Actus', 'News'], icone: Newspaper, fond: 'linear-gradient(160deg,#F9A8D4,#BE185D)' },
  { id: 'agenda', nom: ['Agenda', 'Calendar'], icone: CalendarDays, fond: 'linear-gradient(160deg,#FB7185,#E11D48)' },
  { id: 'carriere', nom: ['Carrière', 'Career'], icone: Trophy, fond: 'linear-gradient(160deg,#FCD34D,#D97706)' },
  { id: 'classement', nom: ['Classement', 'Rankings'], icone: ListOrdered, fond: 'linear-gradient(160deg,#60A5FA,#2563EB)' },
  { id: 'banque', nom: ['Banque', 'Bank'], icone: Wallet, fond: 'linear-gradient(160deg,#2DD4BF,#0F766E)' },
  { id: 'contacts', nom: ['Contacts', 'Contacts'], icone: Users, fond: 'linear-gradient(160deg,#FDBA74,#EA580C)' },
  { id: 'carte', nom: ['Carte', 'Map'], icone: Carte, fond: 'linear-gradient(160deg,#C4B5FD,#7C3AED)' },
];

type Props = {
  a: Athlete;
  ville: VueVille | null;
  depart?: App;
  attente?: string;
  ouvrirVoisin: (id: VoisinId) => void;
  /** Le lieu a montrer en ouvrant la carte. */
  vise?: Lieu | null;
  nom: (l: Lieu) => string;
  changer: (f: () => void) => void;
  onFermer: () => void;
  /** Partir vers un lieu : a pied (on marche), a velo ou en bus (on y est). */
  aller: (l: Lieu, mode: Mode) => void;
};

export function Telephone(p: Props) {
  const [app, setApp] = useState<App>(p.depart || 'accueil');
  const [vise, setVise] = useState<Lieu | null>(p.vise || null);
  const ouvrir = (x: App, l?: Lieu) => { if (l) setVise(l); setApp(x); };
  const titre = APPS.find(x => x.id === app);

  return createPortal(
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/60 backdrop-blur-sm select-none" onClick={p.onFermer}>
      <motion.div initial={{ y: 60, opacity: 0, scale: 0.96 }} animate={{ y: 0, opacity: 1, scale: 1 }} transition={{ type: 'spring', damping: 24, stiffness: 260 }}
                  onClick={e => e.stopPropagation()}
                  className="relative w-[min(92vw,390px)] h-[min(88vh,780px)] rounded-[2.6rem] border-[7px] border-[#0b0b0d] bg-[#0b0b0d] shadow-[0_30px_80px_rgba(0,0,0,.6)] overflow-hidden flex flex-col">
        {/* la barre d'etat : l'heure du jeu, le reseau, la batterie */}
        <div className="relative z-10 flex items-center justify-between px-6 pt-2.5 pb-1 text-[12px] font-bold text-white">
          <span className="tabular-nums">{hm(heureDe(p.a))}</span>
          <span className="absolute left-1/2 -translate-x-1/2 top-1.5 w-24 h-6 rounded-full bg-black" />
          <span className="flex items-center gap-1.5"><Wifi size={13} /><BatteryFull size={16} /></span>
        </div>
        <div className="relative flex-1 min-h-0 flex flex-col" style={{ background: app === 'accueil' ? 'radial-gradient(120% 80% at 20% 0%,#1F6F4A 0%,#0E2A1E 55%,#071510 100%)' : '#0F1412' }}>
          {p.attente && <button className="shrink-0 flex justify-between bg-emerald-300 px-4 py-2 text-xs font-bold text-[#092d20]" onClick={p.onFermer}>
            <span className="tabular-nums">{p.attente}</span><span>{dans(['Retour', 'Back'])} ›</span>
          </button>}
          {app === 'accueil' ? <Accueil a={p.a} ouvrir={ouvrir} /> : (
            <>
              <div className="flex items-center gap-1 px-2 py-2 border-b border-white/10">
                <button onClick={() => setApp('accueil')} className="p-1.5 text-white/80" aria-label={dans(['Retour', 'Back'])}><ChevronLeft size={20} /></button>
                <span className="font-black text-lg text-white">{titre && dans(titre.nom)}</span>
              </div>
              <div className="flex-1 min-h-0 overflow-y-auto">
                {app === 'messages' && <Messages a={p.a} />}
                {app === 'actus' && <ActusApp a={p.a} montrer={l => ouvrir('carte', l)} />}
                {app === 'agenda' && <AgendaApp a={p.a} nom={p.nom} montrer={l => ouvrir('carte', l)} />}
                {app === 'carriere' && <CarriereApp a={p.a} />}
                {app === 'classement' && <ClassementApp a={p.a} />}
                {app === 'banque' && <Banque a={p.a} changer={p.changer} />}
                {app === 'contacts' && <><Voisinage a={p.a} ouvrir={p.ouvrirVoisin}/><Contacts a={p.a} nom={p.nom} changer={p.changer} /></>}
                {app === 'carte' && <CarteApp a={p.a} ville={p.ville} nom={p.nom} vise={vise} setVise={setVise} aller={p.aller} />}
              </div>
            </>
          )}
          {/* la barre du bas : revenir a l'accueil, ou ranger le telephone */}
          <button onClick={() => (app === 'accueil' ? p.onFermer() : setApp('accueil'))} aria-label={dans(['Accueil', 'Home'])}
                  className="shrink-0 h-6 flex items-center justify-center">
            <span className="w-32 h-1.5 rounded-full bg-white/70" />
          </button>
        </div>
      </motion.div>
    </div>,
    document.body,
  );
}

/* ------------------------------------------------------------------ l'accueil */

function Accueil({ a, ouvrir }: { a: Athlete; ouvrir: (x: App) => void }) {
  const n = nonLus(a);
  return (
    <div className="flex-1 min-h-0 overflow-y-auto flex flex-col px-5 py-5">
      <div className="text-center text-white">
        <div className="text-[13px] font-semibold opacity-80">{dans(JOURS[jourDe(a)])} · {mot('semaine', { n: a.semaine })}</div>
        <div className="font-black text-6xl tabular-nums tracking-tight">{hm(heureDe(a))}</div>
      </div>
      <div className="grid grid-cols-4 gap-x-3 gap-y-5 mt-8">
        {APPS.filter(x => !a.activite || x.id !== 'contacts').map(x => {
          const I = x.icone;
          return (
            <button key={x.id} onClick={() => ouvrir(x.id)} className="flex flex-col items-center gap-1.5 active:scale-95 transition-transform">
              <span className="relative w-14 h-14 rounded-[1.1rem] flex items-center justify-center shadow-lg" style={{ background: x.fond }}>
                <I size={26} color="#fff" strokeWidth={2.2} />
                {x.id === 'messages' && n > 0 && <span className="absolute -top-1.5 -right-1.5 min-w-5 h-5 px-1 rounded-full bg-red-500 text-white text-[11px] font-black flex items-center justify-center">{n}</span>}
              </span>
              <span className="text-[11px] font-semibold text-white/90">{dans(x.nom)}</span>
            </button>
          );
        })}
      </div>
      {/* POUR COMMENCER (actus.ts, troisChoses) : trois choses, cochees a mesure, puis l'aide disparait */}
      {troisChoses(a) && (
        <div className="mt-6 rounded-2xl bg-white/15 backdrop-blur p-3 text-white flex flex-col gap-1.5">
          <span className="text-[11px] font-bold text-white/60">{dans(['POUR COMMENCER · 3 CHOSES', 'TO START · 3 THINGS'])}</span>
          {troisChoses(a)!.map((x, i) => (
            <span key={i} className={`flex items-start gap-2 text-[12px] leading-snug ${x.fait ? 'text-white/45 line-through' : ''}`}>
              <span className="w-4 h-4 mt-0.5 shrink-0 rounded-full flex items-center justify-center text-[10px] font-black" style={{ background: x.fait ? VERT : 'rgba(255,255,255,.2)', color: x.fait ? '#000' : '#fff' }}>{x.fait ? <Check size={10} /> : i + 1}</span>
              {dans(x.texte)}
            </span>
          ))}
        </div>
      )}
      {n > 0 && (
        <button onClick={() => ouvrir('messages')} className="mt-auto mb-4 rounded-2xl bg-white/15 backdrop-blur p-3 text-left">
          <span className="text-[11px] font-bold text-white/60">{dans(['MESSAGES', 'MESSAGES'])}</span>
          <span className="block text-sm text-white truncate">{dans([a.messages![0].fr, a.messages![0].en])}</span>
        </button>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ les applis */

const nomAuteur = (a: Athlete, de: string): string =>
  de === 'banque' ? dans(['Ta banque', 'Your bank']) : de === 'club' ? dans(['Le club', 'The club']) : dans(GENS[de as Personne].nom(a));

function Messages({ a }: { a: Athlete }) {
  // on garde ce qui etait nouveau a l'ouverture, puis tout est lu
  const nouveaux = useMemo(() => new Set((a.messages || []).map((m, i) => (!m.lu ? i : -1))), []);
  useEffect(() => { toutLire(a); }, []);
  const l = a.messages || [];
  if (!l.length) return <Vide t={['Pas encore de messages.', 'No messages yet.']} />;
  return (
    <div className="flex flex-col">
      {l.map((m, i) => (
        <div key={i} className="flex gap-3 px-4 py-3 border-b border-white/5">
          <span className="w-10 h-10 shrink-0 rounded-full flex items-center justify-center font-black text-white" style={{ background: couleurAuteur(m.de as Auteur) }}>
            {nomAuteur(a, m.de).replace(/^(Ta |Ton |M\. |Mme |Coach |Le |Your |Mr |Ms )/, '').charAt(0).toUpperCase()}
          </span>
          <span className="flex-1 min-w-0">
            <span className="flex justify-between gap-2">
              <span className={`text-sm truncate ${nouveaux.has(i) ? 'font-black text-white' : 'font-semibold text-white/85'}`}>{nomAuteur(a, m.de)}</span>
              <span className="text-[10px] text-white/45 shrink-0">{dans(JOURS[m.j]).slice(0, 3)}. {hm(m.h)}</span>
            </span>
            <span className={`block text-[13px] leading-snug ${nouveaux.has(i) ? 'text-white' : 'text-white/65'}`}>{dans([m.fr, m.en])}</span>
          </span>
          {nouveaux.has(i) && <span className="w-2 h-2 rounded-full bg-[#3DDC84] self-center" />}
        </div>
      ))}
    </div>
  );
}
const couleurAuteur = (d: Auteur) => ({ maman: '#E879F9', papa: '#60A5FA', prof: '#94A3B8', coach: '#F59E0B', amie: '#F472B6', rival: '#EF4444', partenaire: '#2DD4BF', club: '#22C55E', banque: '#0EA5E9' } as Record<string, string>)[d] || '#64748B';

const PUCE_ACTU: Record<Actu['genre'], [string, [string, string]]> = {
  resultat: ['#60A5FA', ['RÉSULTAT', 'RESULT']], record: ['#3DDC84', ['RECORD', 'PB']], rang: ['#FCD34D', ['CLASSEMENT', 'RANKING']],
  rumeur: ['#F472B6', ['RUMEUR', 'RUMOUR']], rival: ['#94A3B8', ['LE DÉPARTEMENT', 'COUNTY']],
};

/** LES ACTUS (actus.ts) : ce qui vient, puis ce qui s'est passe. Une appli, pas cinquante. */
function ActusApp({ a, montrer }: { a: Athlete; montrer: (l: Lieu) => void }) {
  const fil = filDActus(a);
  return (
    <div className="flex flex-col gap-3 p-3 text-white">
      <Bloc t={['À VENIR', 'COMING UP']}>
        {aVenir(a).map((r, i) => (
          <button key={i} onClick={() => montrer(r.ou)} className="flex items-start gap-2 py-1 text-left">
            <span className="w-20 shrink-0 text-[11px] font-black" style={{ color: r.dans === 0 ? VERT : undefined }}>
              {r.debut ? new Date(r.debut).toLocaleString(dans(['fr-FR','en-GB']), {day:'numeric', month:'short',hour:'2-digit',minute:'2-digit'}) : r.dans === 0 ? dans(['CETTE SEMAINE', 'THIS WEEK']) : dans([`DANS ${r.dans} SEM.`, `IN ${r.dans} WK`])}</span>
            <span className="flex-1 min-w-0">
              <span className="block text-[13px] font-black">{dans(r.quoi)}</span>
              <span className="block text-[11px] text-white/55 leading-snug">{dans(r.detail)}</span>
            </span>
            <span className="text-[11px] font-bold shrink-0" style={{ color: VERT }}>›</span>
          </button>
        ))}
      </Bloc>
      <Bloc t={['LE FIL', 'THE FEED']}>
        {!fil.length && <span className="text-[12px] text-white/45">{dans(['Rien encore : cours une compétition.', 'Nothing yet: race a meet.'])}</span>}
        {fil.map((x, i) => (
          <div key={i} className="flex flex-col gap-0.5 py-1.5 border-b border-white/5 last:border-0">
            <span className="flex items-center gap-2 text-[9px] font-black tracking-widest">
              <span style={{ color: PUCE_ACTU[x.genre][0] }}>{dans(PUCE_ACTU[x.genre][1])}</span>
              <span className="text-white/35">S{x.s}</span>
            </span>
            <span className="text-[13px] leading-snug">{dans(x.texte)}</span>
          </div>
        ))}
      </Bloc>
    </div>
  );
}

function AgendaApp({ a, nom, montrer }: { a: Athlete; nom: (l: Lieu) => string; montrer: (l: Lieu) => void }) {
  const jours = agenda(a, jourAuProgramme(a)), auj = jourDe(a);
  return (
    <div className="flex flex-col gap-2 p-3">
      {jours.map((l, j) => (
        <div key={j} className={`rounded-2xl p-3 ${j === auj ? 'bg-[#3DDC84]/15 border border-[#3DDC84]/50' : 'bg-white/5'}`}>
          <div className="flex justify-between text-xs font-black text-white mb-1">
            <span>{dans(JOURS[j])}</span>{j === auj && <span style={{ color: VERT }}>{dans(['AUJOURD’HUI', 'TODAY'])}</span>}
          </div>
          {!l.length && <span className="text-[12px] text-white/40">{dans(['Repos', 'Rest'])}</span>}
          {l.map((r, i) => (
            <button key={i} onClick={() => montrer(r.ou as Lieu)} className="w-full flex items-center gap-2 py-1 text-left">
              <span className="text-[11px] tabular-nums text-white/55 w-20 shrink-0">{r.seance ? dans(['Libre','Open']) : hm(r.quand[0])+'–'+hm(r.quand[1])}</span>
              <span className="flex-1 text-[13px] text-white truncate">{dans(r.quoi)}</span>
              <span className="text-[11px] font-bold shrink-0" style={{ color: VERT }}>{nom(r.ou as Lieu)} ›</span>
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}

function CarriereApp({ a }: { a: Athlete }) {
  const cat = categorie(a.age ?? 14), e = etape(a);
  const moyenne = moyenneDes(a);
  const seuil = a.niveau === MONDE ? SELECTION_JEUX : exigePourMonter(a.niveau);
  const age = a.niveau >= niveauMaxDe(a.age ?? 14) ? ageQuiOuvre(a.niveau) : null;
  const jours = Math.max(0,Math.ceil((finDeuxCycles(a.nee ?? Date.now()) - Date.now()) / 86400000));
  const vie: [string, string] = e === 'college' ? ['Collégien', 'Secondary school'] : e === 'lycee' ? ['Lycéen', 'High school'] : ['Vie active', 'Working life'];
  return (
    <div className="flex flex-col gap-3 p-4 text-white">
      <div>
        <div className="font-black text-2xl" style={{ color: VERT }}>{a.nom}</div>
        <div className="text-[12px] text-white/70">{a.age ?? 14} {dans(['ans', 'yrs'])} · {dans(cat)} · {dans(vie)}{a.club ? ` · ${nomDuClub(a.club, mot(a.club))}` : ''}</div>
      </div>
      <Bloc t={['NIVEAU', 'LEVEL']}>
        <div className="text-sm font-black">{mot(COMPETITIONS[a.niveau].cle)}</div>
        {a.niveau < JEUX ? <>
          <div className="text-xs text-white/70">{dans(['Prochaine étape', 'Next level'])} · {mot(COMPETITIONS[a.niveau+1].cle)}</div>
          <div className="flex items-center justify-between mt-2 text-xs">
            <strong>{dans(['Moyenne', 'Average'])}</strong><b className="tabular-nums text-emerald-200">{moyenne.toFixed(1)} / {seuil}</b>
          </div>
          <progress className="w-full h-1.5 accent-emerald-400" value={Math.min(moyenne,seuil)} max={seuil} aria-label={dans(['Moyenne', 'Average'])}/>
          <p className="text-xs text-white/80">{a.niveau === MONDE
            ? dans([`Podium aux Mondes de la saison des Jeux et ${seuil} de moyenne.`,`Worlds podium in a Games season and a ${seuil} average.`])
            : dans([`Vise le podium et ${seuil} de moyenne.`, `Aim for a podium and a ${seuil} average.`])}
            {age && dans([` Dès ${age} ans.`,` From age ${age}.`])}</p>
        </> : <p className="text-xs text-emerald-200">{dans(['Objectif or aux Jeux', 'Go for gold at the Games'])}</p>}
      </Bloc>
      <Bloc t={['PROGRESSION','PROGRESS']}>
        <div className="flex justify-between text-sm font-bold"><span>{dans(['Plafond actuel','Current cap'])}</span><span className="text-emerald-200">{plafondEffectif(a)} / 100</span></div>
        <p className="text-xs text-white/75">{((a.secondesActives ?? 0)/3600).toFixed(1)} / {HEURES_SOMMET} h {dans(['actives','active'])} · {jours} {dans(['jours restants sur les deux cycles', 'days left across both cycles'])}</p>
      </Bloc>
      <Bloc t={['RECORDS PERSONNELS', 'PERSONAL BESTS']}>
        <div className="grid grid-cols-3 gap-2">
          {EPREUVES.map(ep => (
            <div key={ep} className="rounded-xl bg-white/5 p-2 text-center">
              <div className="text-[10px] font-black text-white/50">{ep} M</div>
              <div className="font-black tabular-nums text-lg">{a.records?.[ep] ? a.records[ep]!.toFixed(2) : '—'}</div>
            </div>
          ))}
        </div>
      </Bloc>
      {a.palmares.length > 0 && (
        <Bloc t={['PALMARÈS', 'RESULTS']}>
          {a.palmares.slice(0, 6).map((r, i) => (
            <div key={i} className="flex justify-between text-[12px] py-0.5">
              <span className="truncate text-white/80">S{r.s} · {r.meeting ?? mot(COMPETITIONS[r.niveau].cle)} · {libelleEpreuve(r.epreuve)}</span>
              <span className="tabular-nums font-bold shrink-0">{r.chrono === null ? mot('faux') : `${r.place}${r.place === 1 ? 'er' : 'e'} · ${r.chrono.toFixed(2)}`}</span>
            </div>
          ))}
        </Bloc>
      )}
      <Bloc t={['NOTORIÉTÉ', 'PROFILE']}>
        <div className="flex gap-4 text-sm"><span>★ {a.reputation}</span><span>{dans(['Abonnés', 'Followers'])} {a.abonnes.toLocaleString()}</span>{a.sponsors.length > 0 && <span>{dans(['Sponsors', 'Sponsors'])} {a.sponsors.length}</span>}</div>
      </Bloc>
    </div>
  );
}

function ClassementApp({ a }: { a: Athlete }) {
  const [ep, setEp] = useState<Epreuve>(a.specialite || '100');
  const [z, setZ] = useState<Echelle>('dep');
  // les vrais joueurs de la carriere (joueurs.ts) : lus aux trois echelles, meles aux inventes des leur arrivee
  const [, relu] = useReducer((n: number) => n + 1, 0);
  useEffect(() => { let vivant = true; for (const x of ECHELLES) chargerJoueurs(a, ep, x).then(() => { if (vivant) relu(); }); return () => { vivant = false; }; }, [a, ep]);
  const reels = (x: Echelle) => joueursEnCache(a, ep, x) || [];
  const c = classement(a, ep, z, reels(z));
  const joueurs = c.lignes.filter(l => l.joueur);
  const rangJoueur = c.moi.temps === null ? null : joueurs.filter(l => (l.temps ?? 999) < c.moi.temps!).length + 1;
  const top = c.lignes.slice(3, 10);
  const MEDAILLES = ['#F5C542', '#C9D1D9', '#D08A4E'];
  return (
    <div className="flex flex-col gap-3 p-3 text-white">
      <div className="flex gap-2">
        {EPREUVES.map(e => (
          <button key={e} onClick={() => setEp(e)} className={`flex-1 rounded-xl py-2 text-sm font-black ${ep === e ? 'text-black' : 'bg-white/10 text-white'}`} style={ep === e ? { background: VERT } : undefined}>{e} m</button>
        ))}
      </div>
      <div className="flex gap-1.5">
        {ECHELLES.map(x => (
          <button key={x} onClick={() => setZ(x)} className={`flex-1 truncate rounded-lg px-1 py-1.5 text-[11px] font-black ${z === x ? 'bg-white text-black' : 'bg-white/10 text-white/80'}`}>{dans(nomDeLEchelle(a, x))}</button>
        ))}
      </div>
      <div className="text-[12px] text-white/60">{dans(['Bilan de la saison', 'Season list'])} · {dans(c.categorie)} · {dans(nomDeLEchelle(a, z))}</div>
      {c.moi.temps === null
        ? <div className="rounded-xl bg-white/5 p-3 text-[13px] text-white/70">{dans(['Cours une compétition sur cette épreuve pour entrer au classement.', 'Race this event in a meet to get on the list.'])}</div>
        : <div className="rounded-xl p-3 flex flex-col gap-0.5" style={{ background: `${VERT}22`, color: VERT }}>
            <span className="font-black text-lg">{dans(['Ton rang', 'Your rank'])} : #{c.moi.rang} / {c.total} · {c.moi.temps!.toFixed(2)}</span>
            <span className="text-[11px] font-bold text-white/60">{ECHELLES.map(x => `${dans(nomDeLEchelle(a, x))} #${classement(a, ep, x, reels(x)).moi.rang}`).join(' · ')}</span>
            {rangJoueur !== null && <span className="text-[11px] font-bold text-sky-300">{dans([`Parmi les vrais joueurs : ${rangJoueur}${rangJoueur === 1 ? 'er' : 'e'} sur ${joueurs.length + 1}`, `Among real players: #${rangJoueur} of ${joueurs.length + 1}`])}</span>}
          </div>}
      <div className="text-[10px] text-white/45">{joueursEnCache(a, ep, z) === null
        ? dans(['Les vrais joueurs n’ont pas pu être lus : classement des athlètes du jeu seulement.', 'Real players couldn’t be loaded: game athletes only.'])
        : dans([`${joueurs.length} vrai${joueurs.length > 1 ? 's' : ''} joueur${joueurs.length > 1 ? 's' : ''} ici, complété${joueurs.length > 1 ? 's' : ''} par des athlètes du jeu. Ton record y entre avec un pseudo réservé.`, `${joueurs.length} real player${joueurs.length > 1 ? 's' : ''} here, filled in with game athletes. Your record counts with a reserved name.`])}</div>
      {/* le podium de l'epreuve, a cette echelle */}
      <div className="grid grid-cols-3 items-end gap-1.5">
        {[1, 0, 2].map(i => { const l = c.lignes[i]; return (
          <div key={i} className="flex flex-col items-center gap-1 min-w-0">
            <span className={`w-full truncate text-center text-[11px] ${l.moi ? 'font-black' : l.joueur ? 'font-bold text-sky-300' : 'text-white/80'}`} style={l.moi ? { color: VERT } : undefined}>{l.nom}</span>
            <span className="text-[10px] tabular-nums text-white/60">{l.temps?.toFixed(2) ?? '—'}</span>
            <span className="w-full rounded-t-lg flex items-start justify-center pt-1 font-black text-black" style={{ height: [56, 40, 30][i], background: MEDAILLES[i] }}>{i + 1}</span>
          </div>
        ); })}
      </div>
      <div className="rounded-2xl bg-white/5 overflow-hidden">
        {[...top, ...(c.moi.rang > 10 && c.moi.temps !== null ? [c.moi] : [])].map(l => (
          <div key={l.rang} className={`flex items-center gap-3 px-3 py-2 text-[13px] border-b border-white/5 ${l.moi ? 'font-black' : ''}`} style={l.moi ? { background: `${VERT}22`, color: VERT } : undefined}>
            <span className="w-7 tabular-nums text-white/50">{l.rang}</span>
            <span className={`flex-1 truncate ${l.joueur ? 'text-sky-300 font-bold' : ''}`}>{l.nom}</span>
            {l.joueur && <span className="shrink-0 rounded bg-sky-400/20 px-1 text-[9px] font-black tracking-wider text-sky-300">{dans(['JOUEUR', 'PLAYER'])}</span>}
            {l.statut && <span className="shrink-0 text-[11px] font-bold text-white/55" title={dans(['Catégorie d’athlète', 'Athlete category'])}>{dans(['Cat.', 'Cat.'])} {l.statut}</span>}
            <span className="tabular-nums">{l.temps?.toFixed(2) ?? '—'}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function Banque({ a, changer }: { a: Athlete; changer: (f: () => void) => void }) {
  const l = a.compte || [];
  const semaine = l.filter(x => x.s === a.semaine);
  const entrees = semaine.filter(x => x.m > 0).reduce((s, x) => s + x.m, 0), sorties = semaine.filter(x => x.m < 0).reduce((s, x) => s + x.m, 0);
  return (
    <div className="flex flex-col gap-3 p-4 text-white">
      <div className="rounded-3xl p-4" style={{ background: 'linear-gradient(140deg,#0F766E,#134E4A)' }}>
        <div className="text-[11px] font-bold text-white/70">{dans(['SOLDE', 'BALANCE'])}</div>
        <div className={`font-black text-4xl tabular-nums ${a.argent < 0 ? 'text-red-300' : ''}`}>{mot('argent', { n: a.argent })}</div>
        <div className="flex gap-4 mt-2 text-[12px]"><span className="text-emerald-200">+{entrees} BC {dans(['cette semaine', 'this week'])}</span><span className="text-red-200">{sorties} BC</span></div>
      </div>
      <Portefeuille a={a} changer={changer} />
      {!l.length ? <Vide t={['Aucune opération.', 'No transactions.']} /> : (
        <div className="rounded-2xl bg-white/5 overflow-hidden">
          {l.map((x, i) => (
            <div key={i} className="flex items-center justify-between px-3 py-2.5 border-b border-white/5 text-[13px]">
              <span className="flex flex-col"><span>{dans([x.fr, x.en])}</span><span className="text-[10px] text-white/40">S{x.s} · {dans(JOURS[x.j])}</span></span>
              <span className={`font-black tabular-nums ${x.m > 0 ? 'text-emerald-300' : 'text-white'}`}>{x.m > 0 ? '+' : ''}{x.m} BC</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function Contacts({ a, nom, changer }: { a: Athlete; nom: (l: Lieu) => string; changer: (f: () => void) => void }) {
  const [bulle, setBulle] = useState<{ p: Personne; t: [string, string] } | null>(null);
  return (
    <div className="flex flex-col">
      {PERSONNES.filter(p => (p !== 'coach' && p !== 'partenaire') || a.club).map(p => {
        const v = lienDe(a, p), l = ouEst(a, p);
        return (
          <div key={p} className="px-4 py-3 border-b border-white/5 text-white">
            <div className="flex items-center gap-3">
              <span className="w-10 h-10 shrink-0 rounded-full flex items-center justify-center font-black" style={{ background: couleurAuteur(p) }}>{dans(GENS[p].nom(a)).replace(/^(Ta |Ton |M\. |Mme |Coach |Your |Mr |Ms )/, '').charAt(0).toUpperCase()}</span>
              <span className="flex-1 min-w-0">
                <span className="block text-sm font-black truncate">{dans(GENS[p].nom(a))}</span>
                <span className="block text-[11px] text-white/55 truncate">{dans(roleDe(a, p))} · {dans(etiquette(v))} · {l ? nom(l as Lieu) : dans(['ailleurs', 'elsewhere'])}</span>
              </span>
              <button onClick={() => changer(() => { const r = interagir(a, p, 'discuter'); setBulle({ p, t: r.replique || r.refus || ['…', '…'] }); })}
                      aria-label={dans(['Appeler', 'Call'])} className="w-10 h-10 rounded-full flex items-center justify-center" style={{ background: VERT }}>
                <Phone size={18} color="#000" />
              </button>
            </div>
            {bulle?.p === p && <div className="mt-2 ml-13 rounded-2xl bg-white text-[#10251C] px-3 py-2 text-[13px] font-semibold">{dans(bulle.t)}</div>}
          </div>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ la carte */

const COULEURS_CARTE: Record<string, string> = { herbe: '#B5E3A0', bois: '#8FCB86', terrain: '#9FDB90', jeux: '#F3DFA8', champ: '#EFE6B4', ecole: '#F0E2CF', dalle: '#E3E6EC' };

/** La carte de Val-de-Reuil : l'appli du telephone, et la ville elle-meme dans la vue legere (CarriereAthlete). */
export function CarteApp({ a, ville, nom, vise, setVise, aller }: {
  a: Athlete; ville: VueVille | null; nom: (l: Lieu) => string; vise: Lieu | null; setVise: (l: Lieu | null) => void; aller: (l: Lieu, mode: Mode) => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [d, setD] = useState<Donnees | null>(null);
  const [, maj] = useReducer((x: number) => x + 1, 0);
  const lieux = (Object.keys(LIEUX) as Lieu[]).filter(l => ville?.porte(l));
  useEffect(() => { chargerVille().then(setD); }, []);
  // le cadre : toute la ville, ou centre sur le joueur et le lieu vise
  const vue = useRef({ cx: 0, cz: 0, k: 0 });
  const reperes = useRef<{ lieu: Lieu; x: number; y: number; largeur: number }[]>([]);
  const ici = ville?.position();
  const route = useMemo(() => vise && ville ? ville.itineraire(vise) : [], [vise, ville, ici?.[0], ici?.[1]]);
  useEffect(() => {
    const cadre = new ResizeObserver(() => { vue.current.k = 0; maj(); });
    if (ref.current) cadre.observe(ref.current);
    return () => cadre.disconnect();
  }, []);
  useEffect(() => { vue.current.k = 0; }, [vise, ville]);

  useEffect(() => {
    const cv = ref.current; if (!cv || !d) return;
    const dpr = Math.min(3, Math.max(2, window.devicePixelRatio || 1));
    const W = cv.clientWidth, H = cv.clientHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    const c = cv.getContext('2d')!; c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const v = vue.current;
    if (!W || !H) return;
    if (!v.k) {
      const moi = ville?.position() || [0, 0];
      const cible = vise && ville?.porte(vise);
      const points = cible ? [moi, cible, ...route] : [moi];
      const xs = points.map(p => p[0]), zs = points.map(p => p[1]);
      const xmin = Math.min(...xs), xmax = Math.max(...xs), zmin = Math.min(...zs), zmax = Math.max(...zs);
      v.cx = (xmin + xmax) / 2; v.cz = (zmin + zmax) / 2;
      v.k = cible ? Math.min(1.2, Math.max(50, W - 132) / Math.max(1, xmax - xmin), Math.max(40, H - 150) / Math.max(1, zmax - zmin)) : Math.min(W, H) / 1100;
    }
    const X = (x: number) => W / 2 + (x - v.cx) * v.k, Z = (z: number) => H / 2 + (z - v.cz) * v.k;
    c.fillStyle = '#DDF0CF'; c.fillRect(0, 0, W, H);
    const poly = (p: [number, number][], couleur: string) => { c.fillStyle = couleur; c.beginPath(); p.forEach(([x, z], i) => (i ? c.lineTo(X(x), Z(z)) : c.moveTo(X(x), Z(z)))); c.closePath(); c.fill(); };
    for (const g of d.vert) poly(g.p, COULEURS_CARTE[g.k] || '#B5E3A0');
    for (const e of d.eau) poly(e, '#7CC6F5');
    c.lineCap = 'round'; c.lineJoin = 'round';
    for (const r of d.routes) {
      const piste = r.w < 4;
      c.strokeStyle = piste ? 'rgba(150,130,90,0.45)' : '#FFFFFF'; c.lineWidth = Math.max(piste ? 0.8 : 1.4, r.w * v.k);
      c.beginPath(); r.l.forEach(([x, z], i) => (i ? c.lineTo(X(x), Z(z)) : c.moveTo(X(x), Z(z)))); c.stroke();
    }
    c.strokeStyle = '#8A7C70'; c.lineWidth = 2; c.setLineDash([4, 4]);
    for (const r of d.rails) { c.beginPath(); r.l.forEach(([x, z], i) => (i ? c.lineTo(X(x), Z(z)) : c.moveTo(X(x), Z(z)))); c.stroke(); }
    c.setLineDash([]);
    for (const b of d.batiments) poly(b.p, '#D8C9B4');
    for (const t of d.pistes) if (t.ferme) poly(t.p, '#C8553D');
    if (ici && route.length) {
      c.beginPath(); c.moveTo(X(ici[0]), Z(ici[1]));
      for (const [x, z] of route) c.lineTo(X(x), Z(z));
      c.lineWidth = 8; c.strokeStyle = '#FFFFFF'; c.stroke();
      c.lineWidth = 5; c.strokeStyle = vise && balade(vise) ? '#0EA5C6' : '#1E6FE0'; c.stroke();
    }
    // Noms des axes pour retrouver ses repères sans masquer les destinations.
    c.save();c.font='600 10px system-ui';c.textAlign='center';c.lineWidth=3;
    const noms: [string,number,number,number][] = [
      ['Rue Grande',160,-27,-.46], ['Route de Louviers',-57,-95,-.395],
      ['Avenue des Falaises',494,-15,-.4],['L’Eure',862,-6,1.42],
      ['Route de Seine',935,800,0],['Parc des sports',-968,127,-.51],
      ['Place de l’Astrolabe',-116,71,-.46], ['Passerelle',778,-297,-.47],
    ];
    for(const [nomRue,x,z,a] of noms){
      if(v.k<.58 && nomRue!=='L’Eure')continue;
      const sx=X(x),sz=Z(z),w=c.measureText(nomRue).width;
      if (sx<w/2 || sx>W-w/2 || sz<60 || sz>H-25 || lieux.some(l=>{
        const [u,v]=ville!.porte(l)!;
        return Math.abs(X(u)-sx)<w/2+27 && Math.abs(Z(v)-sz-9)<23;
      }))continue;
      c.save();c.translate(sx,sz);c.rotate(a);
      c.strokeStyle='#ffffffdd';c.strokeText(nomRue,0,0);
      c.fillStyle=nomRue==='L’Eure'?'#1668C2':'#4A6087';c.fillText(nomRue,0,0);c.restore();
    }
    c.restore();
    // Afficher le lieu choisi en priorité. Ne pas empiler les légendes au dézoom.
    reperes.current = [];
    const ordonnes = lieux.slice().sort((a,b) => Number(b === vise) - Number(a === vise));
    // les lieux du jeu
    c.font = '700 10px system-ui'; c.textAlign = 'center';
    for (const l of ordonnes) {
      const [x, z] = ville!.porte(l)!, sx = X(x), sz = Z(z), choisi = l === vise;
      const t = nom(l), w = c.measureText(t).width + 10;
      if (!choisi && reperes.current.some(p => Math.abs(p.x-sx)<(p.largeur+w)/2+4 && Math.abs(p.y-sz)<32)) continue;
      reperes.current.push({ lieu: l, x: sx, y: sz, largeur: w });
      c.fillStyle = choisi ? '#FF5147' : balade(l) ? '#0EA5C6' : groupeLieu(l)==='culture' ? '#8B5CF6' : groupeLieu(l)==='sport' ? '#1E90FF' : '#1FBF6B'; c.beginPath(); c.arc(sx, sz, choisi ? 8 : 6, 0, Math.PI * 2); c.fill();
      c.strokeStyle = '#FFFFFF'; c.lineWidth = 2; c.stroke();
      c.fillStyle = choisi ? '#0B2250' : '#FFFDF4'; c.beginPath(); c.roundRect(sx - w / 2, sz - 24, w, 15, 7); c.fill();
      c.fillStyle = choisi ? '#FFFFFF' : '#0B2250'; c.fillText(t, sx, sz - 13);
    }
    // toi
    const moi = ville?.position();
    if (moi) {
      c.fillStyle = 'rgba(59,130,246,0.25)'; c.beginPath(); c.arc(X(moi[0]), Z(moi[1]), 14, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#3B82F6'; c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.arc(X(moi[0]), Z(moi[1]), 7, 0, Math.PI * 2); c.fill(); c.stroke();
    }
  });

  // toucher : un lieu, ou faire glisser la carte ; deux doigts ou la molette : zoomer
  const doigts = useRef(new Map<number, [number,number]>());
  const pince = useRef(0);
  const ecart = () => {
    const [a,b] = doigts.current.values();
    return a && b ? Math.hypot(a[0]-b[0],a[1]-b[1]) : 0;
  };
  const zoomer = (k: number) => { vue.current.k = Math.min(1.6, Math.max(.05, k)); maj(); };
  const tir = useRef<{ x: number; y: number; cx: number; cz: number; bouge: boolean } | null>(null);
  const toucher = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    const x = e.clientX - r.left, y = e.clientY - r.top;
    // Seuls les repères effectivement dessinés captent le toucher. Le nom
    // entier est actif, même loin du point dans le cas des noms longs.
    let best: Lieu | null = null, distance = 24;
    for (const p of reperes.current) {
      if (Math.abs(x - p.x) <= p.largeur / 2 && y >= p.y - 24 && y <= p.y - 9) {
        best = p.lieu; break;
      }
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < distance) { distance = d; best = p.lieu; }
    }
    setVise(best);
  };

  const metres = vise && ville ? ville.metresTrajet(vise, route) : 0;
  return (
    <div className="relative h-full flex flex-col">
      <div className="relative flex-1 min-h-0 overflow-hidden"><canvas ref={ref} className="absolute inset-0 w-full h-full touch-none"
              onPointerCancel={e => { doigts.current.delete(e.pointerId); tir.current = null; }}
              onPointerDown={e => {
                e.currentTarget.setPointerCapture(e.pointerId);
                doigts.current.set(e.pointerId,[e.clientX,e.clientY]);
                if (doigts.current.size > 1) { tir.current = null; pince.current = ecart(); return; }
                tir.current = { x: e.clientX, y: e.clientY, cx: vue.current.cx, cz: vue.current.cz, bouge: false }; }}
              onPointerMove={e => {
                if (!doigts.current.has(e.pointerId)) return;
                doigts.current.set(e.pointerId,[e.clientX,e.clientY]);
                if (doigts.current.size > 1) {
                  const d = ecart();
                  if (pince.current) zoomer(vue.current.k * d / pince.current);
                  pince.current = d; return;
                }
                const t = tir.current; if (!t) return;
                if (Math.hypot(e.clientX - t.x, e.clientY - t.y) > 6) t.bouge = true;
                if (t.bouge) { vue.current.cx = t.cx - (e.clientX - t.x) / vue.current.k; vue.current.cz = t.cz - (e.clientY - t.y) / vue.current.k; maj(); }
              }}
              onPointerUp={e => { doigts.current.delete(e.pointerId); if (tir.current && !tir.current.bouge) toucher(e); tir.current = null; }}
              onWheel={e => zoomer(vue.current.k * (e.deltaY > 0 ? .88 : 1.14))} />
      <select aria-label={dans(['Destination','Destination'])} className="absolute top-2 left-2 max-w-[52%] rounded-xl shadow-md bg-[#FFFDF4] text-[#0B2250] font-bold text-[13px] p-2.5"
        value={vise || ''} onChange={e=>setVise((e.target.value || null) as Lieu|null)}>
        <option value="">{dans(['Destination…','Destination…'])}</option>
        {(['ville','sport','culture','balade'] as const).map(g => (
          <optgroup key={g} label={g==='ville'?dans(['Vie quotidienne','Daily life']):g==='sport'?'Sport':g==='balade'?dans(['Balades','Walks']):'Culture'}>
            {lieux.filter(l => groupeLieu(l)===g).sort((a,b)=>nom(a).localeCompare(nom(b))).map(l => <option key={l} value={l}>{nom(l)}</option>)}
          </optgroup>
        ))}
      </select>
      <div className="absolute right-2 top-2 flex flex-col gap-1">
        {['+', '−'].map((s, i) => (
          <button key={s} onClick={() => zoomer(vue.current.k * (i ? .75 : 1.33))}
                  className="w-10 h-10 rounded-xl shadow-md bg-[#FFFDF4] text-[#0B2250] font-black text-lg">{s}</button>
        ))}
      </div>
      <span className="absolute left-1 bottom-1 px-1 text-[9px] bg-[#ffffffc0] text-[#0B2250] pointer-events-none">© OpenStreetMap · IGN BD TOPO</span>
      </div>
      {vise && (
        <div className="bg-gradient-to-b from-[#EAF4FF] to-[#CFE6FF] p-3 pb-[max(12px,env(safe-area-inset-bottom))] text-[#0B2250]">
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-black">{nom(vise)}</span>
            <span className="text-xs font-bold text-[#4A6087]">{LIEUX[vise].vrai || 'Val-de-Reuil'} · {metres} m</span>
          </div>
          {a.activite && <p className="text-xs font-bold text-[#8A5200]">{dans(['Tu pourras partir dès la fin de ton activité.', 'You can leave once your activity ends.'])}</p>}
          <div className="grid grid-cols-3 gap-2 mt-2">
            {([['pied', Footprints, ['À pied', 'Walk']], ['velo', Bike, ['Vélo', 'Bike']], ['bus', Bus, ['Bus', 'Bus']]] as [Mode, typeof Bus, [string, string]][]).map(([m, I, t]) => {
              const tr = trajet(a, m, metres);
              const boucle = !!balade(vise);
              const devant = !boucle && ville && ville.distance(vise) < 4;
              if (boucle && m !== 'pied') return null;
              if (devant && m !== 'pied') return null;
              return (
                <button key={m} disabled={!!a.activite || !!tr.refus || (!devant && m === 'pied' && !route.length)} onClick={() => aller(vise, m)}
                        className={`rounded-xl disabled:opacity-50 py-2 px-1 flex flex-col items-center gap-0.5 ${devant || boucle ? 'col-span-3' : ''} ${m === 'pied' ? 'bg-gradient-to-b from-[#5FF0A0] to-[#25CE73] text-[#06301A] shadow' : 'bg-[#FFFDF4] shadow-sm'}`}>
                  <I size={18} />
                  <span className="text-[13px] font-black">{devant ? dans(['Entrer','Enter']) : boucle ? dans(['Suivre la balade à pied','Follow the walk']) : dans(t)}</span>
                  <span className="text-xs font-bold opacity-80 tabular-nums">{devant ? '' : m === 'pied' && !route.length ? dans(['Bloqué','Blocked']) : tr.refus ? dans(tr.refus) : `${tr.minutes} min${tr.prix ? ` · ${tr.prix} B$` : ''}`}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ petits morceaux */

function Bloc({ t, children }: { t: [string, string]; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl bg-white/5 p-3 flex flex-col gap-1.5">
      <span className="text-[10px] font-black tracking-[0.2em] text-white/50">{dans(t)}</span>
      {children}
    </div>
  );
}
const Vide = ({ t }: { t: [string, string] }) => <div className="p-6 text-center text-sm text-white/50">{dans(t)}</div>;
