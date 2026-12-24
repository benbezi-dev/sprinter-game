// MA SEMAINE (24/12/2026) : les sept jours d'un seul regard, sur la piste peinte. Toucher un jour change la carte du bas,
// sans quitter l'ecran ; le bouton vert fait la suite logique. L'athlete se tient sur le jour d'aujourd'hui, il ne court pas.
import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Dumbbell, HeartPulse, Moon, Target, Trophy, Users, Zap } from 'lucide-react';
import { DIMANCHE, JOUR_DE, SEANCES, exerciceDuJour, heureDe, jourDe, seancePossible, lieuDeLExercice, JOURS, type Athlete, type Jour, type Stat } from '@/game/athlete/regles';
import { jourAuProgramme, jourDeLAthlete, passerAuDimanche, passerLaSemaine } from '@/game/athlete/carriere';
import { agenda } from '@/game/athlete/telephone';
import { conseil } from '@/game/athlete/guide';
import { dans, mot } from '@/game/athlete/mots';
import { type Lieu } from '@/game/athlete/ville';
import piste from '@/game/athlete/decors/carte-semaine.webp';
import { AthleteEnScene, POSES, useEcran } from './CarriereClair';

/** Ou tombe chaque jour sur la piste peinte (px de l'image, 948 x 1659), du lundi au dimanche. */
const PLACES: [number, number][] = [[650, 1150], [868, 985], [622, 850], [330, 800], [175, 640], [560, 540], [492, 322]];
const COULEUR: Record<Stat, string> = { vitesse: '#FF5147', force: '#FF9416', technique: '#1E90FF', endurance: '#1FBF6B' };
const ICONE: Record<Stat, typeof Zap> = { vitesse: Zap, force: Dumbbell, technique: Target, endurance: HeartPulse };
const NOMS: [string, string][] = [['Lundi', 'Monday'], ['Mardi', 'Tuesday'], ['Mercredi', 'Wednesday'], ['Jeudi', 'Thursday'], ['Vendredi', 'Friday'], ['Samedi', 'Saturday'], ['Dimanche', 'Sunday']];
const heure = (m: number) => `${Math.floor(m / 60)} h${m % 60 ? ` ${String(m % 60).padStart(2, '0')}` : ''}`;
const heureEn = (m: number) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;

type Suite = { etiquette: string; texte: string; faire: () => void; bloque?: boolean };

