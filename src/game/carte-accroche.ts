/* ===========================================================================
   L'ACCROCHE DE LA CARTE « RÉSULTATS » : CE QUE LA COURSE A RACONTÉ.

   La carte ne regardait qu'un nombre, l'ecart entre les deux premiers, et un
   seuil fixe de 0,15 s. Sur 60 m, ou un ecart de 0,15 s est deja net, presque
   toutes les courses sortaient « Sans appel » — y compris celles ou la
   qualification s'etait jouee a quelques centiemes derriere (19/12, l'auteur :
   « si c'est une course serree, c'est pas sans appel »).

   Ici on lit TOUTE la course :
     - l'ecart 1er-2e, rapporte au chrono du vainqueur (0,10 s ne pese pas
       pareil en 6,8 s et en 21 s) ;
     - la bataille pour la derniere place qualificative (series, demies) ;
     - la bataille pour le podium (finale) ;
     - le peloton : quatre coureurs dans un mouchoir ;
     - le faux depart.
   Le titre dit l'histoire la plus forte ; la phrase en dessous ajoute la
   seconde quand il y en a une (un vainqueur seul devant ET une qualification
   arrachee derriere).

   Ce module ne dessine rien et n'importe rien : il se teste dans node
   (tools/carte-accroche-test.mjs).
=========================================================================== */

export type Morceau = { t: string; b?: boolean };
export type Couru = { nom: string; ms: number };

export type Accroche = {
  /** La cle de l'histoire retenue, pour les tests et le journal. */
  cle: string;
  /** Le surtitre rouge, apres « RÉSULTATS · ». */
  sur: string;
  /** Les deux lignes du titre (la seconde en or). */
  l1: string;
  l2: string;
  /** La phrase sous le titre, en morceaux gras / maigres. */
  morceaux: Morceau[];
};

/* LES SEUILS, en part du chrono du vainqueur (60 m en 7 s : 0,7 % = 49 ms). */
export const SEUIL = {
  /** Sous 10 ms, le chronometre seul tranche : c'est une photo-finish. */
  millieme: 10,
  poitrine: 0.007,
  coude: 0.015,
  nette: 0.025,
  solitaire: 0.05,
  /** Quatre coureurs dans ce rapport du chrono : un mouchoir. */
  mouchoir: 0.02,
};

/** L'ecart ecrit : au millieme sous le dixieme, au centieme au-dela. */
export const ecartTxt = (ms: number, fr: boolean) => {
  const s = (Math.abs(ms) / 1000).toFixed(Math.abs(ms) < 100 ? 3 : 2);
  return fr ? s.replace('.', ',') : s;
};
const chronoTxt = (ms: number, fr: boolean) => {
  const s = (ms / 1000).toFixed(3);
  return fr ? s.replace('.', ',') : s;
};

type Entree = {
  phase: string;
  /** Les arrivants, du plus rapide au plus lent. */
  arr: Couru[];
  /** Places directes (0 en finale). */
  directs: number;
  /** Combien de faux departs, de forfaits. */
  fauxDeparts: number;
  forfaits: number;
};

