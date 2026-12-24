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
  MessageCircle, CalendarDays, Trophy, ListOrdered, Wallet, Users, Map as Carte, ArrowLeft,
  Footprints, Bike, Bus, Wifi, BatteryFull, Phone, Newspaper, Check, ChevronRight,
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
import icArgent from '@/game/athlete/decors/ic-argent.webp';
import { AthleteEnScene, DecorStade, POSES, useEcran } from './CarriereClair';

/* ---------------------------------------------------------------------------
   LE TELEPHONE — le centre de commande de la carriere, comme dans Lagos Life
   (docs/carriere-athlete.md). Huit applis : Messages, Actus, Agenda, Carriere,
   Classement, Banque, Contacts, Carte (avec les trajets a pied, a velo, en
   bus). La logique est dans game/athlete/telephone.ts ; ici, l'ecran.
--------------------------------------------------------------------------- */

export type App = 'accueil' | 'messages' | 'actus' | 'agenda' | 'carriere' | 'classement' | 'banque' | 'contacts' | 'carte';

const JOURS: [string, string][] = [['Lundi', 'Monday'], ['Mardi', 'Tuesday'], ['Mercredi', 'Wednesday'], ['Jeudi', 'Thursday'], ['Vendredi', 'Friday'], ['Samedi', 'Saturday'], ['Dimanche', 'Sunday']];
const hm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(Math.floor(m % 60)).padStart(2, '0')}`;

const APPS: { id: Exclude<App, 'accueil'>; nom: [string, string]; icone: typeof Phone; couleur: string }[] = [
  { id: 'messages', nom: ['Messages', 'Messages'], icone: MessageCircle, couleur: '#1FBF6B' },
  { id: 'actus', nom: ['Actus', 'News'], icone: Newspaper, couleur: '#E0459B' },
  { id: 'agenda', nom: ['Agenda', 'Calendar'], icone: CalendarDays, couleur: '#FF5147' },
  { id: 'carriere', nom: ['Carrière', 'Career'], icone: Trophy, couleur: '#F5A300' },
  { id: 'classement', nom: ['Classement', 'Rankings'], icone: ListOrdered, couleur: '#1E90FF' },
  { id: 'banque', nom: ['Banque', 'Bank'], icone: Wallet, couleur: '#0EA5A0' },
  { id: 'contacts', nom: ['Contacts', 'Contacts'], icone: Users, couleur: '#FF7A1A' },
  { id: 'carte', nom: ['Carte', 'Map'], icone: Carte, couleur: '#8B5CF6' },
];

type Props = {
  a: Athlete;
  /** Son corps, en fond d'ecran ; `secours` le remplace sans WebGL. */
  look: any;
  secours: React.ReactNode;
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
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-[#0B2250]/55 select-none" onClick={p.onFermer}>
      <motion.div initial={{ y: 60, opacity: 0, scale: 0.96 }} animate={{ y: 0, opacity: 1, scale: 1 }} transition={{ type: 'spring', damping: 24, stiffness: 260 }}
                  onClick={e => e.stopPropagation()} role="dialog" aria-label={dans(['Téléphone', 'Phone'])} data-tel
                  className={`cc-tel carriere-clair ${app === 'accueil' ? 'cc-tel-accueil' : ''}`}>
        {app === 'accueil' && <><DecorStade /><FondAthlete a={p.a} look={p.look} secours={p.secours} /></>}
        {/* la barre d'etat : l'heure du jeu, le reseau, la batterie */}
        <div className="cc-tel-etat">
          <span className="tabular-nums">{hm(heureDe(p.a))}</span>
          <span className="cc-tel-encoche" />
          <span className="flex items-center gap-1.5"><Wifi size={14} strokeWidth={2.8} /><BatteryFull size={18} strokeWidth={2.4} /></span>
        </div>
        {p.attente && <button className="relative shrink-0 flex justify-between items-center min-h-10 bg-[#FFE9A8] px-5 text-[13px] font-bold text-[#6B4000]" onClick={p.onFermer}>
          <span className="tabular-nums">{p.attente}</span><span className="flex items-center">{dans(['Retour', 'Back'])}<ChevronRight size={16} strokeWidth={3} /></span>
        </button>}
        {app === 'accueil' ? <Accueil a={p.a} ouvrir={ouvrir} /> : (
          <>
            <div className="flex items-center gap-3 px-3 pt-1 pb-2.5">
              <button onClick={() => setApp('accueil')} className="cc-rond" data-tel-retour aria-label={dans(['Retour', 'Back'])}><ArrowLeft size={21} strokeWidth={3} /></button>
              <h2 className="font-black italic text-[23px] leading-none">{titre && dans(titre.nom)}</h2>
            </div>
            <div key={app} className="cc-vient flex-1 min-h-0 overflow-y-auto overscroll-contain">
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
        <button onClick={() => (app === 'accueil' ? p.onFermer() : setApp('accueil'))} aria-label={app === 'accueil' ? dans(['Ranger le téléphone', 'Put the phone away']) : dans(['Accueil', 'Home'])}
                className="cc-tel-bas"><span /></button>
      </motion.div>
    </div>,
    document.body,
  );
}

/* ------------------------------------------------------------------ l'accueil */

/** Ton athlete en fond d'ecran, entre les applis et la carte du bas : seulement quand il y a la place de le voir. */
function FondAthlete({ a, look, secours }: { a: Athlete; look: any; secours: React.ReactNode }) {
  const { large, h } = useEcran();
  if (large || h < 740 || troisChoses(a)) return null;
  return <AthleteEnScene look={look} pose={POSES.pret} y={0.125} secours={<div className="absolute inset-x-0 bottom-0">{secours}</div>}
    plan={{ vise: [0, 1.05, 0], dist: 10.3, angle: -0.16, plongee: -0.05, champ: 25 }} />;
}

function Accueil({ a, ouvrir }: { a: Athlete; ouvrir: (x: App) => void }) {
  const n = nonLus(a), aFaire = troisChoses(a), dernier = n > 0 ? a.messages![0] : null;
  return (
    <div className="cc-tel-page">
      <div className="cc-tel-heure text-center">
        <p className="cc-sous text-[14px]">{dans(JOURS[jourDe(a)])} · {mot('semaine', { n: a.semaine }).toLowerCase()}</p>
        <p className="cc-titre text-[62px] tabular-nums">{hm(heureDe(a))}</p>
      </div>
      <div className="cc-tel-applis">
        {APPS.filter(x => !a.activite || x.id !== 'contacts').map((x, i) => {
          const I = x.icone;
          return (
            <button key={x.id} data-app={x.id} onClick={() => ouvrir(x.id)} className="cc-tel-appli cc-vient" style={{ ['--c' as any]: x.couleur, ['--i' as any]: i }}>
              <span className="cc-pastille"><I size={27} strokeWidth={2.4} />
                {x.id === 'messages' && n > 0 && <em>{n}</em>}
              </span>
              <span>{dans(x.nom)}</span>
            </button>
          );
        })}
      </div>
      <div className="cc-tel-pied">
        {/* POUR COMMENCER (actus.ts, troisChoses) : trois choses, cochees a mesure, puis l'aide disparait */}
        {aFaire && (
          <div className="cc-carte cc-vient p-3 flex flex-col gap-1.5" style={{ ['--i' as any]: 9 }}>
            <span className="cc-etiquette">{dans(['Pour commencer', 'To start'])}</span>
            {aFaire.map((x, i) => (
              <span key={i} className={`flex items-start gap-2 text-[13.5px] font-bold leading-snug ${x.fait ? 'line-through text-[#4A6087]' : ''}`}>
                <span className="w-5 h-5 shrink-0 rounded-full flex items-center justify-center text-[11px] font-black text-[#fff]" style={{ background: x.fait ? '#0B7A40' : '#0B2250' }}>{x.fait ? <Check size={12} strokeWidth={4} /> : i + 1}</span>
                {dans(x.texte)}
              </span>
            ))}
          </div>
        )}
        {dernier && (
          <button onClick={() => ouvrir('messages')} className="cc-carte cc-vient w-full p-3 flex items-center gap-3 text-left" style={{ ['--i' as any]: 10 }}>
            <Visage a={a} de={dernier.de} />
            <span className="flex-1 min-w-0">
              <span className="block text-[13px] font-bold text-[#4A6087] truncate">{nomAuteur(a, dernier.de)}</span>
              <span className="block text-[14.5px] font-bold leading-snug line-clamp-2">{dans([dernier.fr, dernier.en])}</span>
            </span>
            <ChevronRight size={19} strokeWidth={3} className="shrink-0" />
          </button>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ les applis */

const nomAuteur = (a: Athlete, de: string): string =>
  de === 'banque' ? dans(['Ta banque', 'Your bank']) : de === 'club' ? dans(['Le club', 'The club']) : dans(GENS[de as Personne].nom(a));
/** La pastille d'une personne : son initiale, sur sa couleur. */
const Visage = ({ a, de }: { a: Athlete; de: string }) => (
  <span aria-hidden className="cc-pastille !w-11 !h-11 !rounded-full font-black text-[18px]" style={{ ['--c' as any]: couleurAuteur(de as Auteur), background: `color-mix(in srgb, ${couleurAuteur(de as Auteur)} 50%, #0B2250)` }}>
    {nomAuteur(a, de).replace(/^(Ta |Ton |M\. |Mme |Coach |Le |The |Your |Mr |Ms )/, '').charAt(0).toUpperCase()}
  </span>
);

