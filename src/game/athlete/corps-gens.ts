// LES CORPS MAKEHUMAN DES GENS DU JEU (26/10/2026) — la ville et les mini-jeux.
//
// L'auteur : « pourquoi je ne peux pas avoir un personnage aussi abouti ? », puis « fais
// de ce prototype les corps du jeu », « propose des noirs, des blancs, des asiatiques, des
// indiens », « prends les nouveaux assets pour les mini-jeux ».
//
// tools/blender/corps_mpfb.py fait un fichier par corps (femme, homme) et par SILHOUETTE
// (ce que couvre la tenue : debardeur et short, t-shirt et pantalon...). Chaque fichier :
//  - une texture ou les pieces a teindre sont grises (moyenne GRIS) : la tenue de
//    garde-robe.ts, la peau et les cheveux du look en donnent la couleur ;
//  - la zone de chaque sommet dans sa deuxieme carte UV (peau, haut, bas, chaussures,
//    cheveux, fixe : yeux, cils, sourcils) ;
//  - deux cles de forme, « europe » et « asie », sur un corps de base africain : chaque
//    origine est un dosage (indien, maghrebin, metis...).

import * as THREE from 'three';
import { VISAGE_PHOTO } from '../canal';
import { PERMIS, PORTEURS, poserLeVisage } from '../visage/poser';
import { visageOuvert } from '../interrupteurs';
import { ATHLETES_PRO } from './athletes-pro';

export const ORIGINES = ['afrique', 'europe', 'asie', 'inde', 'maghreb', 'metis'] as const;
export type Origine = typeof ORIGINES[number];
export const NOMS_ORIGINES: Record<Origine, [string, string]> = {
  afrique: ['Afrique', 'Africa'], europe: ['Europe', 'Europe'], asie: ['Asie', 'East Asia'],
  inde: ['Inde', 'South Asia'], maghreb: ['Maghreb', 'North Africa'], metis: ['Métis', 'Mixed'],
};
const DOSAGE: Record<Origine, Record<string, number>> = {
  afrique: {}, europe: { europe: 1 }, asie: { asie: 1 },
  inde: { europe: 0.6, asie: 0.15 }, maghreb: { europe: 0.75 }, metis: { europe: 0.5 },
};

/** Une origine pour quelqu'un dont on ne connait que le nom et la peau : vraisemblable pour sa peau. */
export function origineDe(nom: string, peau: number[] | undefined): Origine {
  const p = peau || [180, 130, 100];
  const lum = (0.2126 * p[0] + 0.7152 * p[1] + 0.0722 * p[2]) / 255;
  let h = 11; for (const c of nom) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const l: Origine[] = lum < 0.33 ? ['afrique', 'afrique', 'afrique', 'metis']
    : lum < 0.55 ? ['metis', 'inde', 'maghreb', 'afrique', 'inde']
    : ['europe', 'europe', 'asie', 'maghreb', 'asie', 'inde'];
  return l[h % l.length];
}

const GRIS = 0.6; // corps_mpfb.py, le gris moyen d'une piece teinte
const Z_PEAU = 0, Z_HAUT = 1, Z_BAS = 2, Z_CHAUSSURES = 3, Z_CHEVEUX = 4;
const SANS_CHEVEUX = new Set(['ras', 'shaved']);

