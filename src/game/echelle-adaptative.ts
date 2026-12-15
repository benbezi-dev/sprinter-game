/**
 * L'ECHELLE DE RESOLUTION ADAPTATIVE (etape 4 de la fluidite, 15/12/2026).
 *
 * Quand le telephone ne tient plus 60 images par seconde (appareil modeste, ou le meme qui chauffe apres dix
 * minutes), on dessine la scene avec un peu moins de pixels par point : l'ecran agrandit l'image, et RIEN de ce
 * qui est dessine ne change — memes stades, memes coureurs, meme foule, memes ombres, meme halo. Quand la cadence
 * revient, les pixels reviennent. Sur un telephone qui tient 60 images, l'echelle ne bouge jamais du plafond.
 *
 * LA MESURE : le temps entre deux images dessinees, par fenetres d'une seconde. La moyenne d'une fenetre retire
 * sa pire image (un ramasse-miettes, une compilation ne jugent pas une seconde entiere) et plafonne chaque image a
 * 100 ms (un retour d'onglet n'en fait pas dix).
 *
 * L'HYSTERESIS, pour ne jamais osciller :
 *  - DESCENDRE : deux fenetres de suite au-dessus de 18,7 ms (moins de 53,5 images/s) — ou une seule au-dessus
 *    de 25 ms (moins de 40). Le nouveau ratio vise directement 60 images : le cout d'une image suit le nombre de
 *    pixels, donc le carre du ratio (ratio x racine(cible / mesure)), arrondi au huitieme inferieur.
 *  - REMONTER : d'un huitieme, apres 3 s pleines sous 17,3 ms (60 images tenues). Une remontee qui ne tient pas
 *    60 images est annulee aussitot, et la suivante attend deux fois plus longtemps (jusqu'a une minute).
 *  - ENTRE LES DEUX (17,3 a 18,7 ms) : on ne touche a rien.
 *
 * UNE BAISSE QUI N'AIDE PAS EST ANNULEE. Si la seconde qui suit une baisse n'est pas plus rapide (8 % au moins)
 * ni revenue a 60 images, ce n'est pas le nombre de pixels qui freine : un iPhone en economie d'energie
 * (plafonne a 30 images), un processeur trop lent, un ecran a 50 Hz. Les pixels reviennent aussitot, et l'on
 * ne reessaie qu'apres 30 s (puis 1, 2, 4 min, au plus 5). Pendant ce temps, `peutBaisser()` est faux : le
 * regulateur qui suit (les paliers de la course, course-3d/paliers.ts) reprend la main. Tant qu'une baisse est en
 * jugement, `peutBaisser()` reste vrai : ce regulateur attend le verdict.
 *
 * Le ratio reste entre `plancher()` et `plafond()`, que fixe le moteur qui l'utilise. Chaque changement passe
 * par `appliquer(ratio)` ; la fenetre suivante en ignore les premiers 250 ms (le temps de reallouer les tampons).
 * Ce module ne sait rien de three.js : il compte des millisecondes et rend un ratio.
 */
const CIBLE_MS = 1000 / 60;
const LENT = CIBLE_MS * 1.12, TRES_LENT = CIBLE_MS * 1.5, FLUIDE = CIBLE_MS * 1.04;
const FENETRE_MS = 1000, REPOS_MS = 250, IMAGE_MAX_MS = 100;
const PAS = 0.125;
const ATTENTE_MONTEE_MS = 3000, ATTENTE_MONTEE_MAX_MS = 60000;
const BLOCAGE_MS = 30000, BLOCAGE_MAX_MS = 300000;
const GAIN_MIN = 0.92;

export interface OptionsEchelle {
  /** Le ratio le plus bas permis (pixels par point). */
  plancher: () => number;
  /** Le ratio le plus haut : celui qu'on dessinerait sans adaptation. */
  plafond: () => number;
  /** Applique un nouveau ratio au moteur (setPixelRatio, puis redimensionner). */
  appliquer: (ratio: number) => void;
}

export class EchelleAdaptative {
  private r = 0;
  private fen: number[] = [];
  private sommeFen = 0;
  private repos = 0;
  private lentes = 0;
  private fluideMs = 0;
  private attenteMontee = ATTENTE_MONTEE_MS;
  /** Le changement qu'on juge sur la fenetre en cours : son sens, le ratio d'avant, la moyenne d'avant. */
  private essai: { sens: -1 | 1; ratioAvant: number; avant: number } | null = null;
  /** Les baisses sont suspendues jusqu'a ce temps de mesure (ms cumulees), apres une baisse qui n'a pas aide. */
  private bloqueJusqua = 0;
  private blocage = BLOCAGE_MS;
  private horloge = 0;
  /** Nombre de changements faits (pour les mesures, ?ips=1). */
  changements = 0;

  constructor(private o: OptionsEchelle) {}

