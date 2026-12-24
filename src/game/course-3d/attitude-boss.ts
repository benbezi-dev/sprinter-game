// Sur les corps Meshy riggés Mixamo, les clavicules portent aussi les bras.
// On déplace le pivot de chaque épaule sans imposer ce mouvement à la main.
// Toutes les rotations sont additives sur la pose fraîche de cette image.
import { Euler, Quaternion, Vector3 } from 'three';
import type { Modele } from '../vedette-3d';

const rad = Math.PI / 180;
const angles = new Euler();
const delta = new Quaternion();
const inverse = new Quaternion();

// Les 15 GLB regardent vers +X, le haut est +Y et la droite du coureur +Z.
// Convertir les axes anatomiques dans la base propre à chaque os au repos.
// Appliqué après la rotation animée, ce delta suit le corps même en plein vol.
function tourner(m: Modele, nom: string, roulis: number, lacet: number, cabre: number, poids: number, bras?: string) {
  const os = m.os.get(nom);
  const repos = os && m.repos.get(os);
  if (!os || !repos) return;
  delta.setFromEuler(angles.set(roulis * poids, lacet * poids, cabre * poids, 'YXZ'));
  delta.premultiply(inverse.copy(repos).invert()).multiply(repos);
  os.quaternion.multiply(delta);
  if (bras) {
    // Conserver l'orientation de l'humérus et le pli du coude. Sans compensation,
    // hausser l'épaule de 12° déporterait le poing d'une quinzaine de cm.
    const humerus = m.os.get(bras);
    if (humerus?.parent === os) humerus.quaternion.premultiply(delta.invert());
  }
}

function doux(x: number) {
  x = Math.min(1, Math.max(0, x));
  return x * x * (3 - 2 * x);
}

// Angle minimal du bras par rapport à la verticale du thorax, gauche puis droite.
// Les épaules de Jayden et Kerem donnent une carrure plus large que celles de
// Sora et Oliver. L'écart entre les deux bras accompagne la pose dominante.
const ouverture: Record<string, [number, number]> = {
  crabe: [18, 16], reverence: [12, 13], dancehall: [16, 19], zeybek: [19, 18],
  enxaneta: [14, 17], atlas: [17, 15], legwork: [19, 16], dandy: [13, 17],
  liberte: [18, 20], montre: [15, 12], descente: [16, 18], nuage: [20, 17],
  fil: [15, 18], soleil: [18, 16], astre: [19, 20],
};
const direction = new Vector3(), axe = new Vector3();
const base = new Quaternion();

function ouvrirBras(m: Modele, cote: 'l' | 'r', minimum: number, poids: number) {
  const bras = m.os.get('upperarm_' + cote), coude = m.os.get('lowerarm_' + cote);
  const clavicule = m.os.get('clavicle_' + cote), thorax = m.os.get('spine_03');
  const repos = thorax && m.repos.get(thorax);
  if (!bras || !coude || !clavicule || !repos || poids <= 0) return;
  // Mesurer le segment épaule-coude après le clip et le mouvement de clavicule.
  // Une ouverture déjà suffisante ou un bras levé ne reçoit aucune correction.
  base.copy(repos).multiply(clavicule.quaternion);
  direction.copy(coude.position).normalize().applyQuaternion(bras.quaternion).applyQuaternion(base);
  const signe = cote === 'l' ? -1 : 1;
  const angle = Math.atan2(signe * direction.z, -direction.y);
  const manque = Math.min(23 * rad, minimum * rad - angle);
  if (manque <= 0 || direction.y >= -0.24) return;
  const a = -signe * manque * poids * doux((-direction.y - 0.24) / 0.54);
  axe.set(1, 0, 0).applyQuaternion(base.invert());
  bras.quaternion.premultiply(delta.setFromAxisAngle(axe, a));
}

const humerus = new Quaternion(), avantBras = new Quaternion();
const pli = [1.1, 1.28, 0.94];

