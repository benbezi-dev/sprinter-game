import { useEffect, useRef, useState } from 'react';
import { avecAcces, codeAcces, EST_TEST } from './canal';
import { getDeviceId, getSavedName } from './leaderboard';

export type Discipline = 'longueur' | 'triple';
export type Inscription = { code: string } | { epreuve: Discipline; places: number; tournoi: boolean };
export type Sauteur = {
  id: string; nom: string; pret: boolean; absent: number | null; forfait: boolean;
  marques: number[]; tirs: number[]; place: number | null; sorti: number | null; valide?: number;
};
export type Feuille = {
  code: string; epreuve: Discipline; places: number; tournoi: boolean; phase: 'salon' | 'jeu' | 'fin';
  joueurs: Sauteur[]; manche: number; essai: number; depart: number; limite: number;
  qualifies: number; barrage: string[]; precedente: { id: string; cm: number }[];
};
type Etat = { salle: Feuille; moi: string; decalage: number };
type Essai = { t: 'essai'; manche: number; essai: number; cm: number };

const URL_DIRECT = 'wss://sprinter-leaderboard.benbezi-sprinter.workers.dev/sauts/direct';

// La connexion appartient au concours, pas au composant qui joue un essai.
// Une coupure conserve la marque jusqu'à confirmation par la feuille officielle.
export function useConcoursDirect(entree: Inscription | null) {
  const [etat, afficher] = useState<Etat | null>(null);
  const [erreur, refuser] = useState('');
  const [reprise, reprendre] = useState(false);
  const socket = useRef<WebSocket | null>(null);
  const envoi = useRef<Essai | null>(null);
  function envoyer(message: Essai | { t: 'pret'; pret: boolean } | { t: 'partir' }) {
    if (message.t === 'essai') envoi.current = message;
    if (socket.current?.readyState === WebSocket.OPEN) socket.current.send(JSON.stringify(message));
  }

  useEffect(() => {
    afficher(null); refuser(''); reprendre(false);
    envoi.current = null;
    if (!entree) return;
    if (EST_TEST && !codeAcces()) { refuser('sj_liaison'); return; }
    let code = 'code' in entree ? entree.code : '';
    let actif = true, essais = 0, fini = false;
    let relance: ReturnType<typeof setTimeout>;
    let dernier = Date.now();
    const q = new URLSearchParams({ name: getSavedName(), device: getDeviceId() });
    if ('epreuve' in entree) {
      q.set('epreuve', entree.epreuve);
      q.set('places', String(entree.places));
      q.set('tournoi', entree.tournoi ? '1' : '0');
    }
    const connecter = () => {
      if (!actif) return;
      if (code) q.set('code', code);
      dernier = Date.now();
      const ws = new WebSocket(avecAcces(URL_DIRECT + '?' + q));
      socket.current = ws;
      ws.onmessage = event => {
        if (!actif || ws !== socket.current) return;
        dernier = Date.now();
        const msg = JSON.parse(event.data);
        if (msg.erreur) {
          actif = false;
          refuser(msg.erreur === 'introuvable' ? 'sj_invalide' : 'sj_' + msg.erreur);
          return;
        }
        const s: Feuille = msg.salle;
        code = s.code;
        essais = 0; reprendre(false);
        fini = s.phase === 'fin';
        const pending = envoi.current;
        const j = s.joueurs.find(x => x.id === msg.moi)!;
        if (pending && (s.manche !== pending.manche || s.essai !== pending.essai ||
            j.valide === pending.essai || j.place !== null)) envoi.current = null;
        // Un changement de latence en cours de saut ne doit pas relancer le décompte.
        const decalage = msg.heure - Date.now();
        afficher(prev => ({ salle: s, moi: msg.moi,
          decalage: prev?.salle.depart === s.depart ? prev.decalage : decalage }));
      };
      ws.onclose = event => {
        if (!actif || fini || ws !== socket.current) return;
        if (event.code === 4002 || event.code === 4003 || !code || essais >= 6) {
          refuser(event.code === 4002 ? 'sj_reserve' : event.code === 4003 ? 'sj_ferme' : 'sj_liaison');
          return;
        }
        reprendre(true);
        relance = setTimeout(connecter, Math.min(4000, 600 * ++essais));
      };
    };
    connecter();
    const veille = setInterval(() => {
      const ws = socket.current;
      if (!actif || !ws || fini) return;
      if (Date.now() - dernier > 15000) ws.close();
      else if (ws.readyState === WebSocket.OPEN && (envoi.current || Date.now() - dernier > 6000)) {
        ws.send(JSON.stringify(envoi.current || { t: 'ping' }));
      }
    }, 2000);
    return () => {
      actif = false;
      clearTimeout(relance); clearInterval(veille);
      const ws = socket.current;
      if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ t: 'quitter' }));
      ws?.close();
      socket.current = null;
    };
  }, [entree]);
  return { etat, erreur, reprise, envoyer };
}