export function SemaineAthlete({ a, look, secours, changer, vers, reprendre, competition, coach, fermer, nomLieu }: {
  a: Athlete; look: any; secours: React.ReactNode; changer: (f: () => void) => void; vers: (jour: number, l: Lieu) => void;
  reprendre: () => void; competition: () => void; coach: () => void; fermer: () => void; nomLieu: (l: Lieu) => string;
}) {
  const { l: L, h: H } = useEcran();
  const chemin = L <= 560 && H >= 600;
  const programme = agenda(a, jourAuProgramme(a));
  const aujourdhui = jourDe(a);
  const [choisi, setChoisi] = useState(aujourdhui);
  const rdv = jourDeLAthlete(a);
  const reprise = a.tourAttendu?.semaine === a.semaine ? a.tourAttendu : null;
  const leJour = rdv.jour || !!reprise;
  const seanceDe = (j: number) => JOURS.find(s => JOUR_DE[s] === j) as Jour | undefined;
  const lieuDe = (s: Jour) => lieuDeLExercice(a, exerciceDuJour(a, s)) as Lieu;
  const restantes = JOURS.filter(s => !seancePossible(a, s));

  // LA SUITE : le jour touche d'abord ; s'il n'y a rien a y faire, la prochaine chose de la semaine
  const suite = ((): Suite => {
    if (reprise) return {
      etiquette: dans(['COMPÉTITION EN COURS', 'RACE IN PROGRESS']), bloque: a.blessure > 0,
      texte: `${reprise.tour === 'demie' ? dans(['Demi-finale', 'Semi-final']) : dans(['Finale', 'Final'])} · ${reprise.epreuve} m`, faire: reprendre,
    };
    const finir: Suite = { etiquette: dans(['SEMAINE TERMINÉE', 'WEEK DONE']), texte: dans(['Semaine suivante', 'Next week']), faire: () => { changer(() => passerLaSemaine(a)); setChoisi(jourDe(a)); } };
    const auStade: Suite = { etiquette: dans(['JOUR DE COURSE', 'RACE DAY']), texte: dans(['Aller au stade', 'Go to the stadium']), faire: () => vers(aujourdhui, 'stade') };
    // un dimanche sans championnat, seances faites : on tourne la page (le meeting facultatif reste dans la pastille « Course »)
    if (aujourdhui === DIMANCHE && choisi === DIMANCHE && !leJour && !restantes.length && !conseil(a, leJour).urgent) return finir;
    const s = seanceDe(choisi);
    const course = programme[choisi].some(r => r.competition);
    if (course && choisi === aujourdhui) return auStade;
    if (course && choisi === DIMANCHE && !leJour) return {
      etiquette: restantes.length ? dans([`${restantes.length} SÉANCE${restantes.length > 1 ? 'S' : ''} NON FAITE${restantes.length > 1 ? 'S' : ''}`, `${restantes.length} SESSION${restantes.length > 1 ? 'S' : ''} LEFT`]) : dans(['TOUT EST FAIT', 'ALL DONE']),
      texte: dans(['Passer au dimanche', 'Skip to Sunday']), faire: () => { changer(() => passerAuDimanche(a)); setChoisi(DIMANCHE); },
    };
    if (choisi === aujourdhui) {
      const c = conseil(a, leJour);
      if (c.lieu) return { etiquette: c.urgent ? 'URGENT' : dans(['À FAIRE', 'TO DO']), texte: dans(c.titre), faire: () => vers(aujourdhui, c.lieu as Lieu) };
    }
    if (s && !seancePossible(a, s)) return { etiquette: dans(['T’ENTRAÎNER', 'TRAIN']), texte: `${dans(programme[choisi].find(r => r.seance)!.quoi)}`, faire: () => vers(choisi, lieuDe(s)) };
    if (restantes.length) {
      const p = restantes.find(x => JOUR_DE[x] >= aujourdhui) || restantes[0];
      return { etiquette: dans(['SÉANCE SUIVANTE', 'NEXT SESSION']), texte: dans(NOMS[JOUR_DE[p]]), faire: () => setChoisi(JOUR_DE[p]) };
    }
    if (leJour) return auStade;   // un championnat ne se saute jamais en silence
    if (aujourdhui !== DIMANCHE && (rdv.cetteSemaine || (a.niveau >= 1 && a.meeting !== a.semaine && !a.blessure)))
      return { etiquette: dans(['SÉANCES TERMINÉES', 'SESSIONS DONE']), texte: dans(['Passer au dimanche', 'Skip to Sunday']), faire: () => { changer(() => passerAuDimanche(a)); setChoisi(DIMANCHE); } };
    return finir;
  })();

  // la piste peinte couvre l'ecran par la hauteur, centree : chaque jour tombe a sa place, ramene dans les bords
  const k = Math.max(L / 948, H / 1659);
  const jour = (j: number) => {
    const s = seanceDe(j), stat = s && SEANCES[s].stat, course = programme[j].some(r => r.competition);
    const fait = !!s && a.faites.includes(s);
    const I = course ? Trophy : stat ? ICONE[stat] : Moon;
    const style: React.CSSProperties = { ['--c' as any]: course ? '#F5B301' : stat ? COULEUR[stat] : '#7F97BD', ['--i' as any]: j };
    if (chemin) { style.left = Math.max(32, Math.min(L - 32, L / 2 + (PLACES[j][0] - 474) * k)); style.top = PLACES[j][1] * k; }
    return (
      <button key={j} onClick={() => setChoisi(j)} aria-pressed={choisi === j} aria-current={j === aujourdhui ? 'date' : undefined}
              aria-label={`${dans(NOMS[j])}${fait ? ` · ${mot('faite')}` : ''}`} style={style}
              className={`cc-jour cc-vient ${choisi === j ? 'choisi' : ''} ${j === aujourdhui ? 'ici' : ''}`}>
        <b>{dans(NOMS[j]).slice(0, 3).toUpperCase()}</b>
        <span className="bille"><I size={21} strokeWidth={2.8} />{fait && <span className="ok"><Check size={11} strokeWidth={4} color="#fff" /></span>}</span>
      </button>
    );
  };
  const moi = PLACES[aujourdhui], moiX = Math.max(32, Math.min(L - 32, L / 2 + (moi[0] - 474) * k)), cote = aujourdhui === DIMANCHE ? 1 : moiX > L / 2 ? -1 : 1;   // le dimanche, entre les deux pastilles
  const semaines = Math.max(1, a.prochaine - a.semaine);
  const etat = choisi === aujourdhui ? dans(['Aujourd’hui', 'Today']) : choisi < aujourdhui ? dans(['Passé', 'Past']) : dans(['À venir', 'Upcoming']);

  return (
    <div className="cc-ecran z-10">
      <img src={piste} alt="" aria-hidden className="cc-decor" />
      {/* debout a cote de son jour, jamais sur un autre */}
      {chemin && <div className="absolute pointer-events-none" style={{ width: 92, height: 124, left: Math.max(2, Math.min(L - 94, moiX + cote * 48 - 46)), top: moi[1] * k - 112, zIndex: 2 }}>
        <AthleteEnScene look={look} pose={POSES.pret} plan={{ vise: [0, 0.92, 0], dist: 7, angle: 0.15 * cote, plongee: 0.12, champ: 17 }} secours={secours} />
      </div>}
      <div className="absolute z-[6] pointer-events-none [&_button]:pointer-events-auto left-[max(12px,env(safe-area-inset-left))] right-[max(12px,env(safe-area-inset-right))] top-[max(10px,env(safe-area-inset-top))]">
        <div className="flex items-center gap-3">
          <button onClick={fermer} aria-label={dans(['Retour en ville', 'Back to town'])} className="cc-rond"><ArrowLeft size={21} strokeWidth={3} /></button>
          <div className="flex-1 min-w-0">
            <h2 className="cc-titre text-[27px]">{dans(['MA SEMAINE', 'MY WEEK'])}</h2>
            <p className="cc-sous text-[13px]">{mot('semaine', { n: a.semaine })}</p>
          </div>
        </div>
        <div className={`flex mt-2 ${chemin ? 'justify-between' : 'gap-2'}`}>
          <button onClick={competition} className="cc-pilule !text-[13px] !px-3"><Trophy size={16} color="#C98A00" strokeWidth={2.6} />
            {leJour ? dans(['Course : ce jour', 'Race: today']) : rdv.cetteSemaine ? dans(['Course : dimanche', 'Race: Sunday']) : dans([`Course : ${semaines} sem.`, `Race: ${semaines} wk`])}</button>
          <button onClick={coach} className="cc-pilule !text-[13px] !px-3"><Users size={16} color="#1668C2" strokeWidth={2.6} />Coach</button>
        </div>
      </div>
      {chemin && NOMS.map((_, j) => jour(j))}
      <div className="cc-panneau z-[6]" style={chemin ? undefined : { maxWidth: 760, margin: '0 auto' }}>
        {!chemin && <div className="cc-rangee mb-2">{NOMS.map((_, j) => jour(j))}</div>}
        <div className="flex items-baseline justify-between px-1">
          <h3 className="font-black italic text-[19px] leading-none">{dans(NOMS[choisi])}</h3>
          <span className="cc-etiquette">{etat}</span>
        </div>
        <ul className="my-1.5 px-1">
          {programme[choisi].length ? programme[choisi].map((r, i) => {
            const fait = r.seance ? a.faites.includes(r.seance) : choisi === aujourdhui && !!a.cours && !r.competition;
            const raison = r.seance ? seancePossible(a, r.seance) : null;
            const passe = !r.seance && !fait && (choisi < aujourdhui || (choisi === aujourdhui && !!r.quand && heureDe(a) > r.quand[1]));
            return (
              <li key={i} className={`flex items-center gap-2 text-[13.5px] leading-[1.45] ${passe ? 'opacity-60' : ''}`}>
                <span className="font-bold flex-1 min-w-0 truncate">{dans(r.quoi)} <span className="text-[#4A6087]">· {nomLieu(r.ou as Lieu)}</span></span>
                <span className="font-bold text-[12.5px] tabular-nums text-[#4A6087] flex items-center gap-1 shrink-0">
                  {fait ? <><Check size={14} strokeWidth={3.5} color="#0B7A40" />{dans(['Fait', 'Done'])}</>
                    : raison === 'blesse' ? mot('blesse') : raison ? mot('pris')
                    : r.seance ? dans(['Quand tu veux', 'Any time']) : r.quand ? dans([`${heure(r.quand[0])} – ${heure(r.quand[1])}`, `${heureEn(r.quand[0])} – ${heureEn(r.quand[1])}`]) : ''}
                </span>
              </li>
            );
          }) : <li className="text-[13.5px] font-bold text-[#4A6087]">{dans(['Repos. Rien de prévu.', 'Rest day. Nothing planned.'])}</li>}
        </ul>
        <button className="cc-go" onClick={suite.faire} disabled={suite.bloque || !!a.activite || !!a.evenement}>
          <span className="texte"><small>{suite.etiquette}</small><span>{suite.texte}</span></span>
          <ArrowRight size={26} strokeWidth={3} className="shrink-0" />
        </button>
      </div>
    </div>
  );
}
