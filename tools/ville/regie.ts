import { Ville } from '../../src/game/athlete/ville';
import { nouvelAthlete } from '../../src/game/athlete/regles';
import { lookDe, apparenceDe } from '../../src/game/athlete/apparence';
import { SUPPORTS } from '../../src/game/athlete/rolival';
import { visuelsValides, type Visuels } from '../../src/game/athlete/affichage-ville';
if (!import.meta.env.DEV || location.hostname !== '127.0.0.1') throw Error('Aperçu réservé au serveur local');
const $ = (id: string) => document.getElementById(id)!;
const select = $('support') as HTMLSelectElement,
  visite = $('visite') as HTMLSelectElement;
const etat = (s: string) => ($('etat').textContent = s);
const vues: Record<string, [string, number, number, number, number]> = {
  appartement: ['Appartement · Résidence des Rives', 467.4, -459.8, 461.7, -465.45],
  jardin: ['Jardin sportif · Piste', -75.32, -175.5, -46.4, -190],
  mairie: ['Mairie · Rue Grande', 421, -110, 411, -124],
  astrolabe: ['Place de l’Astrolabe', -111, 73, -116, 69.8],
  eure: ['Passerelle sur l’Eure', 751, -286, 798, -321],
  complexe: ['Parc des sports · Vue depuis la ville', -1031, 142, -1030.5, 165],
  gradins: ['Tribune depuis la piste', -1016.47, 142.95, -1030.5, 165],
  piste: ['Parc des sports Bernard Amsalem', -997, 139, -1029, 159],
  stade: ['Stade couvert Jesse Owens', -1050, 88, -1080, 66],
  piscine: ['Piscine Alice Milliat', 300, -92, 294, -84],
  gare: ['Gare de Val-de-Reuil', 950, -383, 968, -391],
  theatre: ['Théâtre de l’Arsenal', 519, -21, 550, -3],
  porche: ['Passage sous la dalle', -170, -46, -181, -41],
  depart: ['Route de Louviers', -155, -48, -155, -33],
};
const noms = { abribus: 'Abribus', panneau: 'Panneau', facade: 'Façade' };
for (const [id, [titre]] of Object.entries(vues)) visite.add(new Option(titre, id));
for (const [type, nom] of Object.entries(noms)) {
  const groupe = document.createElement('optgroup');
  groupe.label = nom;
  for (const s of SUPPORTS.filter((s) => s.type === type)) groupe.append(new Option(s.nom, s.id));
  select.append(groupe);
}
let maquette: Visuels = {},
  pret = false;