export function lireLaCourse(e: Entree, fr: boolean): Accroche {
  const { phase, arr, directs } = e;
  const finale = phase === 'finale';
  const [p1, p2] = arr;
  const t = p1 ? p1.ms : 0;
  const ec = p1 && p2 ? p2.ms - p1.ms : null;
  const part = (ms: number) => (t > 0 ? ms / t : 0);

  // La bataille de la qualification : dernier qualifie contre premier elimine.
  const qDernier = directs && arr.length > directs ? arr[directs - 1] : null;
  const qPremier = directs && arr.length > directs ? arr[directs] : null;
  const dq = qDernier && qPremier ? qPremier.ms - qDernier.ms : null;
  // La bataille du podium, en finale.
  const bronze = finale && arr.length > 3 ? arr[2] : null;
  const quatre = finale && arr.length > 3 ? arr[3] : null;
  const dp = bronze && quatre ? quatre.ms - bronze.ms : null;
  // Le peloton : les quatre premiers.
  const etal = arr.length >= 4 ? arr[3].ms - arr[0].ms : null;

  const serre = (d: number | null, s: number) => d != null && (d < SEUIL.millieme || part(d) < s);
  const auMillieme = (d: number | null) => d != null && d < SEUIL.millieme;

  // --- L'HISTOIRE, de la plus forte a la plus banale.
  type H = { cle: string; sur: [string, string]; titre: [string, string, string, string] };
  const H = (cle: string, surFr: string, surEn: string, a: string, b: string, c: string, d: string): H =>
    ({ cle, sur: [surFr, surEn], titre: [a, b, c, d] });
  let h: H;
  if (!p1 || ec == null) {
    h = H('verdict', 'VERDICT', 'VERDICT', 'La ligne', 'a parlé', 'The line', 'has spoken');
  } else if (ec === 0) {
    h = H('ex-aequo', 'EX ÆQUO', 'DEAD HEAT', 'Même', 'chrono', 'Dead', 'heat');
  } else if (auMillieme(ec)) {
    h = H('photo', 'PHOTO-FINISH', 'PHOTO FINISH', 'Au millième', 'près', 'By a', 'thousandth');
  } else if (!finale && auMillieme(dq)) {
    h = H('qualif-millieme', 'QUALIFICATION AU MILLIÈME', 'QUALIFYING BY A THOUSANDTH', 'Ticket', 'au millième', 'Through by', 'a thousandth');
  } else if (part(ec) < SEUIL.poitrine) {
    h = H('poitrine', 'UNE POITRINE D\'ÉCART', 'BY A CHEST', 'À la', 'poitrine', 'On the', 'dip');
  } else if (e.fauxDeparts) {
    h = H('faux-depart', 'FAUX DÉPART · CARTON ROUGE', 'FALSE START · RED CARD', 'Un départ', 'de trop', 'One start', 'too many');
  } else if (etal != null && part(etal) < SEUIL.mouchoir) {
    h = H('mouchoir', 'COURSE SERRÉE', 'BLANKET FINISH', 'Dans un', 'mouchoir', 'Blanket', 'finish');
  } else if (!finale && serre(dq, SEUIL.poitrine) && part(ec) < SEUIL.nette) {
    h = H('qualif-arrachee', 'QUALIFICATION ARRACHÉE', 'SQUEAKING THROUGH', 'Ticket', 'arraché', 'Ticket', 'snatched');
  } else if (part(ec) >= SEUIL.solitaire) {
    h = H('solitaire', 'CAVALIER SEUL', 'RUNAWAY WIN', 'En', 'solitaire', 'Gone', 'clear');
  } else if (part(ec) >= SEUIL.nette) {
    h = H('domination', 'DOMINATION', 'DOMINATION', 'Sans', 'appel', 'No', 'contest');
  } else if (part(ec) >= SEUIL.coude) {
    h = H('nette', 'VICTOIRE NETTE', 'CLEAR WIN', 'Course', 'maîtrisée', 'Race', 'controlled');
  } else {
    h = H('coude', 'DUEL SERRÉ', 'NECK AND NECK', 'Coude', 'à coude', 'Neck and', 'neck');
  }

  // En finale, le titre reste « Champion de France » : l'histoire passe dans
  // le surtitre, et la bataille du podium peut la prendre si l'or est net.
  let sur = fr ? h.sur[0] : h.sur[1];
  if (finale) {
    const S: Record<string, [string, string]> = {
      'verdict': ['LA FINALE', 'THE FINAL'],
      'ex-aequo': ['EX ÆQUO POUR L\'OR', 'DEAD HEAT FOR GOLD'],
      'photo': ['SACRÉ AU MILLIÈME', 'CROWNED BY A THOUSANDTH'],
      'poitrine': ['SACRÉ À LA POITRINE', 'CROWNED ON THE DIP'],
      'faux-depart': ['FAUX DÉPART EN FINALE', 'FALSE START IN THE FINAL'],
      'mouchoir': ['FINALE DANS UN MOUCHOIR', 'BLANKET FINISH'],
      'solitaire': ['SACRE EN SOLITAIRE', 'RUNAWAY TITLE'],
      'domination': ['SACRE SANS APPEL', 'UNCONTESTED TITLE'],
      'nette': ['SACRE MAÎTRISÉ', 'TITLE IN CONTROL'],
      'coude': ['TITRE AU COUDE À COUDE', 'NECK AND NECK FOR GOLD'],
    };
    let k = h.cle;
    if (['solitaire', 'domination', 'nette', 'coude'].includes(k) && serre(dp, SEUIL.poitrine)) {
      k = auMillieme(dp) ? 'podium-millieme' : 'podium';
      S['podium-millieme'] = ['PODIUM AU MILLIÈME', 'PODIUM BY A THOUSANDTH'];
      S['podium'] = ['PODIUM ARRACHÉ', 'PODIUM SNATCHED'];
      h.cle = k;
    }
    sur = (S[k] || S.verdict)[fr ? 0 : 1];
  }

  // --- LA PHRASE.
  const m: Morceau[] = [];
  if (p1) {
    if (ec === 0 && p2) {
      m.push({ t: p1.nom, b: true }, { t: fr ? ' et ' : ' and ' }, { t: p2.nom, b: true },
             { t: fr ? ' finissent dans le même millième, en ' : ' share the same thousandth, in ' },
             { t: chronoTxt(p1.ms, fr), b: true }, { t: '.' });
    } else {
      m.push({ t: p1.nom, b: true },
             { t: finale ? (fr ? ' est sacré en ' : ' is crowned in ') : (fr ? ' gagne en ' : ' wins in ') },
             { t: chronoTxt(p1.ms, fr), b: true });
      if (p2 && ec != null) {
        const large = part(ec) >= SEUIL.nette;
        const fin = serre(ec, SEUIL.poitrine);
        m.push({ t: large ? (fr ? ', avec ' : ', ') : fin ? (fr ? ', pour ' : ', just ') : ', ' },
               { t: `${ecartTxt(ec, fr)} s`, b: true },
               { t: large ? (fr ? ' d\'avance sur ' : ' clear of ') : (fr ? ' devant ' : ' ahead of ') },
               { t: p2.nom, b: true }, { t: '.' });
      } else m.push({ t: '.' });
    }
  }
  if (h.cle === 'mouchoir' && etal != null) {
    m.push({ t: fr ? ' Les 4 premiers tiennent en ' : ' The top 4 are covered by ' },
           { t: `${ecartTxt(etal, fr)} s`, b: true }, { t: '.' });
  }
  if (directs && arr.length >= directs) {
    m.push({ t: fr
      ? ` Les ${directs} premiers passent ${phase === 'series' ? 'en demi-finale' : 'en finale'}.`
      : ` The top ${directs} go through to the ${phase === 'series' ? 'semi-final' : 'final'}.` });
  }
  // La seconde histoire : la place qui s'est jouee derriere.
  if (!finale && qDernier && qPremier && dq != null && serre(dq, SEUIL.coude)) {
    const arrache = serre(dq, SEUIL.poitrine);
    m.push({ t: ' ' }, { t: qDernier.nom, b: true },
           { t: fr ? (arrache ? ' arrache la dernière place qualificative pour ' : ' prend la dernière place qualificative pour ')
                   : (arrache ? ' snatches the last qualifying spot by ' : ' takes the last qualifying spot by ') },
           { t: `${ecartTxt(dq, fr)} s`, b: true }, { t: fr ? ' devant ' : ' ahead of ' },
           { t: qPremier.nom, b: true }, { t: '.' });
  }
  if (finale && bronze && quatre && dp != null && serre(dp, SEUIL.coude)) {
    m.push({ t: ' ' }, { t: bronze.nom, b: true },
           { t: fr ? ' prend le bronze pour ' : ' takes bronze by ' },
           { t: `${ecartTxt(dp, fr)} s`, b: true }, { t: fr ? ' devant ' : ' ahead of ' },
           { t: quatre.nom, b: true }, { t: '.' });
  }
  if (e.fauxDeparts) m.push({ t: ' ' }, { t: fr ? `${e.fauxDeparts} faux départ${e.fauxDeparts > 1 ? 's' : ''}` : `${e.fauxDeparts} false start${e.fauxDeparts > 1 ? 's' : ''}`, b: true }, { t: '.' });
  if (e.forfaits) m.push({ t: ' ' }, { t: fr ? `${e.forfaits} absent${e.forfaits > 1 ? 's' : ''}` : `${e.forfaits} no-show${e.forfaits > 1 ? 's' : ''}`, b: true }, { t: fr ? ' à l\'appel.' : ' at the call.' });

  return { cle: h.cle, sur, l1: fr ? h.titre[0] : h.titre[2], l2: fr ? h.titre[1] : h.titre[3], morceaux: m };
}
