import React, { useEffect, useRef, useState } from 'react';
import { CalendarDays, Check, ChevronLeft, ChevronRight, Loader2, Trophy } from 'lucide-react';
import { SprinterApp } from '@/game/engine';
import { getSavedName } from '@/game/leaderboard';
import { nomCourt } from '@/game/jeux';
import {
  lireMeeting, repondreMeeting, essayerMeeting, poserPageMeeting, usePageMeeting,
  type DisciplineMeeting, type EtatMeeting, type SoireeMeeting,
} from '@/game/meeting';
import { Championnat } from './Championnat';
import { CartePage, PagePleinEcran } from './Repliable';

/**
 * LE MEETING DE FIN DE MOIS (25/12/2026). Une carte dans l'onglet DEFI, et une page : la soiree et ses onze
 * disciplines, ma place dans chacune, ma reponse, et ma course quand elle approche. La course se court dans l'ecran du
 * championnat, celui que le joueur connait deja : ici on ne fait que l'ouvrir.
 */

const OR = '#F8CD4A';
const RELIRE_MS = 20_000;
const enFrancais = () => SprinterApp.N.getLang() !== 'en';
const dit = (fr: string, en: string) => (enFrancais() ? fr : en);
const lieu = () => (enFrancais() ? 'fr-FR' : 'en-GB');
const jour = (t: number) => new Date(t).toLocaleDateString(lieu(), { weekday: 'long', day: 'numeric', month: 'long' });
const heure = (t: number) => new Date(t).toLocaleTimeString(lieu(), { hour: '2-digit', minute: '2-digit' });
/** Ce qu'il reste : en jours de loin, a la seconde a la fin. */
function reste(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000)), j = Math.floor(s / 86400), h = Math.floor(s / 3600);
  if (j >= 2) return `${j} ${dit('jours', 'days')}`;
  if (h >= 1) return `${h} h ${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}`;
  return `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')}`;
}

/** Ou j'en suis dans une discipline, en trois mots, et de quelle couleur. */
function maPlace(d: DisciplineMeeting): { texte: string; ton: 'or' | 'vert' | 'gris' | 'rouge' } {
  const m = d.moi;
  if (d.etat === 'terminee') return d.champion
    ? { texte: d.champion, ton: 'or' } : { texte: dit('Terminé', 'Finished'), ton: 'gris' };
  if (!m) return { texte: '', ton: 'gris' };
  if (m.course) return { texte: SprinterApp.N.courseNom(m.course.phase, m.course.numero, d.series.length, '') + ' · ' + heure(m.course.at), ton: 'vert' };
  if (m.elimine) return { texte: dit('Éliminé', 'Out'), ton: 'gris' };
  if (m.partant) return { texte: dit('Qualifié', 'Qualified'), ton: 'vert' };
  switch (m.statut) {
    case 'a_confirmer': return { texte: dit('À confirmer', 'To confirm'), ton: 'rouge' };
    case 'confirme': return { texte: dit('Confirmé', 'Confirmed'), ton: 'vert' };
    case 'decline': return { texte: dit('Décliné', 'Declined'), ton: 'gris' };
    case 'disponible': return { texte: dit('Remplaçant', 'Reserve'), ton: 'or' };
    case 'attente': return { texte: dit('Liste d’attente', 'Waiting list'), ton: 'gris' };
  }
  if (m.rang == null) return { texte: dit('Non classé', 'Unranked'), ton: 'gris' };
  const rang = `${SprinterApp.N.ord(m.rang)}${d.classes ? ` / ${d.classes}` : ''}`;
  if (m.engage) return { texte: rang, ton: m.rang <= d.places ? 'vert' : 'or' };
  return { texte: rang, ton: 'gris' };
}
const TON = { or: 'text-[#F8CD4A]', vert: 'text-emerald-400', gris: 'text-muted-foreground', rouge: 'text-destructive' };

/** Ma prochaine course de la soiree, toutes disciplines confondues. Une course partie depuis trois minutes est courue. */
const maCourse = (s: SoireeMeeting, maintenant: number) => s.disciplines
  .filter(d => d.moi?.course && d.moi.course.at > maintenant - 180_000)
  .sort((a, b) => a.moi!.course!.at - b.moi!.course!.at)[0] || null;