function Messages({ a }: { a: Athlete }) {
  // on garde ce qui etait nouveau a l'ouverture, puis tout est lu
  const nouveaux = useMemo(() => new Set((a.messages || []).map((m, i) => (!m.lu ? i : -1))), []);
  useEffect(() => { toutLire(a); }, []);
  const l = a.messages || [];
  if (!l.length) return <Vide t={['Pas encore de messages.', 'No messages yet.']} />;
  return (
    <div className="flex flex-col gap-2 px-3 pb-3">
      {l.map((m, i) => (
        <div key={i} className="cc-carte flex items-start gap-3 p-3">
          <Visage a={a} de={m.de} />
          <span className="flex-1 min-w-0">
            <span className="flex justify-between items-baseline gap-2">
              <span className="text-[15px] font-black truncate">{nomAuteur(a, m.de)}</span>
              <span className="text-[12px] font-bold text-[#4A6087] shrink-0 tabular-nums">{dans(JOURS[m.j]).slice(0, 3)}. {hm(m.h)}</span>
            </span>
            <span className={`block text-[14px] leading-snug ${nouveaux.has(i) ? 'font-bold' : 'text-[#3F5478]'}`}>{dans([m.fr, m.en])}</span>
          </span>
          {nouveaux.has(i) && <span role="img" aria-label={dans(['Nouveau', 'New'])} className="w-3 h-3 shrink-0 rounded-full bg-[#E0362C] self-center" />}
        </div>
      ))}
    </div>
  );
}
const couleurAuteur = (d: Auteur) => ({ maman: '#E879F9', papa: '#60A5FA', prof: '#94A3B8', coach: '#F59E0B', amie: '#F472B6', rival: '#EF4444', partenaire: '#2DD4BF', club: '#22C55E', banque: '#0EA5E9' } as Record<string, string>)[d] || '#64748B';