function silhouetteDe(look: any): string {
  const t = look && look.tenue, c = (t && t.couvre) || {};
  if (look && look.build === 'f' && c.short === 'haut') return 'robe';
  if (c.avantbras) return 'pull-pantalon';
  if (!c.manches) return 'debardeur-short';
  return c.mollets ? 'tshirt-pantalon' : 'tshirt-short';
}
// LES CORPS ROCKETBOX (29/10, l'auteur : « change ces assets, ils sont moches », « les hommes ont des seins ») : la
// carriere prend les coureurs de la course 3D (tools/blender/rocketbox_coureur.py), une matiere par zone (Coureur_*)
// au lieu de la carte des zones MakeHuman. Ils sont en tenue de sport : la tenue de garde-robe.ts en donne les
// couleurs (haut, bas, chaussures) ; l'origine ne se voit plus qu'a la peau. silhouetteDe reste pour les fichiers
// MakeHuman (public/modeles/gens), que rien ne charge plus.
// LES CORPS DU JEU = LES SEIZE ATHLETES PRO (4/12, l'auteur : « une fois que les nouveaux assets sont prets, retire les
// anciens, conserve-les quelque part et remplace-les par les nouveaux ; je ne veux pas que les anciens reapparaissent
// tant que je ne le demande pas »). Les huit corps Tripo du 13/11 (h1v2..f4v2) et l'essai Meshy h1v3 sont ranges hors
// du jeu (assets-sources/archives/corps-anciens-2026-12-04/, avec les corps Rocketbox) ; rien ne les charge plus, pas
// meme en secours. Chaque look prend l'athlete pro de son genre dont la peau est la plus proche (athletes-pro.ts) ;
// un coureur qui a choisi son pro (`look.pro`, vestiaire.ts) ou a qui la course en donne un (roster-course.ts) prend
// le sien. Peau, visage et cheveux sont cuits dans la texture : la coiffure choisie ne s'y voit pas.
const PREMIUM: { cle: string; femme: boolean; peau: readonly number[] }[] = ATHLETES_PRO
  .filter((a) => a.corps && a.peau)
  .map((a) => ({ cle: a.corps as string, femme: a.genre === 'female', peau: a.peau as readonly number[] }));
/** Le corps pro de ce look, d'apres son genre et sa peau (pro-nia, pro-marcus...). */
export function premiumCle(look: any): string {
  const femme = look?.build === 'f', s = look?.skin || [150, 110, 80];
  const ecart = (p: readonly number[]) => (p[0] - s[0]) ** 2 + (p[1] - s[1]) ** 2 + (p[2] - s[2]) ** 2;
  return PREMIUM.filter((p) => p.femme === femme).sort((a, b) => ecart(a.peau) - ecart(b.peau))[0].cle;
}
/**
 * LES PEAUX QUI SE VOIENT (16/11, l'auteur : « masque ce qui ne fonctionne pas »). Une pastille par corps d'homme, la
 * plus proche de sa peau (les peaux des femmes et des hommes sont les memes) ; deux corps proches donnent la meme
 * pastille, montree une fois. La coiffure, la couleur des cheveux et l'origine ne se voient pas sur ces corps.
 */
export function peauxDesCorps<P extends string>(peaux: readonly P[], rgbDe: (p: P) => number[]): P[] {
  const ecart = (a: readonly number[], b: readonly number[]) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
  const vues = PREMIUM.filter((c) => !c.femme)
    .map((c) => peaux.reduce((m, p) => (ecart(rgbDe(p), c.peau) < ecart(rgbDe(m), c.peau) ? p : m)));
  return peaux.filter((p) => vues.includes(p));
}
/** Vrai si ces deux peaux donnent le meme corps. */
export const memeCorps = (a: number[], b: number[]) => premiumCle({ build: 'm', skin: a }) === premiumCle({ build: 'm', skin: b });
/** Le fichier du corps de ce look (public/). */
export const cheminDe = (look: any) => {
  const ap = look && typeof look.pro === 'string' ? ATHLETES_PRO.find((a) => a.id === look.pro && a.corps) : undefined;
  return `modeles/premium/${ap ? ap.corps : premiumCle(look)}.glb`;
};
void silhouetteDe;

export type Teinte = { teintes: { value: THREE.Color[] }; sansCheveux: { value: number };
  /** Un coureur Rocketbox : ses matieres, par zone (le nom de la matiere sans « Coureur_ »). */
  zones?: [string, THREE.MeshStandardMaterial][];
  /** Un corps premium : les reglages de sa tenue (tenueTripo). */
  tripo?: TenueTripo };