  /** Le ratio courant (le plafond tant que rien n'a ete mesure). */
  get ratio(): number {
    if (!this.r) this.r = this.o.plafond();
    return this.r;
  }

  /** Repart du plafond (un nouveau palier, un nouvel ecran) : rend le ratio, sans l'appliquer. */
  reprendre(): number {
    this.r = this.o.plafond();
    this.oublier();
    this.lentes = 0; this.fluideMs = 0;
    return this.r;
  }

  /** La mesure repart de zero (scene cachee, stade qui compile) ; le ratio reste. */
  oublier(): void {
    this.fen.length = 0; this.sommeFen = 0; this.essai = null; this.repos = 0;
  }

  /** Vrai tant qu'une baisse de resolution peut encore aider — ou qu'on juge encore celle qu'on vient de faire. */
  peutBaisser(): boolean {
    if (this.essai && this.essai.sens < 0) return true;
    return this.ratio > Math.min(this.o.plancher(), this.o.plafond()) + 1e-6 && this.horloge >= this.bloqueJusqua;
  }

  /** Vrai quand on dessine a pleine resolution. */
  auPlafond(): boolean {
    return this.ratio >= this.o.plafond() - 1e-6;
  }

  /** Une image dessinee, `dtMs` apres la precedente. */
  image(dtMs: number): void {
    if (!(dtMs > 0)) return;
    const d = Math.min(dtMs, IMAGE_MAX_MS);
    this.horloge += d;
    // le plafond a pu baisser sous nos pieds (fenetre deplacee sur un autre ecran)
    const haut = this.o.plafond();
    if (this.ratio > haut + 1e-6) { this.changer(haut); this.essai = null; return; }
    if (this.repos > 0) { this.repos -= d; return; }
    this.fen.push(d); this.sommeFen += d;
    if (this.sommeFen < FENETRE_MS) return;
    // la moyenne de la fenetre, sans sa pire image
    let pire = 0;
    for (const x of this.fen) if (x > pire) pire = x;
    const m = this.fen.length > 1 ? (this.sommeFen - pire) / (this.fen.length - 1) : this.sommeFen;
    this.fen.length = 0; this.sommeFen = 0;
    this.juger(m);
  }

  private juger(m: number): void {
    const bas = Math.min(this.o.plancher(), this.o.plafond()), haut = this.o.plafond();
    // 1. LE CHANGEMENT PRECEDENT SE JUGE SUR CETTE SECONDE-CI
    const e = this.essai;
    if (e) {
      this.essai = null;
      if (e.sens < 0) {
        if (m > FLUIDE && m > e.avant * GAIN_MIN) {
          // pas plus rapide : ce n'etaient pas les pixels. On les rend, et on n'y revient pas de sitot.
          this.changer(e.ratioAvant);
          this.bloqueJusqua = this.horloge + this.blocage;
          this.blocage = Math.min(BLOCAGE_MAX_MS, this.blocage * 2);
          this.lentes = 0; this.fluideMs = 0;
        }
      } else if (m > FLUIDE) {
        // la remontee ne tient plus 60 images : on redescend, et la prochaine attendra deux fois plus
        this.changer(e.ratioAvant);
        this.attenteMontee = Math.min(ATTENTE_MONTEE_MAX_MS, this.attenteMontee * 2);
        this.lentes = 0; this.fluideMs = 0;
      }
      return;
    }
    // 2. TROP LENT : moins de pixels, d'un coup juste assez pour viser 60 images
    if (m > LENT) {
      this.fluideMs = 0;
      this.lentes++;
      if ((this.lentes >= 2 || m > TRES_LENT) && this.peutBaisser()) {
        const vise = this.r * Math.sqrt(CIBLE_MS / m) * 0.97;
        const nouveau = Math.max(bas, Math.min(this.r - PAS, Math.floor(vise / PAS) * PAS));
        this.essai = { sens: -1, ratioAvant: this.r, avant: m };
        this.lentes = 0;
        this.changer(nouveau);
      }
      return;
    }
    this.lentes = 0;
    // 3. FLUIDE : apres assez de secondes tenues, un huitieme de plus
    if (m <= FLUIDE) {
      this.fluideMs += FENETRE_MS;
      if (this.r < haut - 1e-6 && this.fluideMs >= this.attenteMontee) {
        this.fluideMs = 0;
        this.essai = { sens: 1, ratioAvant: this.r, avant: m };
        this.changer(Math.min(haut, this.r + PAS));
      }
      return;
    }
    // 4. ENTRE LES DEUX : on ne touche a rien
    this.fluideMs = 0;
  }

  private changer(ratio: number): void {
    if (Math.abs(ratio - this.r) < 1e-6) return;
    this.r = ratio;
    this.changements++;
    this.repos = REPOS_MS;
    this.fen.length = 0; this.sommeFen = 0;
    this.o.appliquer(ratio);
  }
}
