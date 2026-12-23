import React, { useEffect, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import { Settings, Check, Loader2, Play, X, ChevronLeft, ChevronRight } from 'lucide-react';
import { SprinterApp, useGameStore, toggleLang, toggleAudio, HAS_VIBRATION } from '@/game/engine';
import { vibrationActive, poserVibration } from '@/game/reglages';
import { gererConsentement } from '@/game/pub';
import { sansPubs, prixSansPubs, acheterSansPubs, restaurerAchats, boutiquePossible, SANS_PUBS_CHANGE,
         DANSES_A_VENDRE, DANSES_CHANGE, ESSAI, type DanseAVendre, dansesAcquises, danseDeVictoireChoisie, choisirDanse, prixDanse, acheterDanse } from '@/game/achats';
import { EST_NATIF } from '@/game/canal';
import { tousLesBloques, debloquer } from '@/game/moderation';
import { FAMILLES, lireCoupes, poserCoupes, type Famille } from '@/game/notif-reglages';
import { QUALITES, qualiteDuJoueur, suivreQualite, choisirQualite } from '@/game/qualite';
import { VOILE, PANNEAU } from '@/lib/mouvement';
import { useRetour } from '@/hooks/use-retour';

/** Un interrupteur on/off, lisible au pouce. */
function Interrupteur({ on, onClick, label, disabled }: { on: boolean; onClick: () => void; label: string; disabled?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label}
            disabled={disabled} onClick={onClick}
            className={`relative w-14 h-8 rounded-full transition-colors shrink-0 disabled:opacity-40
                        ${on ? 'bg-primary' : 'bg-secondary'}`}>
      <span className={`absolute top-1 w-6 h-6 rounded-full bg-background transition-all
                        ${on ? 'left-7' : 'left-1'}`} />
    </button>
  );
}

function Ligne({ titre, note, children }: { titre: string; note?: string; children: React.ReactNode }) {
  return (
    <div className="w-full flex items-center justify-between gap-3 py-2.5 [@media(max-height:700px)]:py-1 border-b border-white/10 last:border-0">
      <div className="min-w-0">
        <div className="font-bold text-sm text-foreground/90">{titre}</div>
        {note && <div className="text-[10px] text-muted-foreground">{note}</div>}
      </div>
      {children}
    </div>
  );
}

/** Une ligne qui ouvre une page des parametres : le detail ne rallonge pas la fenetre. */
function LigneOuvre({ titre, onClick }: { titre: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick}
            className="w-full min-h-[52px] [@media(max-height:700px)]:min-h-10 flex items-center justify-between gap-3 text-left border-b border-white/10 last:border-0">
      <span className="min-w-0 font-bold text-sm text-foreground/90">{titre}</span>
      <ChevronRight className="w-5 h-5 shrink-0 text-muted-foreground" aria-hidden="true" />
    </button>
  );
}

/** La qualite de l'image (game/qualite.ts). Le canal de test court toujours en 3D : pas de choix 2D ici. */
function ChoixQualite() {
  const { N } = SprinterApp;
  const qualite = useSyncExternalStore(suivreQualite, qualiteDuJoueur);
  return (
    <div className="w-full">
      <div className="font-bold text-sm text-foreground/90">{N.t('reg_qualite')}</div>
      <div role="group" aria-label={N.t('reg_qualite')} className="mt-1 grid grid-cols-3 gap-1 rounded-xl bg-secondary p-1">
        {QUALITES.map(q => (
          <button type="button" key={q} aria-pressed={q === qualite} onClick={() => choisirQualite(q)}
                  className={`py-2 rounded-lg text-xs font-bold transition-colors
                              ${q === qualite ? 'bg-primary text-background' : 'text-foreground/80 hover:bg-white/10'}`}>
            {N.t('reg_q_' + q)}
          </button>
        ))}
      </div>
      <p role="status" className="mt-2 text-[11px] leading-snug text-muted-foreground">{N.t(`reg_q_${qualite}_n`)}</p>
    </div>
  );
}

