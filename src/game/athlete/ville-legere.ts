// LA VILLE SANS 3D (29/11, l'auteur : « la ville et le tableau doivent etre le meme jeu », avec une « vue legere
// de secours »). Les memes lieux aux memes endroits, les memes distances, la meme horloge et les memes jauges
// (CarriereAthlete, VieEnVille) — seulement rien a dessiner : la carte du telephone tient lieu de ville. Pour le
// telephone le plus faible, ou quand la 3D ne demarre pas.
//
// Pas de marche dans les rues : un trajet a pied se paie en temps comme le velo ou le bus (telephone.ts,
// voyager), puis on y est.

import { chargerVille, LIEUX, APPARTEMENT, type Lieu, type OptionsVille, type Habitant, type VueVille } from './ville';

type P2 = [number, number];

export class VilleLegere implements VueVille {
  private portes = {} as Record<Lieu, P2>;
  private ici: P2 | null = null;
  private arrete = false;

  constructor(private o: OptionsVille) {
    chargerVille().then(d => {
      if (this.arrete) return;
      // la meme projection que la ville 3D (ville.ts, construire)
      const [lat0, lon0] = d.origine;
      const KX = Math.cos(lat0 * Math.PI / 180) * 111320, KZ = 110540;
      const xz = (ll: P2): P2 => [(ll[1] - lon0) * KX, -(ll[0] - lat0) * KZ];
      for (const l of Object.keys(LIEUX) as Lieu[]) {
        if (l === 'parents' && !o.adulte) continue;
        const L = l === 'maison' && o.adulte ? { ll: APPARTEMENT } : LIEUX[l];
        this.portes[l] = L.xz || xz(L.ll!);
      }
      this.ici = o.depart || this.portes.maison;
      o.surPret?.();
    }).catch(() => { if (!this.arrete) o.surErreur?.(); });
  }

  position(): P2 | null { return this.ici; }
  porte(l: Lieu): P2 | null { return this.portes[l] || null; }
  distance(l: Lieu): number {
    if (!this.ici || !this.portes[l]) return 0;
    return Math.hypot(this.portes[l][0] - this.ici[0], this.portes[l][1] - this.ici[1]);
  }
  /** On y est : le temps du trajet a deja ete compte (voyager). */
  filerA(l: Lieu) {
    const p = this.portes[l];
    if (!p) return;
    this.ici = p;
    this.o.surPosition?.(p);
    setTimeout(() => { if (!this.arrete) this.o.surLieu(l); }, 0);
  }
  allerA(l: Lieu) { this.filerA(l); }
  enMarche() { return false; }
  metresCourus() { return 0; }
  // rien a dessiner
  heure(_h: number) {}
  gens(_l: Habitant[]) {}
  guider(_l: Lieu | null) {}
  habiller(_look: any) {}
  pause(_oui: boolean) {}
  courir(_oui: boolean) {}
  changerDeVue(_v: 'dessus' | 'derriere') {}
  tourner(_s: 1 | -1) {}
  joystick(_x: number, _y: number) {}
  detruire() { this.arrete = true; }
}

/** La 3D peut-elle demarrer ici ? (sinon, la vue legere d'office) */
let webgl: boolean | null = null;
export function troisDPossible(): boolean {
  if (webgl !== null) return webgl;
  try { const c = document.createElement('canvas'); webgl = !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { webgl = false; }
  return webgl;
}
const CLE = 'sprinter_athlete_leger';
/** Le choix du joueur (garde sur l'appareil) ; sans 3D possible, la vue legere quoi qu'il en soit. */
export const vueLegere = () => { try { return localStorage.getItem(CLE) === '1' || !troisDPossible(); } catch { return !troisDPossible(); } };
export const choisirVueLegere = (oui: boolean) => { try { if (oui) localStorage.setItem(CLE, '1'); else localStorage.removeItem(CLE); } catch { /* stockage ferme */ } };
