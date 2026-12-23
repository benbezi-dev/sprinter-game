/* LES INTERRUPTEURS DU JEU (23/12/2026, l'auteur, pour MON VISAGE : « cache cette option pour que je puisse la
   desactiver a n'importe quel moment »).

     GET  /interrupteurs                      ce que le jeu lit au lancement et a chaque retour dans la page
     POST /interrupteurs { nom, position }    change une position ; cle d'administration

   Trois positions : `personne` (coupe partout), `test` (versions de test seulement), `tous` (ouvert au public).
   Une seule verite pour les deux canaux : la base de PRODUCTION. La route repond donc avant l'aiguillage du canal
   (index.js), sans quoi la version de test lirait la sienne. */
export const POSITIONS = ['personne', 'test', 'tous'];
export const INTERRUPTEURS = { visage: 'test' };   // la position tant que rien n'a ete choisi

const pret = new WeakSet();
async function table(db) {
  if (pret.has(db)) return;
  await db.prepare(`CREATE TABLE IF NOT EXISTS interrupteurs (
    nom TEXT PRIMARY KEY, position TEXT NOT NULL, change_le INTEGER NOT NULL)`).run();
  pret.add(db);
}

/** { visage: { position, change_le } }. Une base muette rejette : le jeu garde alors la derniere position connue. */
export async function lireInterrupteurs(db) {
  await table(db);
  const { results } = await db.prepare('SELECT nom, position, change_le FROM interrupteurs').all();
  const r = {};
  for (const [nom, defaut] of Object.entries(INTERRUPTEURS)) {
    const l = (results || []).find((x) => x.nom === nom && POSITIONS.includes(x.position));
    r[nom] = { position: l ? l.position : defaut, change_le: l ? l.change_le : null };
  }
  return r;
}

/** false : nom ou position inconnus, rien n'est ecrit. */
export async function poserInterrupteur(db, nom, position, maintenant) {
  if (!Object.hasOwn(INTERRUPTEURS, nom) || !POSITIONS.includes(position)) return false;
  await table(db);
  await db.prepare(`INSERT INTO interrupteurs (nom, position, change_le) VALUES (?, ?, ?)
    ON CONFLICT (nom) DO UPDATE SET position = excluded.position, change_le = excluded.change_le`)
    .bind(nom, position, maintenant).run();
  return true;
}