const VETEMENTS = new Set(['debardeur', 'shortlarge', 'brassiere', 'dossard']);
/** La couleur d'une zone du coureur Rocketbox d'apres le look (course-3d.ts teint le meme corps en course). */
function teindreLeCoureur(zones: [string, THREE.MeshStandardMaterial][], L: any, tripo?: TenueTripo) {
  const t = L.tenue, sport = !t || t.moment === 'competition';
  const rgb = (v: number[] | undefined, d: number[]) => { const a = v || d; return new THREE.Color().setRGB(a[0] / 255, a[1] / 255, a[2] / 255, THREE.SRGBColorSpace); };
  const peau = rgb(L.skin, [180, 130, 100]);
  const haut = rgb(t ? (sport && L.jersey ? L.jersey : t.haut) : L.jersey, [200, 40, 50]);
  const bas = rgb(t ? t.bas : L.shorts, [30, 30, 40]), pied = rgb(t ? t.chaussures : L.shoe, [240, 240, 240]);
  const clair = (pied.r + pied.g + pied.b) / 3 > 0.45;
  if (tripo) {
    reglerTenueTripo(tripo, haut, bas, L.build === 'f', sport && L.kit === 'vrac', null);
    poserLeVisageDu(tripo, L);
    tripo.uCivil.value = t?.moment === 'ville' ? 1 : 0;
    tripo.uChaussure.value.copy(pied);
    tripo.uManche.value = t?.couvre?.avantbras === 'haut' ? 1 : 0;
    tripo.uPantalon.value = t?.couvre.mollets === 'bas' ? 1 : 0;
    if (tripo.uCivil.value) tripo.uTaille.value = L.build === 'f' ? .88 : .95;
  }
  for (const [z, m] of zones) {
    if (z === 'peau' || z === 'pointes') m.color.copy(peau);
    else if (z === 'maillot' || z === 'debardeur' || z === 'ventre') m.color.copy(haut);
    else if (z === 'short' || z === 'shortbas' || z === 'shortlarge') m.color.copy(bas);
    else if (z === 'chaussure' || z === 'talon' || z === 'plaque') m.color.copy(pied);
    else if (z === 'lacets') m.color.setRGB(...((clair ? [0.08, 0.08, 0.09] : [0.93, 0.93, 0.92]) as [number, number, number]), THREE.SRGBColorSpace);
    else if (z === 'semelle') m.color.setRGB(0.93, 0.93, 0.91, THREE.SRGBColorSpace);
    else if (z === 'clous') m.color.setRGB(0.82, 0.82, 0.85, THREE.SRGBColorSpace);
    else if (z === 'cheveux') { m.color.copy(rgb(L.hairCol, [20, 16, 14])); m.visible = !SANS_CHEVEUX.has(L.hair); }
    // pas de brassiere en ville ; le dossard ne se porte qu'en competition
    if (z === 'brassiere') m.visible = false;
    if (z === 'dossard') m.visible = !!(t && t.moment === 'competition');
  }
}

/** La couleur de chaque zone, et l'origine (les cles de forme), d'apres le look. */
export function teindre(T: Teinte, racine: THREE.Object3D, L: any) {
  if (!L) return;
  if (T.zones) { teindreLeCoureur(T.zones, L, T.tripo); return; }
  // la texture des pieces teintes est grise a GRIS : la couleur voulue s'obtient en multipliant par c / GRIS
  const rgb = (c: THREE.Color, v: number[] | undefined, d: number[]) => { const a = v || d; c.setRGB(a[0] / 255 / GRIS, a[1] / 255 / GRIS, a[2] / 255 / GRIS, THREE.SRGBColorSpace); };
  const z = T.teintes.value, peau = L.skin || [180, 130, 100];
  rgb(z[Z_PEAU], peau, peau);
  const t = L.tenue;
  rgb(z[Z_HAUT], t ? (t.moment === 'competition' && L.jersey ? L.jersey : t.haut) : L.jersey, [200, 40, 50]);
  rgb(z[Z_BAS], t ? t.bas : L.shorts, [30, 30, 40]);
  rgb(z[Z_CHAUSSURES], t ? t.chaussures : L.shoe, [240, 240, 240]);
  rgb(z[Z_CHEVEUX], L.hairCol, [20, 16, 14]);
  T.sansCheveux.value = SANS_CHEVEUX.has(L.hair) ? 1 : 0;
  const dose = DOSAGE[(L.origine as Origine)] || DOSAGE[origineDe('', peau)];
  racine.traverse((o: any) => {
    if (!o.morphTargetInfluences || !o.morphTargetDictionary) return;
    for (const [nom, i] of Object.entries(o.morphTargetDictionary as Record<string, number>)) o.morphTargetInfluences[i] = dose[nom] || 0;
  });
}

/**
 * Donner a chaque maillage de `racine` (un clone du fichier) la matiere des zones, puis la teindre.
 * Rend les reglages de cette matiere : `teindre` les change ensuite sans recompiler.
 */