// Les angles des deux segments sont donnés dans le plan du thorax, même quand
// il plonge. Le coude suit l'humérus et le poignet finit dans l'axe de l'avant-bras.
function deployer(m: Modele, cote: 'l' | 'r', w: number, bras: number, avant: number, projection: number, poing = false, supination = 0) {
  if (w <= 0) return;
  const haut = m.os.get('upperarm_' + cote), bas = m.os.get('lowerarm_' + cote);
  const main = m.os.get('hand_' + cote), clav = m.os.get('clavicle_' + cote), thorax = m.os.get('spine_03');
  if (!haut || !bas || !main || !clav || !thorax) return;
  const sx = cote === 'l' ? rad : -rad;
  base.copy(m.repos.get(thorax)!).multiply(clav.quaternion);
  // La torsion se fait sur l'axe du membre avant son élévation. Répartir le
  // geste entre bras et avant-bras garde le poignet droit et le pouce libre.
  humerus.setFromEuler(angles.set(sx * bras, sx * supination * .4, projection * rad, 'XZY')).multiply(m.repos.get(haut)!);
  avantBras.setFromEuler(angles.set(sx * avant, sx * supination, (projection + 9) * rad, 'XZY')).multiply(m.repos.get(bas)!);
  haut.quaternion.slerp(delta.copy(base).invert().multiply(humerus), w);
  bas.quaternion.slerp(delta.copy(humerus).invert().multiply(avantBras), w);
  main.quaternion.slerp(m.reposLocal.get(main)!, w);
  // Même charnière de phalange que le poing du coureur (vedette-3d.ts).
  const charnieres = (m as Modele & { charnieres?: Map<typeof main, Vector3> }).charnieres;
  for (const os of m.ordre) {
    if (!os.name.endsWith(cote) || !/^(thumb|index|middle|ring|pinky)_/.test(os.name)) continue;
    const repos = m.reposLocal.get(os);
    if (!repos) continue;
    const axePli = poing && charnieres?.get(os);
    if (axePli) {
      const angle = pli[Number(os.name.slice(-4, -2)) - 1];
      os.quaternion.slerp(delta.setFromAxisAngle(axePli, angle).premultiply(repos), w);
    } else os.quaternion.slerp(repos, w);
  }
}

/** Phase en radians par cycle de marche, t en secondes depuis l'entrée effective.
 * Les accents à la ligne restent calés sur les clés de legende/entrees.ts. */