export function MeetingPanel() {
  const { N } = SprinterApp;
  const nom = (getSavedName() || '').trim();
  const [etat, setEtat] = useState<EtatMeeting | null>(null);
  const [envoi, setEnvoi] = useState<string | null>(null);
  const [refus, setRefus] = useState<string | null>(null);
  const [vue, setVue] = useState<string | null>(null);
  const [ligne, setLigne] = useState<string | null>(null);
  /** Un essai s'ouvre a la place du precedent : on n'entre plus dans l'ancien. */
  const [remplace, setRemplace] = useState(false);
  const [maintenant, setMaintenant] = useState(Date.now());
  const page = usePageMeeting();
  const vivant = useRef(true);

  const relire = async () => {
    const r = await lireMeeting(nom);
    // (une lecture ratee garde l'ecran d'avant : un reseau qui hoquette n'efface pas la soiree)
    if (vivant.current && !('error' in r)) setEtat(r);
  };
  useEffect(() => {
    vivant.current = true;
    void relire();
    const t = setInterval(() => void relire(), RELIRE_MS), h = setInterval(() => setMaintenant(Date.now()), 1000);
    return () => { vivant.current = false; clearInterval(t); clearInterval(h); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nom]);

  // LA DISCIPLINE QUE JE SUIS RESTE A L'ECRAN APRES MA COURSE : c'est la qu'arrivent les repeches et le podium. La
  // retirer des la ligne franchie, ou la deplacer dans la page, la remonterait a neuf, ses annonces deja vues.
  const maProchaine = etat?.meeting ? maCourse(etat.meeting, maintenant)?.edition ?? null : null;
  const [suivie, setSuivie] = useState<string | null>(null);
  useEffect(() => { if (maProchaine) setSuivie(maProchaine); }, [maProchaine]);

  if (!etat?.ouvert) return null;
  const s = etat.meeting || null, p = etat.prochain || null;
  const titre = (s ? dit(s.titre, s.titreEn) : p ? dit(p.titre, p.titreEn) : dit('Meeting de fin de mois', 'End-of-month meeting')).toUpperCase();
  const debut = s?.debut ?? p?.debut ?? null;
  const mienne = s && maCourse(s, maintenant);
  const aConfirmer = !!s?.disciplines.some(d => d.moi?.statut === 'a_confirmer');
  const engage = !!s?.disciplines.some(d => d.moi?.engage || d.moi?.statut === 'confirme');

  const repondre = async (oui: boolean, epreuve?: string) => {
    setRefus(null); setEnvoi((epreuve || 'soiree') + (oui ? '+' : '-'));
    const r = await repondreMeeting(nom, oui, epreuve);
    if (!vivant.current) return;
    setEnvoi(null);
    if ('error' in r) setRefus(r.error); else setEtat(r);
  };

  const marque = mienne ? <Pastille ton="vert">{heure(mienne.moi!.course!.at)}</Pastille>
    : aConfirmer ? <Pastille ton="rouge">{dit('CONFIRME', 'CONFIRM')}</Pastille>
    : engage && s?.etat === 'annoncee' ? <Pastille ton="vert"><Check className="w-3 h-3" /></Pastille>
    : debut && debut > maintenant ? <Pastille ton="or">{reste(debut - maintenant)}</Pastille> : undefined;

  return (
    <>
      <CartePage titre={titre} couleur="text-[#F8CD4A]" cadre="border-[#F8CD4A]/30" icone={<CalendarDays className="w-4 h-4" />}
                 sous={debut ? dit(`${jour(debut)} à ${heure(debut)} · les 16 meilleurs de chaque discipline`,
                                   `${jour(debut)}, ${heure(debut)} · the best 16 of each event`) : undefined}
                 marque={marque} ouverte={page} onOuvrir={() => poserPageMeeting(true)} />

      <PagePleinEcran ouverte={page} titre={titre} couleur="text-[#F8CD4A]" icone={<CalendarDays className="w-4 h-4" />}
                      onRetour={() => { if (vue) setVue(null); else poserPageMeeting(false); }}>
        {vue ? <>
          <button onClick={() => setVue(null)}
                  className="self-start flex items-center gap-1 text-[11px] font-bold tracking-widest text-muted-foreground active:scale-95 transition">
            <ChevronLeft className="w-4 h-4" />{dit('TOUTES LES DISCIPLINES', 'ALL EVENTS')}
          </button>
          <Championnat edition={vue} />
        </> : <>
          {!nom && <Phrase>{dit('Choisis d’abord ton nom dans le jeu pour t’inscrire.', 'Pick your name in the game first to sign up.')}</Phrase>}

          {s && <Echeance s={s} maintenant={maintenant} />}
          {!s && debut && <Phrase>{dit(`Le programme et l’inscription ouvrent un mois avant. Rendez-vous le ${jour(debut)}.`,
                                       `The programme and sign-up open a month before. See you on ${jour(debut)}.`)}</Phrase>}

          {/* L'essai aussi se tient en haut, fini ou non : au retour d'une course, c'est la suite qu'on cherche. */}
          {etat.essai && !remplace && <Championnat key={etat.essai.edition} edition={etat.essai.edition} />}

          {/* MA COURSE D'ABORD : le soir du meeting, c'est la seule chose qu'on vient chercher. */}
          {(maProchaine || suivie) && <Championnat key={maProchaine || suivie} edition={(maProchaine || suivie)!} />}

          {s && nom && (s.etat === 'annoncee' || s.etat === 'confirmation') && (s.etat === 'annoncee' || aConfirmer) && (
            <div className="flex flex-col gap-2">
              <div className="grid grid-cols-2 gap-2">
                <Reponse plein actif={!engage || aConfirmer} attend={envoi === 'soiree+'} onClick={() => repondre(true)}>
                  {engage && !aConfirmer ? dit('INSCRIT', 'SIGNED UP') : dit('JE SERAI LÀ', 'I’LL BE THERE')}
                </Reponse>
                <Reponse actif={engage || aConfirmer} attend={envoi === 'soiree-'} onClick={() => repondre(false)}>
                  {dit('JE NE VIENS PAS', 'I CAN’T COME')}
                </Reponse>
              </div>
              <Phrase>{aConfirmer
                ? dit('Ta réponse vaut pour toutes les disciplines où tu es sélectionné. Sans réponse, ta place va au suivant.',
                      'Your answer covers every event you are selected in. No answer, and your spot goes to the next runner.')
                : dit('Pour toute la soirée. Touche une discipline pour ne répondre que pour elle.',
                      'For the whole evening. Tap an event to answer for that one only.')}</Phrase>
            </div>
          )}
          {refus && <p role="alert" className="text-[12px] text-destructive text-center">{dit('Réponse refusée : ', 'Refused: ') + refus}</p>}

          {s && <div className="flex flex-col gap-1.5">
            {s.disciplines.map(d => {
              const m = maPlace(d), courue = d.etat === 'ouverte' || d.etat === 'terminee', ouverte = ligne === d.epreuve;
              const peut = !!nom && !courue && (d.etat === 'annoncee' || d.moi?.statut === 'a_confirmer'
                || d.moi?.statut === 'attente' || d.moi?.statut === 'disponible');
              return (
                <div key={d.epreuve} className={`rounded-xl border bg-black/25 ${ouverte ? 'border-[#F8CD4A]/40' : 'border-white/8'}`}>
                  <button onClick={() => (courue ? setVue(d.edition) : setLigne(ouverte ? null : d.epreuve))} aria-expanded={courue ? undefined : ouverte}
                          className="w-full min-h-[52px] flex items-center gap-3 px-3 py-2 text-left">
                    <span className="font-mono text-[12px] tabular-nums text-[#F8CD4A] w-11 shrink-0">{heure(d.series[0])}</span>
                    <span className="flex-1 min-w-0 flex flex-col">
                      <span className="text-[13px] font-bold tracking-wide truncate text-foreground">{dit(d.nom, d.nomEn)}</span>
                      <span className="text-[11px] text-muted-foreground">{dit('Finale', 'Final')} {heure(d.finale)}</span>
                    </span>
                    <span className={`flex items-center gap-1 text-[12px] font-bold text-right ${TON[m.ton]}`}>
                      {d.etat === 'terminee' && d.champion && <Trophy className="w-3.5 h-3.5" />}
                      {d.moi?.engage && d.etat === 'annoncee' && <Check className="w-3.5 h-3.5 text-emerald-400" />}
                      {m.texte}
                    </span>
                    <ChevronRight className={`w-4 h-4 shrink-0 text-muted-foreground transition-transform ${ouverte ? 'rotate-90' : ''}`} />
                  </button>
                  {ouverte && !courue && (
                    <div className="px-3 pb-3 flex flex-col gap-2">
                      <Phrase gauche>{dit(
                        `${d.places} coureurs, ${d.series.length} séries (${d.series.map(heure).join(', ')}), puis une finale à ${d.finalistes}. Les ${d.finalistes / d.series.length} premiers de chaque série y vont ; un repêchage au chrono seulement s’il en manque.`,
                        `${d.places} runners, ${d.series.length} heats (${d.series.map(heure).join(', ')}), then a final of ${d.finalistes}. The top ${d.finalistes / d.series.length} of each heat go through; fastest losers only if someone is missing.`)}</Phrase>
                      {nom && d.etat === 'annoncee' && d.moi?.rang == null && <Phrase gauche>{dit(
                        'Tu n’es pas encore au classement : un seul duel dans cette discipline suffit pour y entrer.',
                        'You are not ranked yet: a single duel in this event gets you in.')}</Phrase>}
                      {peut && (d.moi?.engage || d.moi?.statut === 'disponible'
                        ? <Reponse actif attend={envoi === d.epreuve + '-'} onClick={() => repondre(false, d.epreuve)}>{dit('ME RETIRER', 'WITHDRAW')}</Reponse>
                        : <div className="grid grid-cols-2 gap-2">
                            <Reponse plein actif attend={envoi === d.epreuve + '+'} onClick={() => repondre(true, d.epreuve)}>
                              {d.moi?.statut === 'attente' ? dit('JE SUIS DISPONIBLE', 'I’M AVAILABLE') : dit('JE SERAI LÀ', 'I’LL BE THERE')}
                            </Reponse>
                            {d.moi?.statut === 'a_confirmer' && (
                              <Reponse actif attend={envoi === d.epreuve + '-'} onClick={() => repondre(false, d.epreuve)}>{dit('JE NE VIENS PAS', 'I CAN’T COME')}</Reponse>
                            )}
                          </div>)}
                    </div>
                  )}
                </div>
              );
            })}
          </div>}

          <Phrase>{dit('Un meeting chaque dernier vendredi du mois. La sélection suit le classement des duels de chaque discipline.',
                       'One meeting every last Friday of the month. Selection follows each event’s duel ranking.')}</Phrase>

          {nom && <Essai etat={etat} nom={nom} relire={relire} attend={remplace} setAttend={setRemplace} />}
        </>}
      </PagePleinEcran>
    </>
  );
}

/** La prochaine echeance de la soiree : le gel, la reponse attendue, le premier depart. */
function Echeance({ s, maintenant }: { s: SoireeMeeting; maintenant: number }) {
  const [quoi, vers] = s.etat === 'annoncee' && maintenant < s.cloture ? [dit('SÉLECTION ARRÊTÉE DANS', 'SELECTION CLOSES IN'), s.cloture]
    : s.etat === 'confirmation' && maintenant < s.confirmationFin ? [dit('RÉPONSE ATTENDUE AVANT', 'ANSWER WITHIN'), s.confirmationFin]
    : maintenant < s.debut ? [dit('PREMIER DÉPART DANS', 'FIRST START IN'), s.debut] : ['', 0];
  return (
    <div className="flex flex-col items-center gap-1 text-center">
      <span className="text-[13px] text-foreground/80 first-letter:uppercase">{jour(s.debut)} · {heure(s.debut)}</span>
      {vers ? <>
        <span className="text-[11px] tracking-widest text-muted-foreground">{quoi}</span>
        <span className="font-mono text-2xl font-bold tabular-nums" style={{ color: OR }}>{reste(vers - maintenant)}</span>
      </> : <span className="text-[13px] font-bold" style={{ color: OR }}>
        {s.etat === 'terminee' ? dit('Le meeting est terminé', 'The meeting is over') : dit('Le meeting est en cours', 'The meeting is on')}
      </span>}
    </div>
  );
}

/** Canal de test : une discipline tout de suite, contre quinze coureurs que l'ordinateur fait courir. */
function Essai({ etat, nom, relire, attend, setAttend }: {
  etat: EtatMeeting; nom: string; relire: () => Promise<void>; attend: boolean; setAttend: (v: boolean) => void;
}) {
  const [epreuve, setEpreuve] = useState(etat.essai?.epreuve || '100');
  const [message, setMessage] = useState('');
  const enCours = etat.essai && etat.essai.etat !== 'terminee';
  const [sur, setSur] = useState(false);
  const lancer = async () => {
    // Relancer efface l'essai en cours : deux touches.
    if (enCours && !sur) { setSur(true); setMessage(dit('L’essai en cours sera remplacé. Touche encore pour confirmer.', 'The current trial will be replaced. Tap again to confirm.')); return; }
    setSur(false); setAttend(true);
    const r = await essayerMeeting(nom, epreuve);
    if ('error' in r) { setAttend(false); setMessage(dit('Refus : ', 'Refused: ') + r.error); return; }
    setMessage('');
    await relire();
    setAttend(false);
  };
  return (
    <div className="mt-2 rounded-2xl border border-white/10 bg-card/70 p-4 flex flex-col gap-3">
      <span className="text-[11px] tracking-widest text-muted-foreground text-center">{dit('VERSION DE TEST · MEETING D’ESSAI', 'TEST VERSION · TRIAL MEETING')}</span>
      <div className="flex flex-wrap justify-center gap-1.5">
        {(etat.epreuves || []).map(e => (
          <button key={e} onClick={() => { setEpreuve(e); setSur(false); setMessage(''); }} aria-pressed={e === epreuve}
                  className={`min-h-[40px] px-3 rounded-full border text-[11px] font-bold tracking-wide active:scale-95 transition
                    ${e === epreuve ? 'border-[#F8CD4A]/70 bg-[#F8CD4A]/15 text-[#F8CD4A]' : 'border-white/12 text-foreground/70'}`}>
            {nomCourt(e)}
          </button>
        ))}
      </div>
      <Reponse plein actif attend={attend} onClick={lancer}>
        {sur ? dit('CONFIRMER', 'CONFIRM') : dit('LANCER L’ESSAI', 'START THE TRIAL')}
      </Reponse>
      <Phrase>{message || dit('Les adversaires courent tout seuls : les séries, puis la finale. Ta course part peu après ton entrée dans le stade.',
                              'Your opponents run on their own: heats, then the final. Your race starts shortly after you enter the stadium.')}</Phrase>
    </div>
  );
}

function Phrase({ children, gauche = false }: { children: React.ReactNode; gauche?: boolean }) {
  return <p className={`text-[12px] leading-snug text-muted-foreground ${gauche ? '' : 'text-center'}`}>{children}</p>;
}
function Pastille({ ton, children }: { ton: 'or' | 'vert' | 'rouge'; children: React.ReactNode }) {
  const c = ton === 'or' ? 'border-[#F8CD4A]/40 bg-[#F8CD4A]/10' : ton === 'vert' ? 'border-emerald-400/40 bg-emerald-400/10' : 'border-destructive/50 bg-destructive/10';
  return <span className={`shrink-0 px-2 py-1 rounded-full border text-[10px] font-bold tabular-nums ${c} ${TON[ton]}`}>{children}</span>;
}
function Reponse({ plein = false, actif, attend, onClick, children }: {
  plein?: boolean; actif: boolean; attend: boolean; onClick: () => void; children: React.ReactNode;
}) {
  return (
    <button onClick={onClick} disabled={!actif || attend}
            className={`w-full min-h-[44px] px-3 rounded-xl border text-[12px] font-black tracking-widest flex items-center justify-center
              active:scale-95 transition disabled:opacity-50
              ${plein ? 'border-[#F8CD4A]/70 bg-[#F8CD4A]/18 text-[#F8CD4A]' : 'border-white/15 bg-white/[0.04] text-foreground/75'}`}>
      {attend ? <Loader2 className="w-4 h-4 animate-spin" /> : children}
    </button>
  );
}