export function habiller(racine: THREE.Object3D, look: any): Teinte {
  const T: Teinte = { teintes: { value: Array.from({ length: 6 }, () => new THREE.Color(1, 1, 1)) }, sansCheveux: { value: 0 } };
  // le coureur Rocketbox : une matiere neuve par zone, que teindreLeCoureur colore (le logo garde sa texture)
  racine.traverse((o: any) => {
    if (!o.isMesh || !String(o.material?.name || '').startsWith('Coureur_')) return;
    const z = o.material.name.replace('Coureur_', '');
    const mat = new THREE.MeshStandardMaterial({ roughness: z === 'peau' ? 0.55 : 0.7, metalness: z === 'clous' ? 0.9 : 0, side: THREE.DoubleSide,
      ...(z === 'tripo' ? { map: o.material.map, normalMap: o.material.normalMap ?? null } : {}),
      ...(z === 'logo' ? { map: o.material.map, transparent: true, alphaTest: 0.3, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 } : {}),
      // les vetements poses sur le corps passent devant lui (sinon la peau perce a l'encolure dans l'apercu)
      ...(VETEMENTS.has(z) ? { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 } : {}) });
    // et s'ecartent de 6 mm de la peau : le corps traversait le debardeur a l'encolure (points de peau)
    if (VETEMENTS.has(z)) mat.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += objectNormal * 0.006;'); };
    (T.zones ||= []).push([z, mat]);
    mat.name = o.material.name; o.material = mat; o.frustumCulled = false; o.castShadow = true;
    if (z === 'tripo') T.tripo = tenueTripo(racine, mat);
  });
  if (T.zones) { teindre(T, racine, look); return T; }
  racine.traverse((o: any) => {
    if (!o.isMesh) return;
    const g = o.geometry as THREE.BufferGeometry;
    if (!g.getAttribute('zone')) {
      const uv1 = g.getAttribute('uv1');
      const z = new Float32Array(g.getAttribute('position').count);
      if (uv1) for (let i = 0; i < z.length; i++) z[i] = uv1.getX(i);
      g.setAttribute('zone', new THREE.BufferAttribute(z, 1));
    }
    o.frustumCulled = false; o.castShadow = true;
    const mat = new THREE.MeshStandardMaterial({ map: (o.material && o.material.map) || null, alphaTest: 0.5, roughness: 0.7, metalness: 0 });
    mat.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, T);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float zone;\nvarying float vZone;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvZone = zone;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 teintes[6];\nuniform float sansCheveux;\nvarying float vZone;')
        .replace('#include <map_fragment>', `#include <map_fragment>
        int zi = int(vZone + 0.5);
        if (zi == ${Z_CHEVEUX} && sansCheveux > 0.5) discard;
        diffuseColor.rgb *= teintes[zi];`);
    };
    o.material = mat;
  });
  teindre(T, racine, look);
  return T;
}