/** L'offre « Sans pubs » : prix du store, achat, restauration (appli seulement). */
function BlocSansPubs() {
  const { N } = SprinterApp;
  const [acquis, setAcquis] = useState(sansPubs);
  const [prix, setPrix] = useState<string | null>(null);
  const [etat, setEtat] = useState<'repos' | 'envoi' | 'rien'>('repos');
  useEffect(() => {
    void prixSansPubs().then(setPrix);
    const relire = () => setAcquis(sansPubs());
    window.addEventListener(SANS_PUBS_CHANGE, relire);
    return () => window.removeEventListener(SANS_PUBS_CHANGE, relire);
  }, []);
  const acheter = async () => { setEtat('envoi'); await acheterSansPubs(); setEtat('repos'); };
  const restaurer = async () => { setEtat('envoi'); setEtat((await restaurerAchats()) ? 'repos' : 'rien'); };
  // Produit inconnu du store (pas encore cree, store injoignable) : rien a vendre, on ne montre rien.
  if (!acquis && !prix) return null;

  return (
    <div className="w-full flex flex-col gap-1.5 rounded-xl bg-secondary/50 px-3 py-2.5">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="font-bold text-sm text-foreground/90">{N.t('sp_titre')}</div>
          <div className="text-[10px] text-muted-foreground leading-snug">{N.t('sp_note')}</div>
        </div>
        {acquis ? (
          <span className="shrink-0 flex items-center gap-1 text-xs font-bold text-primary"><Check className="w-4 h-4" />{N.t('sp_acquis')}</span>
        ) : (
          <button type="button" onClick={acheter} disabled={!prix || etat === 'envoi'}
                  className="shrink-0 min-w-[4.5rem] flex items-center justify-center rounded-lg bg-primary text-background px-3 py-1.5 text-sm font-black disabled:opacity-50">
            {etat === 'envoi' ? <Loader2 className="w-4 h-4 animate-spin" /> : (prix || N.t('sp_indispo'))}
          </button>
        )}
      </div>
      {!acquis && (
        <button type="button" onClick={restaurer} disabled={etat === 'envoi'}
                className="self-start text-[11px] text-muted-foreground underline underline-offset-2 hover:text-foreground">
          {etat === 'rien' ? N.t('sp_restaure_rien') : N.t('sp_restaurer')}
        </button>
      )}
    </div>
  );
}

