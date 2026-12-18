import { useEffect, useRef } from 'react';
import { SprinterApp } from './engine';
import theme from '@/assets/championnat/tribunes-france.mp3?url';

// Les deux passages de 12,8 s du 60 m en salle (boucle puis montée).
// La version courte évite de décoder toute la course avant le spectacle.
export function useMusiqueTribunes(active: boolean, son: boolean, ouverture: number | null, maintenant: number) {
  const boucle = useRef<Promise<AudioBuffer> | null>(null);
  const piste = useRef<{ source: AudioBufferSourceNode; gain: GainNode } | null>(null);
  const avant = ouverture == null ? Infinity : ouverture - maintenant;
  const attente = active && son && avant > 0;
  const approche = attente && avant <= 10000;
  const fin = useRef(ouverture);
  fin.current = ouverture;

  // Le moteur lance normalement le menu au premier toucher, même un vote.
  // Le spectateur choisit le son indépendamment du réglage du joueur.
  useEffect(() => {
    if (!active) return;
    const { G, Audio_ } = SprinterApp;
    const precedent = G.silenceMenu;
    G.silenceMenu = true;
    Audio_.stop();
    return () => { G.silenceMenu = precedent; };
  }, [active]);

  useEffect(() => {
    if (!attente) return;
    const { ctx, sortie } = SprinterApp.Audio_ as { ctx: AudioContext; sortie: GainNode };
    if (!ctx || !sortie) return;
    let annule = false;
    boucle.current ??= fetch(theme).then(async r => {
      if (!r.ok) throw Error('Musique des tribunes indisponible');
      return ctx.decodeAudioData(await r.arrayBuffer());
    });
    boucle.current.then(buffer => {
      if (annule || (fin.current != null && fin.current - Date.now() < 2000)) return;
      const source = ctx.createBufferSource(), gain = ctx.createGain();
      source.buffer = buffer;
      source.loop = true;
      source.loopEnd = Math.min(buffer.duration, 25.6);
      source.connect(gain).connect(sortie);
      gain.gain.setValueAtTime(0, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.20, ctx.currentTime + 0.35);
      source.onended = () => { source.disconnect(); gain.disconnect(); };
      source.start();
      piste.current = { source, gain };
      if (fin.current != null && fin.current - Date.now() < 12000) fondre(gain, fin.current);
    }).catch(() => { boucle.current = null; });
    return () => {
      annule = true;
      const p = piste.current;
      if (!p) return;
      piste.current = null;
      const t = ctx.currentTime, niveau = p.gain.gain;
      const valeur = niveau.value;
      niveau.cancelScheduledValues(t);
      niveau.setValueAtTime(valeur, t);
      niveau.linearRampToValueAtTime(0, t + 0.08);
      p.source.stop(t + 0.09);
    };
  }, [attente]);

  // La date serveur peut être recalée. Ne jamais relancer le morceau à chaque recalage.
  useEffect(() => {
    if (approche && ouverture != null && piste.current) fondre(piste.current.gain, ouverture);
  }, [approche, ouverture]);
}

function fondre(gain: GainNode, ouverture: number) {
  const t = gain.context.currentTime;
  const fin = t + (ouverture - Date.now()) / 1000 - 0.25;
  const debut = Math.max(t + 0.35, fin - 1.8);
  gain.gain.cancelScheduledValues(debut);
  gain.gain.setValueAtTime(0.20, debut);
  gain.gain.linearRampToValueAtTime(0, Math.max(debut, fin));
}
