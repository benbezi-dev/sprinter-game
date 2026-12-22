// Plusieurs lectures, une seule requete au compteur de Cloudflare (22/12/2026).
//
// Le plan gratuit arrete un appel du Worker a sa 50e requete D1. /stats en
// faisait plus de soixante, l'une apres l'autre : au-dela de la 50e, chaque
// bloc echouait en silence et le tableau affichait « en attente du
// deploiement » alors que tout etait deploye. Or un `db.batch()` compte pour
// UNE requete, quel que soit le nombre d'instructions qu'il porte.
//
// `grouper(db)` rend une base qui s'emploie comme l'autre, mais qui rassemble
// en un lot tout ce qui est demande dans le meme tour. Il faut donc lancer les
// blocs ENSEMBLE (Promise.all) : l'un apres l'autre, il n'y a rien a grouper.
//
// A creer a chaque appel, jamais a partager : une file commune a deux appels
// ferait attendre l'un sur les entrees-sorties de l'autre, ce que Workers
// interdit.

export function grouper(db) {
  let file = [];

  // Un lot est atomique : une instruction fautive annule tout, sans dire
  // laquelle. On coupe alors en deux jusqu'a l'isoler, pour que les autres
  // repondent quand meme.
  const envoyer = async lot => {
    let resultats;
    try {
      resultats = await db.batch(lot.map(x => x.requete));
    } catch (e) {
      if (lot.length === 1) { lot[0].refuser(e); return; }
      const m = lot.length >> 1;
      await envoyer(lot.slice(0, m));
      await envoyer(lot.slice(m));
      return;
    }
    lot.forEach((x, i) => x.rendre(resultats[i]));
  };

  const demander = requete => new Promise((rendre, refuser) => {
    file.push({ requete, rendre, refuser });
    if (file.length === 1) {
      setTimeout(() => { const lot = file; file = []; envoyer(lot); }, 0);
    }
  });

  const habiller = requete => ({
    bind: (...v) => habiller(requete.bind(...v)),
    all: () => demander(requete),
    run: () => demander(requete),
    first: async () => (await demander(requete)).results?.[0] ?? null,
  });

  return { prepare: sql => habiller(db.prepare(sql)) };
}