/** Les danses de victoire (0,99 € la danse) : acheter, choisir celle que le vainqueur danse (appli seulement). */
function BlocDanses() {
  const { N } = SprinterApp;
  const [acquises, setAcquises] = useState(dansesAcquises);
  const [choisie, setChoisie] = useState(() => danseDeVictoireChoisie()?.id || 'aucune');
  const [prix, setPrix] = useState<Record<string, string | null>>({});
  const [envoi, setEnvoi] = useState<string | null>(null);
  const [restaure, setRestaure] = useState<'repos' | 'rien'>('repos');
  const [apercu, setApercu] = useState<DanseAVendre | null>(null);
  useEffect(() => {
    let vivant = true;
    void Promise.all(DANSES_A_VENDRE.map(d => prixDanse(d.id).then(p => [d.id, p] as const)))
      .then(l => { if (vivant) setPrix(Object.fromEntries(l)); });
    const relire = () => { setAcquises(dansesAcquises()); setChoisie(danseDeVictoireChoisie()?.id || 'aucune'); };
    window.addEventListener(DANSES_CHANGE, relire);
    return () => { vivant = false; window.removeEventListener(DANSES_CHANGE, relire); };
  }, []);
  // Aucun produit connu du store (pas encore cree, store injoignable) et rien d'achete : rien a montrer.
  if (!acquises.length && !Object.values(prix).some(Boolean)) return null;
  const acheter = async (id: string) => { setEnvoi(id); await acheterDanse(id); setEnvoi(null); };
  const restaurer = async () => { setEnvoi('restaurer'); setRestaure((await restaurerAchats()) ? 'repos' : 'rien'); setEnvoi(null); };
  const bouton = 'shrink-0 min-w-[4.5rem] flex items-center justify-center rounded-lg px-3 py-1.5 text-xs font-black disabled:opacity-50';
  const choix = (id: string) => choisie === id
    ? <span className="shrink-0 min-w-[4.5rem] flex items-center justify-center gap-1 text-xs font-bold text-primary"><Check className="w-4 h-4" />{N.t('dv_choisie')}</span>
    : <button type="button" onClick={() => choisirDanse(id)} className={`${bouton} border border-white/15 text-foreground/90 hover:bg-white/10`}>{N.t('dv_choisir')}</button>;

  return (
    <div className="w-full flex flex-col gap-1.5 rounded-xl bg-secondary/50 px-3 py-2.5">
      <div>
        <div className="text-[10px] text-muted-foreground leading-snug">{N.t('dv_note')}</div>
        {ESSAI && <div className="text-[10px] font-bold text-amber-400 leading-snug">{N.t('dv_essai')}</div>}
      </div>
      <div className="flex items-center justify-between gap-3">
        <span className="min-w-0 truncate text-sm text-foreground/80">{N.t('dv_aucune')} <span className="text-[10px] text-muted-foreground">· {N.t('dv_gratuit')}</span></span>
        {choix('aucune')}
      </div>
      {DANSES_A_VENDRE.map(d => (
        <div key={d.id} className="flex items-center justify-between gap-3">
          <button type="button" onClick={() => setApercu(d)} aria-label={`${N.t('dv_voir')} ${d.nom}`}
                  className="min-w-0 flex items-center gap-1.5 text-sm text-foreground/80 hover:text-foreground">
            <Play className="w-3.5 h-3.5 shrink-0 text-primary fill-primary" /><span className="truncate underline decoration-white/20 underline-offset-2">{d.nom}</span>
          </button>
          {acquises.includes(d.id) ? choix(d.id) : (
            <button type="button" onClick={() => void acheter(d.id)} disabled={!prix[d.id] || envoi !== null}
                    className={`${bouton} bg-primary text-background`}>
              {envoi === d.id ? <Loader2 className="w-4 h-4 animate-spin" /> : (prix[d.id] || N.t('sp_indispo'))}
            </button>
          )}
        </div>
      ))}
      <button type="button" onClick={() => void restaurer()} disabled={envoi !== null}
              className="self-start text-[11px] text-muted-foreground underline underline-offset-2 hover:text-foreground">
        {restaure === 'rien' ? N.t('sp_restaure_rien') : N.t('sp_restaurer')}
      </button>
      {/* (hors du panneau des parametres, anime et defilant : sinon la fenetre y resterait prise) */}
      {createPortal(<AnimatePresence>
        {apercu && (
          <motion.div {...VOILE} onClick={() => setApercu(null)}
            className="fixed inset-0 z-[70] flex items-center justify-center bg-black/80 backdrop-blur-sm pointer-events-auto px-4">
            <motion.div {...PANNEAU} onClick={e => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={apercu.nom}
              className="relative w-full max-w-[17rem] bg-card border border-white/10 rounded-2xl overflow-hidden shadow-2xl flex flex-col">
              <button type="button" onClick={() => setApercu(null)} aria-label={N.t('dv_fermer')}
                      className="absolute top-2 right-2 z-10 p-1.5 rounded-lg bg-black/40 hover:bg-black/60"><X className="w-4 h-4 text-foreground/90" /></button>
              {/* l'apercu : le corps du jeu qui danse, en boucle (tools/assets/danse-jeu.html?seul=1, 360x480) */}
              <video key={apercu.id} src={`${(import.meta as any).env?.BASE_URL || '/'}modeles/danses/apercu-${apercu.id}.mp4`}
                     autoPlay muted loop playsInline className="w-full aspect-[3/4] bg-[#1c1424] object-cover" />
              <div className="flex items-center justify-between gap-3 px-3 py-2.5">
                <div className="min-w-0">
                  <div className="font-black text-base text-foreground truncate">{apercu.nom}</div>
                  <div className="text-[10px] text-muted-foreground">{N.t('dv_titre')}</div>
                </div>
                {acquises.includes(apercu.id) ? choix(apercu.id) : (
                  <button type="button" onClick={() => void acheter(apercu.id)} disabled={!prix[apercu.id] || envoi !== null}
                          className={`${bouton} bg-primary text-background`}>
                    {envoi === apercu.id ? <Loader2 className="w-4 h-4 animate-spin" /> : (prix[apercu.id] || N.t('sp_indispo'))}
                  </button>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>, document.body)}
    </div>
  );
}

/**
 * Les notifications du telephone (21/12/2026) : un interrupteur pour tout, un
 * par famille. Allume = on recoit. Le reglage vit sur le serveur, par appareil.
 */
function BlocNotifications() {
  const { N } = SprinterApp;
  const [coupes, setCoupes] = useState<Famille[] | null>(null);
  const [panne, setPanne] = useState(false);
  useEffect(() => { void lireCoupes().then(c => { if (c) setCoupes(c); else setPanne(true); }); }, []);
  const basculer = (f: Famille) => {
    if (!coupes) return;
    const avant = coupes;
    const apres = coupes.includes(f) ? coupes.filter(c => c !== f) : [...coupes, f];
    setCoupes(apres);
    void poserCoupes(apres).then(r => { if (r) setCoupes(r); else { setCoupes(avant); setPanne(true); } });
  };
  const tout = !!coupes && coupes.includes('tout');
  return (
    <div className="w-full">
      <div className="text-[10px] text-muted-foreground leading-snug">
        {panne && !coupes ? N.t('reg_notif_hors_ligne') : N.t('reg_notif_note')}
      </div>
      {coupes && (
        <>
          <Ligne titre={N.t('reg_notif_tout')}>
            <Interrupteur on={!tout} onClick={() => basculer('tout')} label={N.t('reg_notif_tout')} />
          </Ligne>
          <div className="[@media(max-height:500px)_and_(min-width:560px)]:grid [@media(max-height:500px)_and_(min-width:560px)]:grid-cols-2 [@media(max-height:500px)_and_(min-width:560px)]:gap-x-6">
            {FAMILLES.map(f => (
              <Ligne key={f} titre={N.t('reg_notif_' + f)}>
                <Interrupteur on={!tout && !coupes.includes(f)} disabled={tout}
                              onClick={() => basculer(f)} label={N.t('reg_notif_' + f)} />
              </Ligne>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

/** Les joueurs bloques, avec de quoi revenir sur un blocage. */
function BlocBloques({ noms, setNoms }: { noms: string[]; setNoms: React.Dispatch<React.SetStateAction<string[]>> }) {
  const { N } = SprinterApp;
  const [envoi, setEnvoi] = useState<string | null>(null);
  const lever = async (nom: string) => {
    setEnvoi(nom);
    await debloquer(nom);
    setNoms(l => l.filter(n => n !== nom));
    setEnvoi(null);
  };

  return (
    <div className="w-full flex flex-col gap-1.5 rounded-xl bg-secondary/50 px-3 py-2.5">
      <div className="text-[10px] text-muted-foreground leading-snug">{N.t('reg_bloques_note')}</div>
      {noms.map(nom => (
        <div key={nom} className="flex items-center justify-between gap-3">
          <span className="min-w-0 truncate text-sm text-foreground/80">{nom}</span>
          <button type="button" onClick={() => void lever(nom)} disabled={envoi !== null}
                  className="shrink-0 min-w-[5.5rem] flex items-center justify-center rounded-lg border border-white/15 px-3 py-1.5 text-xs font-bold text-foreground/90 hover:bg-white/10 disabled:opacity-50">
            {envoi === nom ? <Loader2 className="w-4 h-4 animate-spin" /> : N.t('reg_debloquer')}
          </button>
        </div>
      ))}
    </div>
  );
}

/** Ouvre la fenetre des parametres depuis un autre ecran (le profil). */
export const OUVRIR_PARAMETRES = 'sprinter:parametres';

export function Parametres() {
  const [ouvert, setOuvert] = useState(false);
  useEffect(() => {
    const ouvrir = () => setOuvert(true);
    window.addEventListener(OUVRIR_PARAMETRES, ouvrir);
    return () => window.removeEventListener(OUVRIR_PARAMETRES, ouvrir);
  }, []);
  useRetour(() => setOuvert(false), ouvert);
  const { N } = SprinterApp;
  useGameStore(() => N.getLang());

  return (
    <>
      <button type="button" onClick={() => setOuvert(true)} aria-label={N.t('reg_titre')}
              className="bg-card/80 backdrop-blur-md border border-white/10 p-2 md:p-3 rounded-xl hover:bg-white/10 transition-colors">
        <Settings className="w-4 h-4 md:w-5 md:h-5 text-foreground/90" />
      </button>

      {/* hors de l'accueil : sinon la pastille des defis et la bulle du tchat passent par-dessus */}
      {createPortal(
        <AnimatePresence>
          {ouvert && <Fenetre onClose={() => setOuvert(false)} />}
        </AnimatePresence>, document.body)}
    </>
  );
}

/**
 * TOUT TIENT SANS DEFILER (l'auteur, 22/12/2026). Les reglages courants sur la
 * premiere page ; les notifications et les joueurs bloques ont chacun la leur.
 * Seule la liste des bloques, sans limite de longueur, peut encore defiler.
 */
function Fenetre({ onClose }: { onClose: () => void }) {
  const { N, Audio_ } = SprinterApp;
  useGameStore(() => Audio_.on);
  useGameStore(() => N.getLang());
  const [page, setPage] = useState<'accueil' | 'notif' | 'bloques' | 'danses'>('accueil');
  const [vibre, setVibre] = useState(vibrationActive);
  const [noms, setNoms] = useState<string[]>([]);
  useEffect(() => { void tousLesBloques().then(setNoms); }, []);
  // les danses ne s'annoncent que si le store les connait, ou si le joueur en a deja une
  const [danses, setDanses] = useState(() => dansesAcquises().length > 0);
  useEffect(() => {
    if (boutiquePossible()) void Promise.all(DANSES_A_VENDRE.map(d => prixDanse(d.id))).then(l => { if (l.some(Boolean)) setDanses(true); });
  }, []);
  const reculer = () => { if (page === 'accueil') onClose(); else setPage('accueil'); };
  // (la fenetre s'annonce dans Parametres : le retour ferme d'abord la page, puis elle)
  useRetour(() => setPage('accueil'), page !== 'accueil');

  return (
    <motion.div {...VOILE} onClick={onClose}
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 backdrop-blur-md pointer-events-auto
                 px-[max(env(safe-area-inset-left),1rem)] pr-[max(env(safe-area-inset-right),1rem)]">
      <motion.div {...PANNEAU} onClick={e => e.stopPropagation()} role="dialog" aria-modal="true"
        className="w-full max-w-xs [@media(max-height:500px)_and_(min-width:560px)]:max-w-2xl max-h-[94dvh] overflow-y-auto bg-card/95 border border-white/10 rounded-2xl
                   p-5 [@media(max-height:700px)]:p-3 shadow-2xl flex flex-col items-center gap-3 [@media(max-height:700px)]:gap-2">
        <div className="relative w-full flex items-center justify-center">
          {page !== 'accueil' && (
            <button type="button" onClick={reculer} aria-label={N.t('page_retour')}
                    className="absolute -left-2 p-2 text-foreground/80 hover:text-foreground">
              <ChevronLeft className="w-5 h-5" />
            </button>
          )}
          <h2 className="px-8 font-black font-display tracking-tight text-primary text-xl text-center uppercase">
            {N.t(page === 'notif' ? 'reg_notif' : page === 'bloques' ? 'reg_bloques' : page === 'danses' ? 'dv_titre' : 'reg_titre')}
          </h2>
        </div>

        {page === 'notif' && <BlocNotifications />}
        {page === 'bloques' && <BlocBloques noms={noms} setNoms={setNoms} />}
        {page === 'danses' && <BlocDanses />}
        {page === 'accueil' && (
          <div className="w-full flex flex-col gap-3 [@media(max-height:500px)_and_(min-width:560px)]:grid [@media(max-height:500px)_and_(min-width:560px)]:grid-cols-2 [@media(max-height:500px)_and_(min-width:560px)]:gap-x-6 [@media(max-height:500px)_and_(min-width:560px)]:items-start">
            <div className="w-full flex flex-col gap-3 [@media(max-height:500px)_and_(min-width:560px)]:gap-2">
              <ChoixQualite />
              {boutiquePossible() && <BlocSansPubs />}
            </div>
            <div className="w-full">
              <Ligne titre={N.t('reg_son')}>
                <Interrupteur on={Audio_.on} onClick={toggleAudio} label={N.t('reg_son')} />
              </Ligne>
              <Ligne titre={N.t('reg_vibration')} note={HAS_VIBRATION ? undefined : N.t('reg_sans_vibreur')}>
                <Interrupteur on={HAS_VIBRATION && vibre} disabled={!HAS_VIBRATION} label={N.t('reg_vibration')}
                              onClick={() => { poserVibration(!vibre); setVibre(!vibre); }} />
              </Ligne>
              <Ligne titre={N.t('reg_langue')}>
                <div className="flex rounded-xl bg-secondary p-1 gap-1">
                  {N.LANGS.map((l: string) => (
                    <button key={l} type="button" aria-pressed={N.getLang() === l}
                            onClick={() => { if (N.getLang() !== l) toggleLang(); }}
                            className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors
                                        ${N.getLang() === l ? 'bg-primary text-background' : 'text-muted-foreground'}`}>
                      {l.toUpperCase()}
                    </button>
                  ))}
                </div>
              </Ligne>
              <LigneOuvre titre={N.t('reg_notif')} onClick={() => setPage('notif')} />
              {boutiquePossible() && danses && <LigneOuvre titre={N.t('dv_titre')} onClick={() => setPage('danses')} />}
              {noms.length > 0 && <LigneOuvre titre={`${N.t('reg_bloques')} (${noms.length})`} onClick={() => setPage('bloques')} />}
              {EST_NATIF && <LigneOuvre titre={N.t('reg_pub')} onClick={() => { void gererConsentement(); }} />}
            </div>
          </div>
        )}

        <div className="w-full flex flex-col items-center gap-3 [@media(max-height:500px)_and_(min-width:560px)]:flex-row">
          {page === 'accueil' && (
            <div className="flex flex-wrap justify-center gap-x-3 gap-y-1 text-[10px] text-muted-foreground [@media(max-height:500px)_and_(min-width:560px)]:flex-1">
              <a href="https://sprinter-game.com/conditions.html" target="_blank" rel="noopener noreferrer" className="py-1 hover:text-foreground">{N.t('legal_conditions')}</a>
              <a href="https://sprinter-game.com/confidentialite.html" target="_blank" rel="noopener noreferrer" className="py-1 hover:text-foreground">{N.t('legal_vie_privee')}</a>
              <a href="https://sprinter-game.com/suppression.html" target="_blank" rel="noopener noreferrer" className="py-1 hover:text-foreground">{N.t('legal_suppression')}</a>
            </div>
          )}
          <button type="button" onClick={reculer}
                  className="w-full [@media(max-height:500px)_and_(min-width:560px)]:flex-1 py-3 [@media(max-height:700px)]:py-2 rounded-xl font-black font-display text-lg tracking-widest text-background bg-primary hover:bg-primary/90
                             transition-all border-b-4 border-[var(--primaire-fonce)] active:border-b-0 active:translate-y-1">
            {N.t(page === 'accueil' ? 'close' : 'defi_retour')}
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