// LA TENUE DES CORPS TRIPO PREND LES COULEURS DU COUREUR (deplace de course-3d/corps.ts le 14/11 : l'avatar, la
// carriere et la ville portent les memes corps). Leur texture porte une tenue GRISE (debardeur ou brassiere,
// cuissard) : entre les genoux et les epaules, ce qui est gris est du tissu, ce qui est colore est de la peau. Le gris
// garde ses ombres et prend la couleur du maillot au-dessus de la taille, celle du short en dessous. La hauteur est
// lue au REPOS (avant le squelette), pour que la limite ne bouge pas avec la foulee. Les couleurs sont des uniformes :
// un meme corps se reteint a chaque dessin (vedette-3d.ts) par reglerTenueTripo.
// LE VISAGE DU JOUEUR dans ce shader (game/visage) : il n'entre que dans la matiere du corps qui porte une photo. Tous les
// autres, et tout le monde quand MON VISAGE est coupe, gardent le shader d'avant (une texture de moins par corps).
const VISAGE_DECL = VISAGE_PHOTO ? '\nuniform sampler2D uVisage, uVisForme; uniform float uVisForce, uVisPermis; uniform vec4 uVisCadre, uVisCote, uVisPoil; uniform vec3 uPeau, uPeauRef; float partVisage = 0.0;\nfloat alea(vec3 p) { p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }\nfloat grain(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(alea(i), alea(i + vec3(1, 0, 0)), f.x), mix(alea(i + vec3(0, 1, 0)), alea(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(alea(i + vec3(0, 0, 1)), alea(i + vec3(1, 0, 1)), f.x), mix(alea(i + vec3(0, 1, 1)), alea(i + vec3(1, 1, 1)), f.x), f.y), f.z); }' : '';
// LA TETE PREND LES PROPORTIONS DE LA PHOTO (23/12, l'auteur : « le visage se melange a celui de l'asset ») : le devant de la
// tete, au repos, se deplace de quelques millimetres (visage/fondre.ts, formeDe). La photo se lit a la place d'avant.
const VISAGE_FORME = VISAGE_PHOTO ? `
if (uVisForce * uVisPermis > 0.5) {
  vec2 qf = (vec2(uVisCadre.x - position.z, uVisCadre.y - position.y) * uVisCadre.zw - 0.5) * uVisCote.z + 0.5;
  vec2 df = (texture2D(uVisForme, clamp(qf, 0.0, 1.0)).rg * 255.0 - 128.0) / 127.0 * uVisCote.w * smoothstep(uVisCote.x - 0.035, uVisCote.x + 0.03, position.x);
  transformed.z -= df.x; transformed.y -= df.y;
}` : '';
const VISAGE_DECL_S = VISAGE_PHOTO ? '\nuniform sampler2D uVisForme; uniform float uVisForce, uVisPermis; uniform vec4 uVisCadre, uVisCote;' : '';
const VISAGE_RELIEF = VISAGE_PHOTO ? 'vec3 sansRelief = normal;\n#include <normal_fragment_maps>\nnormal = normalize(mix(normal, sansRelief, 0.66 * partVisage));' : '#include <normal_fragment_maps>';
const VISAGE_GLSL = VISAGE_PHOTO ? `  if (uVisForce * uVisPermis > 0.5) {
    // LE VISAGE DU JOUEUR : sa peau va vers celle de la photo (ce qui a la teinte de la peau du corps : ni tissu, ni
    // cheveux noirs, ni chaussures), puis la photo, vue de face, sur le devant de la tete.
    vec3 r = c / max(uPeauRef, vec3(0.004)); float l = (r.x + r.y + r.z) / 3.0;
    // (une peau qui fonce : la racine des cheveux aussi, plus orangee que le reste, sinon elle y laisse un filet clair)
    float fonce = 0.55 * (1.0 - smoothstep(0.35, 0.9, uPeau.y));
    float peau = (1.0 - masque) * smoothstep(0.10 - 0.15 * fonce, 0.32 - 0.42 * fonce, l) * (1.0 - smoothstep(2.4, 3.4, l)) * (1.0 - smoothstep(0.30 + fonce, 0.62 + fonce, length(r / max(l, 0.001) - 1.0)));
    c *= mix(vec3(1.0), uPeau, peau);
    vec2 q = vec2(uVisCadre.x - vRepos.z, uVisCadre.y - vRepos.y) * uVisCadre.zw;
    // de face, la photo ; sur la joue et sous la machoire, son prolongement, lu en flou (de cote, ses points s'etireraient
    // en raies), jusqu'a l'oreille et au cou. De cote, seule la peau du corps le recoit : ni ses cheveux, ni une boucle.
    float face = smoothstep(0.12, 0.42, vReposN.x), sol = uVisCadre.y - 1.0 / uVisCadre.w;
    vec4 photo = texture2D(uVisage, clamp(q, 0.004, 0.996), 4.0 * (1.0 - face));
    // (une barbe prolongee n'est pas un aplat : le grain des poils, qui s'efface de loin)
    vec3 g = vRepos * vec3(900.0, 420.0, 900.0); float net = 1.0 - smoothstep(0.35, 1.1, length(fwidth(g)));
    if (uVisForce > 1.05 && net > 0.0) photo.rgb *= exp((grain(g) - 0.5) * 1.5 * net * (uVisForce - 1.0) * (1.0 - face) * (1.0 - smoothstep(0.35, 0.75, dot(photo.rgb, vec3(0.333)) / max(dot(uPeau * uPeauRef, vec3(0.333)), 0.001))));
    partVisage = photo.a * smoothstep(uVisCote.x - 0.004, uVisCote.x + mix(0.026, 0.010, uVisCote.y), vRepos.x) * smoothstep(sol - 0.004, sol + 0.009, vRepos.y) * mix(max(peau, uVisCote.y), 1.0, face);
    c = mix(c, photo.rgb, partVisage);
    // (sous une barbe en volume, visage/barbe.ts, le fond est celui des poils, pas la peau)
    if (uVisPoil.w > 0.5) {
      float touffu = smoothstep(0.12, 0.62, texture2D(uVisForme, clamp((q - 0.5) * uVisCote.z + 0.5, 0.0, 1.0)).b) * smoothstep(uVisCote.x - 0.004, uVisCote.x + 0.014, vRepos.x);
      c = mix(c, uVisPoil.rgb, 0.88 * touffu); partVisage = max(partVisage, touffu);
    }
  }
` : '';
export type TenueTripo = Record<string, { value: any }>;
/** Le nom du corps que porte ce look (pro-nia, pro-lucas...). */
export const corpsDuLook = (look: any) => cheminDe(look).slice('modeles/premium/'.length, -4);
const textesVrac: Record<string, THREE.Texture> = {};
const VIDE = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
VIDE.needsUpdate = true;
const matieres = new WeakMap<TenueTripo, THREE.Material>(), avecVisage = new WeakSet<TenueTripo>();
/** Cette matiere va porter une photo : son shader est refait, une fois, avec de quoi la dessiner. */
export function preparerAuVisage(U: TenueTripo) {
  const m = matieres.get(U);
  if (VISAGE_PHOTO && m && !avecVisage.has(U)) { avecVisage.add(U); m.needsUpdate = true; }
}
export function tenueTripo(copie: THREE.Object3D, m: THREE.MeshStandardMaterial): TenueTripo {
  // LE TISSU EST SUR LE TRONC ET LES CUISSES : les bras, les mains, la tete et les cheveux (une queue de cheval dans le
  // dos, une main sombre le long de la hanche) ne se teignent pas. Part des os du tronc dans chaque sommet, une fois par
  // geometrie (les copies d'un meme corps la partagent).
  copie.traverse((o: any) => {
    if (!o.isSkinnedMesh || o.material !== m || o.geometry.getAttribute('tronc')) return;
    const si = o.geometry.getAttribute('skinIndex'), sw = o.geometry.getAttribute('skinWeight');
    const duTronc = o.skeleton.bones.map((b: THREE.Bone) => /^(pelvis|spine_|thigh_|clavicle_)/.test(b.name));
    const civil = new Float32Array(si.count*4);
    // Les manches et jambes suivent les poids du squelette, jamais la position des mains en mouvement.
    const zones = o.skeleton.bones.map((b:THREE.Bone) => /^upperarm_/.test(b.name)?0:/^lowerarm_/.test(b.name)?1:/^calf_/.test(b.name)?2:/^(foot_|ball_|toe_)/.test(b.name)?3:-1);
    for(let i=0;i<si.count;i++)for(let k=0;k<4;k++){
      const zone=zones[si.getComponent(i,k)];
      if(zone>=0)civil[i*4+zone]+=sw.getComponent(i,k);
    }
    o.geometry.setAttribute('civil',new THREE.BufferAttribute(civil,4));
    const t = new Float32Array(si.count);
    for (let i = 0; i < si.count; i++) for (let k = 0; k < 4; k++) if (duTronc[si.getComponent(i, k)]) t[i] += sw.getComponent(i, k);
    o.geometry.setAttribute('tronc', new THREE.BufferAttribute(t, 1));
  });
  const U: TenueTripo = {
    uCivil:{value:0}, uManche:{value:0}, uPantalon:{value:0}, uChaussure:{value:new THREE.Color()},
    uMaillot: { value: new THREE.Color() }, uBas: { value: new THREE.Color() }, uBib: { value: new THREE.Vector3() },
    uTaille: { value: 0.96 }, uDecal: { value: 0 }, uVrac: { value: 0 },
    uDossard: { value: VIDE }, uVracFace: { value: VIDE }, uVracDos: { value: VIDE },
    // LE VISAGE DU JOUEUR (22/12, game/visage) : sa photo vue de face, son cadre sur la tete, et la teinte de sa peau
    uVisage: { value: VIDE }, uVisForme: { value: VIDE }, uVisForce: { value: 0 }, uVisCote: { value: new THREE.Vector4() }, uVisPoil: { value: new THREE.Vector4() }, uVisPermis: PERMIS, uVisCadre: { value: new THREE.Vector4(0, 0, 1, 1) },
    uPeau: { value: new THREE.Vector3(1, 1, 1) }, uPeauRef: { value: new THREE.Vector3(1, 1, 1) }, uVisVoulu: { value: '' },
  };
  matieres.set(U, m);
  const porteurs: any[] = []; copie.traverse((o: any) => { if (o.isSkinnedMesh && o.material === m) porteurs.push(o); }); PORTEURS.set(U, porteurs);
  const avant = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    avant.call(m, sh, r);
    const photo = avecVisage.has(U);
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float tronc; attribute vec4 civil; varying vec4 vCivil; uniform float uCivil, uPantalon, uManche; varying vec3 vRepos, vReposN; varying float vTronc;' + (photo ? VISAGE_DECL_S : ''))
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRepos = position; vReposN = normal; vTronc = tronc; vCivil=civil; transformed+=objectNormal*uCivil*(0.012*tronc+0.009*(civil.x+civil.y*uManche+civil.z*uPantalon));' + (photo ? VISAGE_FORME : ''));
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vRepos, vReposN; varying float vTronc; varying vec4 vCivil; uniform vec3 uChaussure; uniform float uCivil, uPantalon, uManche; uniform vec3 uMaillot, uBas, uBib; uniform float uVrac, uTaille, uDecal; uniform sampler2D uDossard, uVracFace, uVracDos;' + (photo ? VISAGE_DECL : ''))
      .replace('#include <map_fragment>', `#include <map_fragment>
{
  // (le masque du tissu est dans l'alpha de la texture — tripo-vers-jeu.mjs ; sans alpha, rien n'est teint)
  float masque = 1.0 - smoothstep(0.15, 0.85, diffuseColor.a); diffuseColor.a = 1.0;
  vec3 c = diffuseColor.rgb; float hi = max(c.r, max(c.g, c.b));
${photo ? VISAGE_GLSL : ''}  float tissu = masque * smoothstep(0.50, 0.56, vRepos.y) * (1.0 - smoothstep(1.44, 1.50, vRepos.y)) * smoothstep(0.35, 0.6, vTronc);
  float haut = step(uTaille, vRepos.y), devant = step(0.0, vReposN.x);
  vec3 teinte = mix(uBas, uMaillot, haut);
  if (uCivil > .5) {
    float manches = vCivil.x + vCivil.y*uManche;
    float pantalon = vCivil.z*uPantalon;
    float tronc = vTronc * smoothstep(.5,.57,vRepos.y);
    tissu = smoothstep(.32,.68,tronc+manches+pantalon+vCivil.w);
    teinte = mix(teinte,uMaillot,smoothstep(.22,.62,manches));
    teinte = mix(teinte,uChaussure,smoothstep(.24,.71,vCivil.w));
    hi = .126 + .034 * smoothstep(.02,.45,hi);
  }
  if (uVrac > 0.5 && haut > 0.5) {
    vec2 q = vec2(0.19 + (vRepos.z + 0.20) / 0.40 * 0.62, 0.109 + uDecal + (1.46 - vRepos.y) / 0.50 * 0.806);
    q = clamp(q, vec2(0.02, 0.11), vec2(0.98, 0.91));
    teinte = devant > 0.5 ? texture2D(uVracFace, vec2(q.x, 1.0 - q.y)).rgb : texture2D(uVracDos, vec2(1.0 - q.x, 1.0 - q.y)).rgb;
  }
  vec3 couleur = teinte * clamp(hi / 0.16, 0.55, 1.25);
  // LA CEINTURE DU SHORT (08/12, « le short est colle par la texture ») : une bande de 3 cm plus sombre sous la taille,
  // pour que le bas se lise comme une piece a part et non comme une peinture sur la peau
  float ceinture = smoothstep(uTaille - 0.035, uTaille - 0.028, vRepos.y) * (1.0 - smoothstep(uTaille - 0.004, uTaille, vRepos.y));
  couleur *= 1.0 - 0.35 * ceinture * (1.0 - haut);
  // (dossardDe ecrit en miroir : on le relit a l'envers devant)
  diffuseColor.rgb = mix(c, couleur, tissu);
  // LE DOSSARD est epingle : il couvre le tissu comme la peau (le ventre des femmes, sous la brassiere), sur le tronc
  vec2 d = vec2(vRepos.z / uBib.z + 0.5, (uBib.x + uBib.y - vRepos.y) / uBib.y);
  if (abs(vReposN.x) > 0.35 && all(greaterThan(d, vec2(0.0))) && all(lessThan(d, vec2(1.0))))
    diffuseColor.rgb = mix(diffuseColor.rgb, texture2D(uDossard, vec2(devant > 0.5 ? 1.0 - d.x : d.x, d.y)).rgb * clamp(hi / 0.16, 0.8, 1.1), smoothstep(0.35, 0.6, vTronc));
}`)
      // (le relief du corps est celui de son visage a lui : sous la photo, il n'en reste que le tiers)
      .replace('#include <normal_fragment_maps>', photo ? VISAGE_RELIEF : '#include <normal_fragment_maps>');
  };
  // (les uniformes branches ici ne sont pas sur le materiau : la liberation de la memoire les y trouve, course-3d/memoire.ts)
  m.userData.uniforms = U;
  m.customProgramCacheKey = () => (avecVisage.has(U) ? 'tenue-tripo-visage' : 'tenue-tripo');
  m.needsUpdate = true;
  return U;
}
/** Les couleurs de la tenue, le maillot du club, le dossard (null : pas de dossard). */
export function reglerTenueTripo(U: TenueTripo, maillot: THREE.Color, bas: THREE.Color, femme: boolean, vrac: boolean, dossard: THREE.Texture | null) {
  // LE MAILLOT DU CLUB : la face et le dos dessines par l'auteur, poses a plat sur le torse (repere de repos : y la
  // hauteur, z la largeur, le devant vers +x). Le dessin va de l'ourlet (0,96 m) au haut des epaules (1,46 m).
  if (vrac) for (const n of ['vrac-face.jpg', 'vrac-dos.jpg']) if (!textesVrac[n]) {
    const t = new THREE.TextureLoader().load(((import.meta as any).env?.BASE_URL || '/') + 'modeles/maillots/' + n);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; textesVrac[n] = t;
  }
  U.uMaillot.value.copy(maillot); U.uBas.value.copy(bas);
  // (un bas presque de la couleur du maillot faisait une combinaison : il prend alors un ton nettement plus sombre)
  if (Math.abs(maillot.r - bas.r) + Math.abs(maillot.g - bas.g) + Math.abs(maillot.b - bas.b) < 0.25) U.uBas.value.copy(maillot).multiplyScalar(0.3);
  // LE DOSSARD, devant et dans le dos : sur le debardeur des hommes, sur le ventre des femmes (epingle sous la brassiere).
  // Sans dossard, son cadre part hors du corps (bas a 10 m).
  if (dossard) U.uBib.value.set(...((femme ? [1.04, 0.14, 0.175] : [1.03, 0.16, 0.20]) as [number, number, number]));   // (bas, hauteur, largeur — metres)
  else U.uBib.value.set(10, 0.1, 0.1);
  U.uDossard.value = dossard || VIDE;
  U.uTaille.value = femme ? 1.10 : 0.96;   // (la ceinture du cuissard des femmes monte plus haut que l'ourlet du debardeur ; entre brassiere et cuissard, la peau)
  // (la brassiere ne montre que le haut du dessin : il remonte de 6 cm, pour que le logo et la bande verte y tiennent)
  U.uDecal.value = femme ? -0.094 : 0;
  U.uVrac.value = vrac ? 1 : 0;
  U.uVracFace.value = vrac ? textesVrac['vrac-face.jpg'] : VIDE; U.uVracDos.value = vrac ? textesVrac['vrac-dos.jpg'] : VIDE;
}
/** Le visage du joueur sur son corps (game/visage) ; rien sur les autres, dont le look n'en porte pas. */
export const poserLeVisageDu = (U: TenueTripo, look: any) => {
  if (!VISAGE_PHOTO) return;
  if (look?.visage && visageOuvert()) preparerAuVisage(U);
  poserLeVisage(U, look, look?.visage ? corpsDuLook(look) : '', VIDE);
};