const PUCE_ACTU: Record<Actu['genre'], [string, [string, string]]> = {
  resultat: ['#1668C2', ['Résultat', 'Result']], record: ['#0B7A40', ['Record', 'Personal best']], rang: ['#8A5200', ['Classement', 'Ranking']],
  rumeur: ['#B0246F', ['Rumeur', 'Rumour']], rival: ['#4A6087', ['Le département', 'County']],
};

/** LES ACTUS (actus.ts) : ce qui vient, puis ce qui s'est passe. Une appli, pas cinquante. */
function ActusApp({ a, montrer }: { a: Athlete; montrer: (l: Lieu) => void }) {
  const fil = filDActus(a);
  return (
    <div className="flex flex-col gap-2.5 px-3 pb-3">
      <Bloc t={['À venir', 'Coming up']}>
        {aVenir(a).map((r, i) => (
          <button key={i} onClick={() => montrer(r.ou)} className="flex items-center gap-2 py-1.5 text-left border-b border-white/10 last:border-0">
            <span className={`w-[84px] shrink-0 text-[12px] font-black leading-tight ${r.dans === 0 ? 'text-[#B3261E]' : 'text-[#4A6087]'}`}>
              {r.debut ? new Date(r.debut).toLocaleString(dans(['fr-FR','en-GB']), {day:'numeric', month:'short',hour:'2-digit',minute:'2-digit'}) : r.dans === 0 ? dans(['Cette semaine', 'This week']) : dans([`Dans ${r.dans} sem.`, `In ${r.dans} wk`])}</span>
            <span className="flex-1 min-w-0">
              <span className="block text-[14.5px] font-black leading-tight">{dans(r.quoi)}</span>
              <span className="block text-[12.5px] text-white/55 leading-snug">{dans(r.detail)}</span>
            </span>
            <ChevronRight size={17} strokeWidth={3} className="shrink-0" />
          </button>
        ))}
      </Bloc>
      <Bloc t={['Le fil', 'The feed']}>
        {!fil.length && <span className="text-[14px] font-medium text-white/45">{dans(['Rien encore : cours une compétition.', 'Nothing yet: race a meet.'])}</span>}
        {fil.map((x, i) => (
          <div key={i} className="flex flex-col gap-0.5 py-1.5 border-b border-white/10 last:border-0">
            <span className="flex items-center gap-2 text-[12px] font-black">
              <span style={{ color: PUCE_ACTU[x.genre][0] }}>{dans(PUCE_ACTU[x.genre][1])}</span>
              <span className="text-white/35">{dans([`Semaine ${x.s}`, `Week ${x.s}`])}</span>
            </span>
            <span className="text-[14px] font-medium leading-snug">{dans(x.texte)}</span>
          </div>
        ))}
      </Bloc>
    </div>
  );
}

