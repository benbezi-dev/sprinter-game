import { concours, entrer, jouer, quitter, echeance } from './concours-sauts.js';

// Un objet par code et par canal. La feuille et les échéances survivent à
// l'hibernation. Aucune adresse d'appareil ne circule entre les joueurs.
export class SalleSauts {
  constructor(ctx) {
    this.ctx = ctx;
    ctx.blockConcurrencyWhile(async () => { this.s = await ctx.storage.get('feuille'); });
  }

  async fetch(request) {
    const q = new URL(request.url).searchParams;
    // Une salle qui attend encore des joueurs ? Lu par /direct/invitations,
    // sans s'y connecter : une invitation n'est proposee que si la salle
    // l'accueillerait (15/12/2026, l'invitation en direct de Jumper).
    if (q.get('etat') === '1') {
      const s = this.s;
      return Response.json({ ouverte: !!s && s.phase === 'salon' && s.joueurs.length > 0
        && s.joueurs.length < s.places });
    }
    const maintenant = Date.now();
    const [client, ws] = Object.values(new WebSocketPair());
    const refuser = erreur => {
      ws.accept();
      ws.send(JSON.stringify({ erreur }));
      ws.close(4001, erreur);
      return new Response(null, { status: 101, webSocket: client });
    };
    if (q.get('creer') === '1') {
      if (this.s) return refuser('plein');
      this.s = concours(q.get('code'), q.get('epreuve'), Number(q.get('places')), q.get('tournoi') === '1', maintenant,
        q.get('canal') === 'test');
    }
    const s = this.s;
    if (!s || s.phase === 'ferme') return refuser('introuvable');
    const j = entrer(s, q.get('nom'));
    if (!j) return refuser(s.phase === 'salon' ? 'plein' : 'commence');
    // La reconnexion reprend les marques déjà jugées, jamais une seconde place.
    for (const ancien of this.ctx.getWebSockets(j.id)) {
      ancien.serializeAttachment(null);
      ancien.close(4002, 'remplace');
    }
    this.ctx.acceptWebSocket(ws, [j.id]);
    ws.serializeAttachment(j.id);
    await this.publier();
    return new Response(null, { status: 101, webSocket: client });
  }

  async publier() {
    const s = this.s;
    if (!s.joueurs.length || s.phase === 'ferme') {
      this.s = null;
      await Promise.all([this.ctx.storage.delete('feuille'), this.ctx.storage.deleteAlarm()]);
      for (const ws of this.ctx.getWebSockets()) ws.close(4003, 'fin');
      return;
    }
    const limite = Math.min(s.limite, ...s.joueurs.map(j => j.absent || Infinity));
    await Promise.all([this.ctx.storage.put('feuille', s), this.ctx.storage.setAlarm(limite)]);
    for (const ws of this.ctx.getWebSockets()) this.envoyer(ws);
  }

  envoyer(ws) {
    const moi = ws.deserializeAttachment();
    if (this.s && moi && ws.readyState === 1) {
      ws.send(JSON.stringify({ salle: this.s, moi, heure: Date.now() }));
    }
  }

  async webSocketMessage(ws, message) {
    if (typeof message !== 'string' || message.length > 256) return;
    const s = this.s;
    const id = ws.deserializeAttachment();
    const j = s?.joueurs.find(x => x.id === id);
    if (!j) return;
    let m;
    try { m = JSON.parse(message); } catch { return; }
    if (!m) return;
    if (m.t === 'quitter') {
      ws.serializeAttachment(null);
      ws.close(1000);
      quitter(s, j, Date.now());
    } else if (!jouer(s, j, m, Date.now())) {
      this.envoyer(ws);
      return;
    }
    await this.publier();
  }

  async webSocketClose(ws) {
    const id = ws.deserializeAttachment();
    const j = this.s?.joueurs.find(x => x.id === id);
    if (!j || j.place !== null) return;
    j.absent = Date.now() + 30000;
    j.pret = false;
    await this.publier();
  }

  webSocketError(ws) { return this.webSocketClose(ws); }

  async alarm() {
    if (!this.s) return;
    echeance(this.s, Date.now());
    await this.publier();
  }
}