export function appliquerAttitudeBoss(m: Modele, cle: string, t: number, phase: number, marche: number, duree: number) {
  if (!(t > 0 && t < duree)) return;
  const poids = rad * doux(t / 0.22) * doux((duree - t) / 0.35);
  const tenir = (debut: number, haut: number, fin: number, repos: number) =>
    doux((t - debut) / (haut - debut)) * doux((repos - t) / (repos - fin));
  const accent = (temps: number, avant: number, apres: number) => tenir(temps - avant, temps, temps, temps + apres);
  // Pendant les pas dansés, les jambes gardent le rythme du clip mais le haut
  // du corps passe progressivement au rythme des bras de la chorégraphie.
  const danse = cle === 'dancehall' ? tenir(2.1, 2.5, 4.25, 4.55)
    : cle === 'legwork' ? tenir(1.1, 1.42, 3.58, 3.96) : 0;
  marche *= 1 - danse;
  const pas = marche * Math.sin(phase), retour = marche * Math.cos(phase);
  const appui = marche * Math.sin(2 * phase - 0.6);
  // En degrés. Le regard est donné par rapport à l'axe du couloir, en plus du clip.
  // Les deux élévations et avancées sont indépendantes, une avancée négative ouvre le torse.
  let libreG = 1, libreD = 1;
  let gauche = 0, droite = 0, avanceG = 0, avanceD = 0;
  let hanchement = 0, torsion = 0, poitrine = 0;
  let regard = 0, menton = 0, penche = 0;
  switch (cle) {
    case 'crabe': { // Kouassi remonte une pince puis l'autre, tourne la tête avant de pivoter.
      const guet = tenir(0, 0.3, 1.1, 1.5), defi = tenir(6.75, 7.1, 7.55, 7.9);
      // La danse vient d'un vrai danseur : rien ne s'ajoute par-dessus.
      libreG = libreD = 1 - tenir(1.3, 1.65, 6.75, 7.15);
      gauche = 7 * guet + 10 * pas;
      droite = 7 * guet - 10 * pas + 6 * defi;
      avanceG = 5 * retour - 5 * defi;
      avanceD = -5 * retour + 5 * defi;
      hanchement = 5 * retour;
      torsion = 7 * pas + 7 * defi;
      regard = 22 * tenir(0.6, 1, 1.1, 1.5) - 12 * accent(7.35, 0.3, 0.35);
      penche = -6 * pas + 7 * defi;
      break;
    }
    case 'reverence': { // Sora rassemble ses pieds et déplie les mains avant le rei.
      const salut = tenir(3.24, 3.70, 7.18, 7.56);
      libreG = libreD = 1 - salut;
      gauche = -4 * marche + 1.5 * pas - 2 * salut;
      droite = -4 * marche - 1.5 * pas - 2 * salut;
      avanceG = -5 * marche + 2 * retour;
      avanceD = -5 * marche - 2 * retour;
      poitrine = 4 * marche;
      regard = -13 * tenir(1.7, 2.2, 2.58, 3.35);
      menton = -6 * marche;
      if (salut > 0) {
        // Écart des chevilles de 17 à 13,6 cm, semelles parallèles à la piste.
        tourner(m, 'thigh_l', -1.25, 0, 0, poids * salut);
        tourner(m, 'thigh_r', 1.25, 0, 0, poids * salut);
        tourner(m, 'foot_l', 1.25, 0, 0, poids * salut);
        tourner(m, 'foot_r', -1.25, 0, 0, poids * salut);
        for (const os of m.ordre) {
          if (!/^(thumb|index|middle|ring|pinky)_/.test(os.name)) continue;
          const repos = m.reposLocal.get(os);
          if (repos) os.quaternion.slerp(repos, salut);
        }
      }
      break;
    }
    case 'dancehall': { // Damion fait décrire aux épaules des cercles décalés d'un demi-tour.
      const w = t * 4 * Math.PI;
      const haut = 9 * pas + 13 * danse * Math.sin(w);
      const avant = 6 * retour + 7 * danse * Math.cos(w);
      const tape = accent(4.75, 0.14, 0.23) + accent(5.2, 0.14, 0.23);
      libreD = 1 - tenir(4.4, 4.68, 5.5, 5.9);
      gauche = 4 * marche + haut - 4 * tape;
      droite = 4 * marche - haut + 10 * tape;
      avanceG = avant - 4 * tape;
      avanceD = -avant + 6 * tape;
      hanchement = -4 * pas + 4 * danse * Math.cos(w);
      torsion = 6 * retour + 7 * danse * Math.sin(w - 0.5);
      poitrine = 5 * tape;
      menton = 6 * marche - 5 * appui + 6 * danse * Math.cos(w - 0.8) + 10 * tape;
      regard = -21 * tenir(0.6, 1, 1.5, 2.2) + 15 * accent(5.55, 0.3, 0.42);
      break;
    }
    case 'zeybek': { // Kerem ouvre les épaules, rabat une aile et se redresse sur le genou.
      const ailes = tenir(3.2, 3.9, 6.55, 6.9), claque = tenir(4.43, 4.73, 4.81, 5.14);
      // Les deux paumes restent ouvertes, même au moment où la droite frappe.
      if (ailes > 0) for (const os of m.ordre) {
        if (!/^(thumb|index|middle|ring|pinky)_/.test(os.name)) continue;
        const repos = m.reposLocal.get(os);
        if (repos) os.quaternion.slerp(repos, ailes);
      }
      // Seule l'aile droite se rabat sur la cuisse, l'autre reste déployée.
      tourner(m, 'upperarm_r', 75 * claque, 0, 0, poids);
      tourner(m, 'lowerarm_r', 42 * claque, 0, 0, poids);
      libreD = 1 - claque;
      gauche = 5 * pas + 11 * ailes;
      droite = -5 * pas + 11 * ailes - 17 * claque;
      avanceG = -6 * ailes - 4 * marche;
      avanceD = avanceG + 11 * claque;
      poitrine = 6 * marche + 3 * ailes - 8 * claque;
      torsion = 6 * retour - 10 * claque;
      regard = 23 * tenir(1.1, 2.12, 3.15, 3.94) - 18 * accent(4.73, 0.32, 0.46);
      menton = 5 * marche - 10 * claque + 6 * accent(5.85, 0.52, 0.64);
      break;
    }
    case 'enxaneta': { // Marc salue les tribunes à droite, de l'épaule jusqu'au cou.
      // L'aleta se lève par le côté. Au repos, la paume de Marc regarde
      // déjà devant lui. Une demi-rotation vers l'avant la tournait de dos.
      const salut = tenir(3.18, 3.88, 5.36, 5.95);
      const vague = tenir(3.81, 4.07, 5.09, 5.44) * Math.sin((t - 3.81) * 3.2 * Math.PI);
      const guide = tenir(3.02, 3.30, 5.90, 6.17);
      deployer(m, 'r', guide, 16 + 143 * salut, 11 + 171 * salut + 9 * vague, 6 - 4 * salut);
      gauche = 5 * appui + 4 * pas - 3 * salut;
      droite = 5 * appui - 4 * pas + salut * (13 + 3 * Math.sin(t * 3.2 * Math.PI));
      avanceG = -4 * retour;
      avanceD = 4 * retour - 4 * salut;
      hanchement = -5 * salut;
      torsion = -9 * salut;
      regard = -28 * tenir(1.8, 2.72, 4.05, 5.55);
      menton = 5 * marche + 3 * appui + 7 * accent(3.05, 0.23, 0.33);
      penche = -6 * salut;
      break;
    }
    case 'atlas': { // Yassine, poitrine haute, s'incline puis balaie l'horizon.
      const coeur = tenir(3.9, 4.35, 5.15, 5.55), visiere = tenir(5.24, 5.6, 6.6, 7);
      libreD = 1 - tenir(3.85, 4.25, 6.6, 6.98);
      gauche = -5 * marche + 3 * pas - 5 * coeur;
      droite = -5 * marche - 3 * pas + 7 * visiere;
      avanceG = -6 * marche - 5 * coeur;
      avanceD = -6 * marche + 4 * coeur;
      poitrine = 6 * marche + 2 * visiere;
      torsion = 3 * retour - 7 * coeur;
      regard = -21 * tenir(3, 4, 4.95, 5.65) + 18 * accent(6.11, 0.58, 0.72);
      menton = 4 * marche - 7 * accent(4.56, 0.21, 0.36);
      break;
    }
    case 'legwork': { // Chidi renvoie chaque coup de pied dans l'épaule opposée.
      const w = t * 4.4 * Math.PI;
      const contre = 12 * Math.sin(w - 0.42) * danse;
      const ciel = tenir(4.01, 4.45, 4.98, 5.38);
      gauche = 6 * appui - contre + 5 * danse;
      droite = 6 * appui + contre + 5 * danse + 14 * ciel;
      avanceG = -5 * retour + 5 * danse * Math.cos(w);
      avanceD = -avanceG;
      hanchement = 3 * pas + 4 * danse * Math.sin(w) - 5 * ciel;
      torsion = 7 * pas + 8 * danse * Math.cos(w);
      regard = -20 * tenir(0.4, 0.8, 1.3, 1.8) + 15 * accent(3.76, 0.43, 0.35);
      menton = -7 * danse + 5 * danse * Math.sin(w * 0.5) + 9 * ciel;
      break;
    }
    case 'dandy': { // Théo avance une épaule, ajuste son col et inspecte sa pointe droite.
      const col = tenir(4, 4.4, 5.2, 5.6), pointe = tenir(5.25, 5.86, 6.6, 7.1);
      libreG = libreD = 1 - col;
      gauche = 6 * pas + col * (7 + 4 * Math.sin(t * 18));
      droite = 7 * marche - 6 * pas + col * (7 - 4 * Math.sin(t * 18)) - 6 * pointe;
      avanceG = -5 * marche + 4 * retour;
      avanceD = 4 * marche - 4 * retour - 6 * pointe;
      hanchement = 4 * pas + 5 * pointe;
      torsion = 8 * marche + 4 * retour - 17 * pointe;
      regard = -26 * tenir(1.8, 2.6, 3.35, 4.1) - 46 * pointe;
      menton = 10 * marche + 5 * col - 8 * pointe;
      penche = 8 * marche - 8 * col + 11 * pointe;
      break;
    }
    case 'liberte': { // Jayden laisse tomber l'épaule droite puis hisse sa torche.
      const torche = tenir(3.75, 4.28, 5.86, 6.32), vise = tenir(5.97, 6.29, 6.63, 7);
      libreG = 1 - torche;
      // Le bras de la statue, tendu au ciel : la posture 2D repliait l'avant-bras devant son visage.
      deployer(m, 'r', torche, 152, 172, 7, true);
      gauche = 7 * pas + 5 * marche - 3 * torche;
      droite = -7 * pas - 6 * marche + 15 * torche;
      avanceG = -5 * retour - 6 * vise;
      avanceD = 5 * retour - 5 * torche + 5 * vise;
      torsion = 7 * pas - 10 * torche + 11 * vise;
      hanchement = 6 * marche + 4 * retour - 4 * torche;
      menton = 9 * marche - 12 * accent(3.5, 0.3, 0.27) + 5 * torche;
      regard = -29 * tenir(1.3, 2.25, 3.38, 4.32);
      penche = -7 * marche;
      break;
    }
    case 'montre': { // Oliver retient son bras droit, referme sa montre et salue sèchement.
      const lit = tenir(3.7, 4.2, 5.15, 5.3), clic = accent(5.3, 0.14, 0.24);
      const chapeau = tenir(5.6, 6, 6.23, 6.7);
      libreD = 1 - lit - chapeau;
      gauche = 4 * pas - 3 * lit;
      droite = -5 * marche + 5 * lit - 6 * clic + 8 * chapeau;
      avanceG = 4 * retour;
      avanceD = -5 * marche + 5 * lit;
      poitrine = 4 * marche - 4 * lit;
      regard = -14 * lit - 25 * chapeau;
      menton = -3 * marche - 9 * lit + 7 * clic - 8 * accent(6, 0.22, 0.28);
      penche = 6 * lit;
      break;
    }
    case 'descente': { // Hermès incline les ailes en vol et encaisse la réception.
      const vol = tenir(0, 0.24, 0.78, 1.24), choc = accent(1.68, 0.19, 0.34);
      const elan = tenir(2.34, 2.87, 5.24, 5.82);
      // Il plane bras en flèche puis déploie les ailes en deux temps à la victoire.
      const envergure = tenir(2.62, 3.26, 5.18, 5.77);
      const battement = 10 * Math.sin((t - 3.12) * 3.3);
      deployer(m, 'l', vol, 71, 62, 5);
      deployer(m, 'r', vol, 85, 72, 6);
      deployer(m, 'l', envergure, 89 + battement, 105 + battement, 4);
      deployer(m, 'r', envergure, 95 + battement, 111 + battement, 4);
      gauche = 9 * vol + 12 * choc + 6 * elan;
      droite = 2 * vol + 12 * choc + 9 * elan;
      avanceG = avanceD = 4 * choc - 5 * elan;
      hanchement = 12 * vol;
      poitrine = -6 * choc + 4 * elan;
      regard = -22 * vol + 26 * accent(3.62, 0.81, 1.04);
      menton = -8 * choc + 6 * elan;
      break;
    }
    case 'nuage': { // Wukong, regard en coin, se ramasse puis défie l'adversaire.
      const defi = tenir(2.52, 3.1, 5, 5.5), frappe = defi * Math.sin(10 * (t - 2.6));
      const guet = tenir(0.14, 0.66, 1.02, 1.4);
      libreG = libreD = 1 - tenir(1.12, 1.35, 5.14, 5.55);
      // Un poing en garde dès le nuage, puis le même poing armé au-dessus
      // de la tête un instant, avant de rendre la frappe au clip Mixamo.
      const garde = tenir(0, 0.33, 0.94, 1.2);
      const arme = tenir(2.13, 2.64, 2.93, 3.29);
      deployer(m, 'r', garde, 67, 151, 14, true);
      deployer(m, 'r', arme, 94, 174, 13, true);
      deployer(m, 'l', garde + arme, 48, 73, -4);
      gauche = 9 * guet + 6 * defi + 5 * frappe;
      droite = -4 * guet + 6 * defi - 5 * frappe;
      avanceG = -3 * defi + 4 * frappe;
      avanceD = -3 * defi - 4 * frappe;
      torsion = -9 * guet + 5 * frappe;
      regard = -28 * guet + 21 * accent(2.47, 0.56, 0.51);
      menton = -9 * guet + 7 * defi - 5 * frappe;
      penche = -13 * guet + 9 * accent(5.08, 0.4, 0.42);
      break;
    }
    case 'fil': { // Anansi se balance sous ses mains, incline la tête et feint la déférence.
      const fil = tenir(0, 0.27, 2.25, 2.62), ruse = tenir(3, 3.57, 4.45, 4.98);
      const salut = tenir(4.88, 5.26, 5.77, 6.38);
      // Anansi présente sa paume libre à la foule et la rabaisse en s'inclinant.
      const offre = tenir(4.85, 5.31, 5.83, 6.37);
      deployer(m, 'l', offre, 78 - 13 * salut, 109 - 17 * salut, 15);
      libreD = 1 - salut;
      gauche = 7 * fil - 4 * ruse;
      droite = 7 * fil + 9 * ruse;
      avanceG = -6 * ruse;
      avanceD = 4 * salut;
      torsion = 8 * fil * Math.sin(t * 2) + 9 * ruse;
      regard = 23 * fil * Math.sin(t * 2.2) - 24 * ruse;
      penche = 16 * ruse - 9 * salut;
      menton = -10 * fil - 6 * ruse + 8 * salut;
      break;
    }
    case 'soleil': { // Inti passe de la prière au déploiement des bras, suit la lumière des yeux.
      const bas = 1 - doux((t - 1.3) / 1.47), haut = tenir(2.82, 3.87, 6.15, 6.88);
      // Les mains d'Inti sont tournées vers ses cuisses au repos. En
      // s'ouvrant, elles suivent un arc décalé de chaque côté du visage.
      const guide = tenir(2.50, 2.86, 6.86, 7);
      for (const cote of ['l', 'r'] as const) {
        const leve = cote === 'l' ? haut : tenir(2.72, 3.75, 6.09, 6.82);
        const rayon = 5 * accent(cote === 'l' ? 4.46 : 5.42, .65, .71);
        deployer(m, cote, guide, 17 + 97 * leve + rayon, 12 + 132 * leve + rayon,
          16 - 12 * leve, false, 99 * leve);
      }
      gauche = 5 * bas + 13 * haut;
      droite = 5 * bas + 13 * haut + 5 * accent(3.2, 0.49, 0.75);
      avanceG = avanceD = 4 * bas - 7 * haut;
      // Garder le poids au-dessus des appuis quand le clip lève les bras.
      poitrine = -6 * bas - 9 * tenir(2.82, 3.55, 6.15, 6.86);
      regard = -22 * accent(4, 1.27, 1.26) + 17 * accent(5.65, 0.99, 0.91);
      menton = -13 * bas + 14 * accent(3.36, 1.53, 1.4);
      break;
    }
    case 'astre': { // Zénith absorbe l'impact, ouvre le V puis abaisse seulement le menton.
      const plane = 1 - doux((t - 2.27) / 0.54), choc = accent(3, 0.28, 0.47);
      const v = tenir(3.32, 4.06, 5.14, 5.78);
      // Paumes ouvertes et symétriques pendant la descente. Depuis les
      // épaules, les mains montent ensuite en V et s'arrêtent au-dessus du crâne.
      const levitation = tenir(0, 0.4, 2.22, 2.65);
      const monte = doux((t - 3.42) / 0.78);
      for (const cote of ['l', 'r'] as const) {
        deployer(m, cote, levitation, 48, 62, 8);
        deployer(m, cote, v, 84 + 42 * monte, 100 + 41 * monte, 4);
      }
      gauche = -4 * plane + 13 * choc + 11 * v;
      droite = gauche + 6 * accent(3.68, 0.27, 0.37);
      avanceG = avanceD = -5 * plane + 5 * choc - 6 * v;
      poitrine = 4 * plane - 6 * choc + 4 * v;
      torsion = 10 * Math.sin(t * 1.45) * plane - 8 * v;
      regard = -22 * tenir(3.8, 4.57, 5.06, 5.65);
      menton = -11 * plane - 9 * choc + 9 * accent(3.98, 0.53, 0.53) - 15 * accent(4.99, 0.61, 0.56);
      break;
    }
    default: return;
  }
  // Répartir le mouvement sur trois vertèbres et le regard sur le cou et la tête.
  // Soustraire la rotation du thorax au regard évite d'entraîner le visage avec lui.
  tourner(m, 'spine_01', hanchement, torsion, poitrine, poids * 0.2);
  tourner(m, 'spine_02', hanchement, torsion, poitrine, poids * 0.35);
  tourner(m, 'spine_03', hanchement, torsion, poitrine, poids * 0.45);
  tourner(m, 'clavicle_l', gauche, -avanceG, 0, poids, 'upperarm_l');
  tourner(m, 'clavicle_r', -droite, avanceD, 0, poids, 'upperarm_r');
  const [ecartG, ecartD] = ouverture[cle];
  ouvrirBras(m, 'l', ecartG + 2 * pas, libreG * poids / rad);
  ouvrirBras(m, 'r', ecartD - 2 * pas, libreD * poids / rad);
  tourner(m, 'neck_01', penche - hanchement, regard - torsion, menton - poitrine, poids * 0.4);
  tourner(m, 'head', penche - hanchement, regard - torsion, menton - poitrine, poids * 0.6);
}
