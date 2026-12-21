// Meme ordre dans le programme, en salle et dans le rejeu, meme apres un changement de phase.
export function ordreDesCouloirs(edition, phase, course) {
  // France 60 m, 20/12 : Lab1 complete la premiere demie au couloir libre.
  // Les sept couloirs deja annonces et les rangs de duel ne changent pas.
  const ajout = edition === '8FSNUVQP' && phase === 'demies' && course === 1;
  const rang = p => ajout && p.name_key === 'lab1' ? Number.MAX_SAFE_INTEGER : (p.rang_duel || 99);
  return (a, b) => rang(a) - rang(b);
}