try {
  maquette = visuelsValides(JSON.parse(sessionStorage.getItem('sprinter.maquette.vdr') || '{}'));
} catch {}
function memoriser() {
  try {
    sessionStorage.setItem('sprinter.maquette.vdr', JSON.stringify(maquette));
    return true;
  } catch {
    etat('Stockage de cet onglet plein. Exporte ta maquette pour la conserver.');
    return false;
  }
}
$('jouer').onclick = () => {
  if (memoriser()) location.href = './apercu.html?maquette=1';
};
const courant = () => SUPPORTS.find((s) => s.id === select.value)!;
function appliquer() {
  ville.affichage?.afficher(maquette);
  $('nombre').textContent = Object.keys(maquette).length + ' sur ' + SUPPORTS.length;
}
let panorama: ReturnType<typeof setInterval> | undefined;
function situer() {
  const s = courant(),
    v = vues[visite.value];
  $('format').textContent =
    noms[s.type] +
    ' · ' +
    { abribus: '800 × 1 200', panneau: '1 600 × 900', facade: '1 600 × 400' }[s.type] +
    ' px conseillés';
  $('type').textContent = v ? 'VAL-DE-REUIL' : noms[s.type].toUpperCase() + '   /   ' + s.id.toUpperCase();
  $('nom').textContent = v ? v[0] : s.nom;
  if (!pret) return;
  if (panorama !== undefined) {
    clearInterval(panorama);
    panorama = undefined;
    ville.pause(false);
  }
  if (v && visite.value === 'complexe') {
    ville.reperer(v[1],v[2],v[3],v[4]);
    ville.pause(true);
    const vue = () => { if (!document.hidden) ville.panoramaParc(.19); };
    vue();
    panorama = setInterval(vue, 250);
    return;
  }
  if (v) {
    ville.reperer(v[1], v[2], v[3], v[4], ['appartement', 'mairie', 'piscine', 'theatre'].includes(visite.value) ? 0.98 : 0.42);
    return;
  }
  const d = s.type === 'facade' ? 6 : s.type === 'abribus' ? 1.9 : 3.3;
  const lateral = s.type === 'abribus' ? 1.1 : 2;
  ville.reperer(
    s.x + Math.sin(s.angle) * d + Math.cos(s.angle) * lateral,
    s.z + Math.cos(s.angle) * d - Math.sin(s.angle) * lateral,
    s.x,
    s.z,
    s.type === 'facade' ? 0.93 : 0.25,
  );
}
select.value = 'louviers';
const params = new URLSearchParams(location.search);
if (SUPPORTS.some((s) => s.id === params.get('support'))) select.value = params.get('support')!;
if (Object.prototype.hasOwnProperty.call(vues, params.get('lieu') || '')) visite.value = params.get('lieu')!;
const ville = new Ville($('ville'), {
  look: lookDe(apparenceDe(nouvelAthlete('Alex', 'aisee', 'polyvalent', null)), true),
  depart: null,
  regieLocale: true,
  adulte: true,
  nom: (l) => l === 'maison' ? 'Ton appart' : l,
  surLieu: () => {},
  surPret() {
    pret = true;
    ville.heure(14 * 60);
    appliquer();
    situer();
    etat('Aperçu local · aucun visuel publié.');
  },
  surErreur: () => etat('La vue 3D n’a pas pu démarrer.'),
});
select.onchange = () => {
  visite.value = '';
  situer();
};
visite.onchange = situer;
$('plein').onclick = () => {
  const large = document.body.classList.toggle('large');
  $('plein').textContent = large ? 'Atelier' : 'Vue large';
  window.dispatchEvent(new Event('resize'));
};
$('efface').onclick = () => {
  delete maquette[select.value];
  visite.value = '';
  appliquer();
  situer();
  etat('Affiche Sprinter rétablie.');
  memoriser();
};
const fichier = $('visuel') as HTMLInputElement;
fichier.onchange = async () => {
  const file = fichier.files?.[0],
    s = courant();
  fichier.value = '';
  if (!file) return;
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 15000000) {
    etat('Choisis une image PNG, JPG ou WebP de moins de 15 Mo.');
    return;
  }
  try {
    const img = await createImageBitmap(file);
    const cv = document.createElement('canvas');
    cv.width = s.type === 'abribus' ? 800 : 1600;
    cv.height = Math.round((cv.width * s.hauteur) / s.largeur);
    const c = cv.getContext('2d')!,
      k = Math.min(cv.width / img.width, cv.height / img.height);
    c.fillStyle = '#0d1924';
    c.fillRect(0, 0, cv.width, cv.height);
    c.drawImage(img, (cv.width - img.width * k) / 2, (cv.height - img.height * k) / 2, img.width * k, img.height * k);
    img.close();
    const v = cv.toDataURL('image/jpeg', 0.88);
    if (v.length >= 1500000) throw Error();
    maquette[s.id] = v;
    visite.value = '';
    select.value = s.id;
    appliquer();
    situer();
    etat('Maquette modifiée. Exporte-la pour la conserver.');
    memoriser();
  } catch {
    etat('Image illisible ou trop volumineuse.');
  }
};
$('export').onclick = () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(maquette)], { type: 'application/json' }));
  a.download = 'affichage-ville.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
};
const ouvrir = $('import') as HTMLInputElement;
ouvrir.onchange = async () => {
  const file = ouvrir.files?.[0];
  ouvrir.value = '';
  if (!file) return;
  try {
    if (file.size > 34000000) throw Error();
    const v = JSON.parse(await file.text()),
      obj = visuelsValides(v);
    if (!v || typeof v !== 'object' || Array.isArray(v) || Object.keys(v).length !== Object.keys(obj).length)
      throw Error();
    maquette = obj;
    appliquer();
    visite.value = '';
    select.value = Object.keys(obj)[0] || SUPPORTS[0].id;
    situer();
    etat('Maquette ouverte en local.');
    memoriser();
  } catch {
    etat('Fichier invalide. La maquette actuelle est conservée.');
  }
};
situer();
