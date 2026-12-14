// LE COULOIR PORTE LE NOM DE SON ATHLETE (14/12/2026), pendant la presentation seulement, dans la salle noire.
//
// TOUT EST DE LA LUMIERE (l'auteur, devant des lettres peintes, etirees, cernees de noir : « la fonte et les couleurs
// cassent tout le charme de notre presentation ») : le neon rouge du 15/11, sa fonte droite, son filet bleu, blanc,
// rouge ; le joueur, son or.
//
// PROPORTIONNE AU COULOIR, ET SEUL (meme jour : « fais en sorte qu'il soit proportionnel au couloir, retire les motifs et
// fais apparaitre le nom avec style »). Toutes les lettres ont la meme hauteur, une part fixe de la largeur du couloir,
// avec le meme air dessus et dessous : le nom ne touche jamais les lignes. Il est aussi long que ses lettres.
//
// SON APPARITION, comme une enseigne qu'on allume : une lumiere part de l'athlete et dessine le contour des lettres ;
// elles s'allument une a une, dans le sens de la lecture, blanches puis rouges, avec le hoquet du neon ; le filet
// tricolore file dessous ; un reflet passe. A la fin, les lettres s'eteignent et leur contour s'efface apres elles.
//
// UN SEUL JEU D'OBJETS pour les huit couloirs : un athlete est presente a la fois, il se pose dans le sien.
import * as THREE from 'three';
import { texturePeinte } from '../texture-stable';
import { zSol } from '../salle-3d';
import { milieu, ici, capIci } from './repere';

/** Ou finit le nom, en metres devant les blocs : il touche presque son athlete. */
export const NOM_DEBUT = 0.8;
/** LA HAUTEUR DES LETTRES et de ce qui les suit, en parts de la largeur du couloir. Le reste est de l'air. */
const CAPITALE = 0.6, AIR = 0.075, FILET = 0.045, ENTRE_LETTRES = 0.07;   // (entre les lettres : en part de la capitale)
const BORD = 0.35;   // la place du halo a chaque bout, en metres
/** Sa longueur la plus grande : au-dela, il rapetisse sans se deformer. Ecran droit, plus courte : le plan reste serre. */
const longMax = (aspect: number) => aspect < 1 ? 11 : 13;
/** LA LONGUEUR DU NOM AFFICHE : camera.ts cadre dessus. (un nom tres court garde un plan qui montre l'athlete) */
export let nomLong = 8;

/** Une matiere posee au sol, tiree vers la camera : le tartan et les lignes le sont deja. */
const auSol = <M extends THREE.Material>(x: M, rang: number) => {
  x.transparent = true; x.depthWrite = false; x.toneMapped = false; x.side = THREE.DoubleSide;
  x.polygonOffset = true; x.polygonOffsetFactor = -8 - rang * 2; x.polygonOffsetUnits = -16 - rang * 4;
  return x;
};
const borne = (x: number) => Math.max(0, Math.min(1, x));
const doux = (x: number) => { const u = borne(x); return u * u * (3 - 2 * u); };
/** LE HOQUET DU NEON : `x`, les secondes depuis l'allumage d'une lettre. */
const allume = (x: number) => x < 0 ? 0 : x < 0.05 ? 1 : x < 0.1 ? 0.15 : x < 0.16 ? 0.85 : x < 0.2 ? 0.35 : 1;

const CONTOUR = [0.05, 0.55], LETTRES = [0.6, 1.2], TRICOLORE = [1.2, 1.6], REFLET = [1.75, 2.3];   // (en secondes depuis l'appel)
const COLS = 512;