function AgendaApp({ a, nom, montrer }: { a: Athlete; nom: (l: Lieu) => string; montrer: (l: Lieu) => void }) {
  const jours = agenda(a, jourAuProgramme(a)), auj = jourDe(a);
  return (
    <div className="flex flex-col gap-2 px-3 pb-3">
      {jours.map((l, j) => (
        <div key={j} className={`cc-carte px-3 py-2 ${j === auj ? 'ring-[3px] ring-inset ring-[#1E90FF]' : ''}`}>
          <div className="flex justify-between items-baseline text-[14.5px] font-black">
            <span>{dans(JOURS[j])}</span>{j === auj ? <span className="text-[12.5px] text-[#1668C2]">{dans(['Aujourd’hui', 'Today'])}</span>
              : !l.length && <span className="text-[13px] font-bold text-[#4A6087]">{dans(['Repos', 'Rest'])}</span>}
          </div>
          {j === auj && !l.length && <span className="text-[13px] font-bold text-[#4A6087]">{dans(['Repos', 'Rest'])}</span>}
          {l.map((r, i) => (
            <button key={i} onClick={() => montrer(r.ou as Lieu)} className="w-full min-h-10 flex items-center gap-2 text-left">
              <span className="text-[12px] font-bold tabular-nums text-[#4A6087] w-[84px] shrink-0">{r.seance ? dans(['Quand tu veux','Any time']) : hm(r.quand[0])+'–'+hm(r.quand[1])}</span>
              <span className="flex-1 min-w-0"><span className="block text-[14px] font-bold leading-tight">{dans(r.quoi)}</span>
                <span className="block text-[12.5px] text-[#4A6087] leading-tight">{nom(r.ou as Lieu)}</span></span>
              <ChevronRight size={17} strokeWidth={3} className="shrink-0" />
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
    <div className="flex flex-col gap-2.5 px-3 pb-3">
      <div className="px-1">
        <div className="font-black italic text-[26px] leading-none">{a.nom}</div>
        <div className="text-[13px] font-medium text-white/70 mt-1">{a.age ?? 14} {dans(['ans', 'yrs'])} · {dans(cat)} · {dans(vie)}{a.club ? ` · ${nomDuClub(a.club, mot(a.club))}` : ''}</div>
      </div>
      <Bloc t={['Niveau', 'Level']}>
        <div className="text-[16px] font-black leading-tight">{mot(COMPETITIONS[a.niveau].cle)}</div>
        {a.niveau < JEUX ? <>
          <div className="flex items-baseline justify-between gap-2 text-[13px] font-bold">
            <span className="text-[#4A6087]">{dans(['Ensuite', 'Next'])} : {mot(COMPETITIONS[a.niveau+1].cle)}</span><b className="font-black tabular-nums whitespace-nowrap">{moyenne.toFixed(1)} / {seuil}</b>
          </div>
          <Niveau v={moyenne / seuil} couleur="#1E90FF" nom={dans(['Moyenne', 'Average'])} />
          <p className="text-[13px] font-medium leading-snug text-white/80">{a.niveau === MONDE
            ? dans([`Podium aux Mondes de la saison des Jeux et ${seuil} de moyenne.`,`Worlds podium in a Games season and a ${seuil} average.`])
            : dans([`Vise le podium et ${seuil} de moyenne.`, `Aim for a podium and a ${seuil} average.`])}
            {age && dans([` Dès ${age} ans.`,` From age ${age}.`])}</p>
        </> : <p className="text-[14px] font-bold text-[#8A5200]">{dans(['Objectif or aux Jeux', 'Go for gold at the Games'])}</p>}
      </Bloc>
      <Bloc t={['Progression','Progress']}>
        <div className="flex justify-between text-[14.5px] font-bold"><span>{dans(['Plafond actuel','Current cap'])}</span><b className="font-black tabular-nums">{plafondEffectif(a)} / 100</b></div>
        <Niveau v={plafondEffectif(a) / 100} couleur="#8B5CF6" nom={dans(['Plafond actuel','Current cap'])} />
        <p className="text-[12.5px] font-medium leading-snug text-white/75">{((a.secondesActives ?? 0)/3600).toFixed(1)} / {HEURES_SOMMET} h {dans(['actives','active'])} · {jours} {dans(['jours restants sur les deux cycles', 'days left across both cycles'])}</p>
      </Bloc>
      <Bloc t={['Records personnels', 'Personal bests']}>
        <div className="grid grid-cols-3 gap-2">
          {EPREUVES.map(ep => (
            <div key={ep} className="rounded-xl bg-[#E3F0FF] p-2 text-center">
              <div className="text-[12.5px] font-bold text-white/50">{ep} m</div>
              <div className="font-black italic tabular-nums text-[19px] leading-tight">{a.records?.[ep] ? a.records[ep]!.toFixed(2) : '—'}</div>
            </div>
          ))}
        </div>
      </Bloc>
      {a.palmares.length > 0 && (
        <Bloc t={['Palmarès', 'Results']}>
          {a.palmares.slice(0, 6).map((r, i) => (
            <div key={i} className="flex justify-between gap-2 text-[13.5px] font-medium py-0.5">
              <span className="truncate text-white/80">S{r.s} · {r.meeting ?? mot(COMPETITIONS[r.niveau].cle)} · {libelleEpreuve(r.epreuve)}</span>
              <span className="tabular-nums font-bold shrink-0">{r.chrono === null ? mot('faux') : `${r.place}${r.place === 1 ? 'er' : 'e'} · ${r.chrono.toFixed(2)}`}</span>
            </div>
          ))}
        </Bloc>
      )}
      <Bloc t={['Notoriété', 'Profile']}>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-[14px] font-bold"><span>{dans(['Réputation', 'Reputation'])} {a.reputation}</span><span>{dans(['Abonnés', 'Followers'])} {a.abonnes.toLocaleString()}</span>{a.sponsors.length > 0 && <span>{dans(['Sponsors', 'Sponsors'])} {a.sponsors.length}</span>}</div>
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
  const MEDAILLES = ['#FFC93C', '#C7D3E3', '#E6A067'];
  return (
    <div className="flex flex-col gap-2.5 px-3 pb-3">
      <div className="flex gap-2">
        {EPREUVES.map(e => (
          <button key={e} onClick={() => setEp(e)} aria-pressed={ep === e} className={`cc-onglet text-[16px] ${ep === e ? 'la' : ''}`}>{e} m</button>
        ))}
      </div>
      <div className="flex gap-1.5">
        {ECHELLES.map(x => (
          <button key={x} onClick={() => setZ(x)} aria-pressed={z === x} className={`cc-onglet text-[13px] ${z === x ? 'la' : ''}`}>{dans(nomDeLEchelle(a, x))}</button>
        ))}
      </div>
      <div className="text-[13px] font-bold text-white/60 px-1">{dans(['Bilan de la saison', 'Season list'])} · {dans(c.categorie)} · {dans(nomDeLEchelle(a, z))}</div>
      {c.moi.temps === null
        ? <div className="cc-carte p-3 text-[14px] font-medium text-white/70">{dans(['Cours une compétition sur cette épreuve pour entrer au classement.', 'Race this event in a meet to get on the list.'])}</div>
        : <div className="cc-carte !bg-[#FFF1C4] p-3 flex flex-col gap-0.5">
            <span className="flex items-baseline justify-between gap-2"><span className="font-black italic text-[23px] leading-none">{dans([`${c.moi.rang}${c.moi.rang === 1 ? 'er' : 'e'}`, `#${c.moi.rang}`])} <span className="text-[14px] not-italic font-bold">/ {c.total}</span></span><b className="font-black italic text-[23px] leading-none tabular-nums">{c.moi.temps!.toFixed(2)}</b></span>
            <span className="text-[13px] font-bold text-white/60">{ECHELLES.map(x => `${dans(nomDeLEchelle(a, x))} #${classement(a, ep, x, reels(x)).moi.rang}`).join(' · ')}</span>
            {rangJoueur !== null && <span className="text-[13px] font-bold text-[#125AA8]">{dans([`Parmi les vrais joueurs : ${rangJoueur}${rangJoueur === 1 ? 'er' : 'e'} sur ${joueurs.length + 1}`, `Among real players: #${rangJoueur} of ${joueurs.length + 1}`])}</span>}
          </div>}
      <div className="text-[12px] font-medium leading-snug text-white/45 px-1">{joueursEnCache(a, ep, z) === null
        ? dans(['Les vrais joueurs n’ont pas pu être lus : classement des athlètes du jeu seulement.', 'Real players couldn’t be loaded: game athletes only.'])
        : dans([`${joueurs.length} vrai${joueurs.length > 1 ? 's' : ''} joueur${joueurs.length > 1 ? 's' : ''} ici, complété${joueurs.length > 1 ? 's' : ''} par des athlètes du jeu. Ton record y entre avec un pseudo réservé.`, `${joueurs.length} real player${joueurs.length > 1 ? 's' : ''} here, filled in with game athletes. Your record counts with a reserved name.`])}</div>
      {/* le podium de l'epreuve, a cette echelle */}
      <div className="grid grid-cols-3 items-end gap-1.5">
        {[1, 0, 2].map(i => { const l = c.lignes[i]; return (
          <div key={i} className="flex flex-col items-center gap-1 min-w-0">
            <span className={`w-full truncate text-center text-[13px] ${l.moi ? 'font-black' : l.joueur ? 'font-bold text-[#125AA8]' : 'font-bold text-white/80'}`}>{l.nom}</span>
            <span className="text-[13px] font-bold tabular-nums text-white/60">{l.temps?.toFixed(2) ?? '—'}</span>
            <span className="w-full rounded-t-xl flex items-start justify-center pt-1 font-black italic text-[20px] leading-none text-[#0B2250] shadow-[inset_0_2px_0_#ffffff80]" style={{ height: [56, 40, 30][i], background: MEDAILLES[i] }}>{i + 1}</span>
          </div>
        ); })}
      </div>
      <div className="cc-carte overflow-hidden">
        {[...top, ...(c.moi.rang > 10 && c.moi.temps !== null ? [c.moi] : [])].map(l => (
          <div key={l.rang} className={`flex items-center gap-3 px-3 py-2 text-[14.5px] border-b border-white/10 last:border-0 ${l.moi ? 'font-black bg-[#FFF1C4]' : 'font-medium'}`}>
            <span className="w-7 tabular-nums font-bold text-white/50">{l.rang}</span>
            <span className={`flex-1 truncate ${l.joueur ? 'text-[#125AA8] font-bold' : ''}`}>{l.nom}</span>
            {l.joueur && <span className="shrink-0 rounded-md bg-[#D8EAFF] px-1.5 text-[11px] font-bold text-[#125AA8]">{dans(['Joueur', 'Player'])}</span>}
            {l.statut && <span className="shrink-0 text-[12px] font-bold text-white/55" title={dans(['Catégorie d’athlète', 'Athlete category'])}>{dans(['Cat.', 'Cat.'])} {l.statut}</span>}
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
    <div className="flex flex-col gap-2.5 px-3 pb-3">
      <div className="cc-carte p-3 flex items-center gap-3">
        <img src={icArgent} alt="" className="size-16 shrink-0" />
        <span className="min-w-0">
          <span className="cc-etiquette">{dans(['Solde', 'Balance'])}</span>
          <span className={`block font-black italic text-[36px] leading-none tabular-nums ${a.argent < 0 ? 'text-[#C62F26]' : ''}`}>{mot('argent', { n: a.argent })}</span>
          <span className="flex flex-wrap gap-x-3 mt-1 text-[13px] font-bold"><span className="text-[#0A6B39]">+{entrees} BC</span><span className="text-[#B3261E]">{sorties} BC</span><span className="text-[#4A6087]">{dans(['cette semaine', 'this week'])}</span></span>
        </span>
      </div>
      <Portefeuille a={a} changer={changer} />
      {!l.length ? <Vide t={['Aucune opération.', 'No transactions.']} /> : (
        <div className="cc-carte overflow-hidden">
          {l.map((x, i) => (
            <div key={i} className="flex items-center justify-between gap-2 px-3 py-2 border-b border-white/10 last:border-0 text-[14.5px]">
              <span className="flex flex-col min-w-0"><span className="font-bold">{dans([x.fr, x.en])}</span><span className="text-[12px] font-medium text-white/40">{dans(['Sem.', 'Wk'])} {x.s} · {dans(JOURS[x.j])}</span></span>
              <span className={`font-black tabular-nums whitespace-nowrap ${x.m > 0 ? 'text-[#0A6B39]' : ''}`}>{x.m > 0 ? '+' : ''}{x.m} BC</span>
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
    <div className="flex flex-col gap-2 px-3 pb-3">
      {PERSONNES.filter(p => (p !== 'coach' && p !== 'partenaire') || a.club).map(p => {
        const v = lienDe(a, p), l = ouEst(a, p);
        return (
          <div key={p} className="cc-carte p-2.5">
            <div className="flex items-center gap-3">
              <Visage a={a} de={p} />
              <span className="flex-1 min-w-0">
                <span className="block text-[15px] font-black truncate">{dans(GENS[p].nom(a))}</span>
                <span className="block text-[12.5px] font-medium text-white/55 leading-tight">{dans(roleDe(a, p))} · {dans(etiquette(v))} · {l ? nom(l as Lieu) : dans(['ailleurs', 'elsewhere'])}</span>
              </span>
              <button onClick={() => changer(() => { const r = interagir(a, p, 'discuter'); setBulle({ p, t: r.replique || r.refus || ['…', '…'] }); })}
                      aria-label={dans([`Appeler ${dans(GENS[p].nom(a))}`, `Call ${dans(GENS[p].nom(a))}`])} className="cc-pastille !w-11 !h-11 !rounded-full" style={{ ['--c' as any]: '#1E90FF' }}>
                <Phone size={19} strokeWidth={2.6} />
              </button>
            </div>
            {bulle?.p === p && <div aria-live="polite" className="cc-vient mt-2 ml-14 rounded-2xl rounded-tl-none bg-[#E3F0FF] px-3 py-2 text-[14px] font-bold leading-snug">{dans(bulle.t).replace(/ »/g, '\u00a0»').replace(/« /g, '«\u00a0')}</div>}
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
    <div className="cc-carte p-3 flex flex-col gap-1.5">
      <span className="cc-etiquette">{dans(t)}</span>
      {children}
    </div>
  );
}
/** Une jauge de 0 a 1. */
const Niveau = ({ v, couleur, nom }: { v: number; couleur: string; nom: string }) => (
  <span role="progressbar" aria-label={nom} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(Math.min(1, v) * 100)} className="cc-barre block" style={{ ['--c' as any]: couleur }}><u style={{ width: `${Math.min(1, v) * 100}%` }} /></span>
);
const Vide = ({ t }: { t: [string, string] }) => <div className="cc-carte mx-3 p-5 text-center text-[15px] font-bold text-white/50">{dans(t)}</div>;