export function leCouloirDuNom(T: any, groupe: THREE.Group, cw: number) {
  const bout = Math.max(20, Math.min(T.total || 60, 60));   // (au 200 et au 400 m, la ligne droite du depart suffit)
  const fondMat = auSol(new THREE.MeshBasicMaterial({ color: 0x02040c, opacity: 0 }), 0);
  // L'ETAT DE CHAQUE COLONNE du nom, refait a chaque image : lettre, contour, blanc, filet
  const etat = new Uint8Array(COLS * 4), etatTex = new THREE.DataTexture(etat, COLS, 1, THREE.RGBAFormat);
  etatTex.magFilter = etatTex.minFilter = THREE.LinearFilter;
  const u = {
    nom: { value: null as THREE.Texture | null }, filet: { value: null as THREE.Texture | null }, etat: { value: etatTex },
    coul: { value: new THREE.Color() }, tete: { value: -9 }, eclat: { value: 0 }, metres: { value: 8 },
  };
  // masque « nom » : rouge la lettre, vert son contour, bleu son halo. Le filet a sa propre image, en couleurs.
  const nomMat = auSol(new THREE.ShaderMaterial({
    uniforms: u, blending: THREE.AdditiveBlending,
    vertexShader: `#include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec2 q; void main(){ q = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      #include <logdepthbuf_vertex>
      }`,
    fragmentShader: `#include <common>
      #include <logdepthbuf_pars_fragment>
      uniform sampler2D nom, filet, etat; uniform vec3 coul; uniform float tete, eclat, metres; varying vec2 q;
      void main(){
        #include <logdepthbuf_fragment>
        vec3 m = texture2D(nom, q).rgb; vec4 e = texture2D(etat, vec2(q.x, 0.5));
        vec3 chaud = mix(coul, vec3(1.0), e.b);
        // la lettre, son halo, et l'arete plus claire du tube
        vec3 c = chaud * (m.r * e.r + m.b * (1.0 - m.r) * max(e.r, e.g * 0.5)) + mix(chaud, vec3(1.0), 0.12 * e.r) * m.g * max(e.g * 0.9, e.r * 0.5);
        c += texture2D(filet, q).rgb * e.a;
        // la lumiere qui dessine : une tete blanche, sa trainee du bleu des lignes derriere elle (vers l'athlete)
        float d = (q.x - tete) * metres, l = (q.y - 0.5) * 2.7, l2 = l * l, t = exp(-l2 * l2 * l2), f = exp(-l2 * 3.4);   // (jamais pow() d'un negatif : rien ne s'affiche au telephone)
        c += eclat * (vec3(0.9, 0.95, 1.0) * exp(-d * d * 120.0) * t
          + vec3(0.05, 0.16, 1.0) * smoothstep(0.0, 0.1, d) * exp(-d * 1.8) * f * smoothstep(1.0, 0.97, q.x) * smoothstep(0.0, 0.06, q.x));
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  }), 1);
  const faire = (n: number, m: THREE.Material, rang: number) => {
    const o = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, n, 1), m); o.renderOrder = 3 + rang; o.visible = false; o.frustumCulled = false; groupe.add(o); return o;
  };
  const fond = faire(60, fondMat, 0), enseigne = faire(40, nomMat, 1);
  enseigne.visible = true;   // (eteinte, mais prete : sa matiere se compile avec la salle, pas au premier nom)

  /** Etendre une bande de d0 a d1 metres dans le couloir k. Le nom se lit depuis la tribune : `u` court vers les blocs. */
  const etendre = (o: THREE.Mesh, k: number, d0: number, d1: number, hausse: number) => {
    const pos = o.geometry.attributes.position as THREE.BufferAttribute, uv = o.geometry.attributes.uv as THREE.BufferAttribute;
    const n = pos.count / 2, mil = milieu(T, k);
    for (let i = 0; i < n; i++) {
      const s = i / (n - 1), d = d0 + (d1 - d0) * s, p = ici(T.posDemi(d, k, mil)), h = capIci(T.heading(d, k));
      for (const j of [0, 1]) {
        const lat = (j - 0.5) * cw, x = p[0] - Math.sin(h) * lat, y = p[1] + Math.cos(h) * lat, v = i + j * n;
        pos.setXYZ(v, x, y, zSol(x, y) + hausse); uv.setXY(v, 1 - s, j);
      }
    }
    pos.needsUpdate = uv.needsUpdate = true;
  };

  let ecrit = '', pose = '', long = 8, bornes: number[] = [];   // bornes : ou finit chaque lettre, de 0 a 1
  const ecrire = (nom: string, moi: boolean, aspect: number) => {
    const cle = nom + (moi ? '*' : '') + (aspect < 1); if (cle === ecrit) return;
    ecrit = cle; u.nom.value?.dispose(); u.filet.value?.dispose();
    const police = '900 200px Outfit, system-ui, sans-serif', lettres = [...nom];
    let place: { x: number; l: string }[] = [], cap = 1, large = 0, taille = 1;
    const W = 2048, H = 256, mH = H / cw;   // (mH : pixels par metre, en hauteur)
    u.nom.value = texturePeinte((x, w, h) => {
      x.font = police; x.textAlign = 'left'; x.textBaseline = 'alphabetic';
      cap = Math.max(1, x.measureText('H').actualBoundingBoxAscent);
      // en pixels de la fonte : chaque lettre a sa place, le meme air entre toutes
      place = lettres.map((l, i) => ({ l, x: x.measureText(lettres.slice(0, i).join('')).width + i * cap * ENTRE_LETTRES }));
      large = x.measureText(nom).width + (lettres.length - 1) * cap * ENTRE_LETTRES;
      const parPx = CAPITALE * cw / cap, entier = large * parPx;   // en metres, a la bonne hauteur
      taille = Math.min(1, (longMax(aspect) - 2 * BORD) / entier); long = entier * taille + 2 * BORD;
      const mW = w / long, sy = parPx * taille * mH, sx = parPx * taille * mW, x0 = BORD * mW;
      const haut = (CAPITALE + AIR + FILET) * taille, y0 = h * ((1 - haut) / 2 + CAPITALE * taille);
      bornes = place.map((p, i) => (x0 + ((i + 1 < place.length ? place[i + 1].x : large) - cap * ENTRE_LETTRES / 2) * sx) / w);
      x.fillStyle = '#000'; x.fillRect(0, 0, w, h); x.lineJoin = 'round';
      const passe = (f: (l: string) => void) => place.forEach(p => { x.save(); x.translate(x0 + p.x * sx, y0); x.scale(sx, sy); f(p.l); x.restore(); });
      // le contour d'abord, son interieur efface : la fonte est faite de morceaux, leurs joints se verraient
      x.strokeStyle = '#0f0'; x.lineWidth = cap * 0.07; passe(l => x.strokeText(l, 0, 0));
      x.fillStyle = '#000'; passe(l => x.fillText(l, 0, 0)); x.globalCompositeOperation = 'lighter';
      x.shadowColor = '#00f'; x.shadowBlur = 30; x.fillStyle = '#00f'; passe(l => x.fillText(l, 0, 0));
      x.shadowBlur = 0; x.fillStyle = '#f00'; passe(l => x.fillText(l, 0, 0));
    }, W, H);
    u.filet.value = texturePeinte((x, w, h) => {
      x.fillStyle = '#000'; x.fillRect(0, 0, w, h);
      const a = BORD / long * w, l = (w - 2 * a) / 3, haut = (CAPITALE + AIR + FILET) * taille, y = h * ((1 - haut) / 2 + (CAPITALE + AIR) * taille);
      ([['#2a5bff', 'rgba(40,90,255,0.9)'], ['#ffffff', 'rgba(220,230,255,0.8)'], ['#ff2a3a', 'rgba(255,30,50,0.9)']] as const)
        .forEach(([coul, lueur], i) => { x.shadowColor = lueur; x.shadowBlur = 10; x.fillStyle = coul; x.fillRect(a + i * l, y, l, h * FILET * taille); });
    }, W, H);
    u.filet.value.colorSpace = THREE.SRGBColorSpace;
    for (const t of [u.nom.value, u.filet.value]) t.anisotropy = 8;
    u.coul.value.set(moi ? '#ffcf3e' : '#ff2433'); u.metres.value = long;
    nomLong = Math.max(aspect < 1 ? 6 : 7.5, long); pose = '';
  };
  const cacher = () => { if (fond.visible) { fond.visible = enseigne.visible = false; pose = ''; } };

  /** `dans` : les secondes depuis l'appel du nom ; `fondu` : 0 a 1, l'entree et la sortie. */
  const montrer = (k: number, texte: string, moi: boolean, dans: number, fondu: number, aspect: number) => {
    ecrire(texte, moi, aspect);
    if (pose !== k + ecrit) {
      pose = k + ecrit; fond.visible = enseigne.visible = true;
      etendre(fond, k, 0, bout, 0.02); etendre(enseigne, k, NOM_DEBUT - BORD, NOM_DEBUT - BORD + long, 0.026);
    }
    const f = borne(fondu), sort = dans > 1.5 ? f : 1;   // (l'entree a son propre allumage)
    fondMat.opacity = 0.6 * f;
    const a = BORD / long, n = bornes.length, part = (p: number[]) => (dans - p[0]) / (p[1] - p[0]);
    const tete = 1 - doux(part(CONTOUR)) * 1.1, trait = a + part(TRICOLORE) * (1 - 2 * a) * 1.05, reflet = -0.15 + part(REFLET) * 1.3;
    u.tete.value = tete; u.eclat.value = dans < CONTOUR[1] + 0.1 ? borne(dans / 0.08) * borne((CONTOUR[1] + 0.1 - dans) / 0.12) : 0;
    for (let i = 0, l = 0; i < COLS; i++) {
      const q = (i + 0.5) / COLS; while (l < n - 1 && q > bornes[l]) l++;
      const age = dans - LETTRES[0] - (LETTRES[1] - LETTRES[0]) * (n > 1 ? l / (n - 1) : 0), lu = allume(age);
      const r = Math.exp(-Math.pow((q - reflet) * long / 0.45, 2));
      etat[i * 4] = 255 * lu * sort * sort;                                                   // la lettre s'eteint la premiere,
      etat[i * 4 + 1] = 255 * borne((q - tete) * long / 0.25) * Math.sqrt(sort);              // son contour apres elle
      etat[i * 4 + 2] = 255 * Math.max(age > 0 ? Math.exp(-age * 7) * 0.9 : 0, r * 0.75);      // blanche en s'allumant, puis le reflet
      etat[i * 4 + 3] = 255 * borne((trait - q) * long / 0.3) * sort;
    }
    etatTex.needsUpdate = true;
  };
  return { montrer, cacher };
}
