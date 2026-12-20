import React from 'react';
import { morceauxTchat } from '../../../worker/src/tchat-liens.js';

export function TexteTchat({ texte }: { texte: string }) {
  // Montrer l'adresse effectivement ouverte, y compris le domaine normalisé.
  return <>{morceauxTchat(texte).map((partie, i) => partie.href
    ? <a key={i} href={partie.href} target="_blank" rel="noopener noreferrer nofollow ugc"
         dir="ltr" className="text-[#75d6ff] underline underline-offset-2 [overflow-wrap:anywhere] select-text"
         onClick={e => e.stopPropagation()}>{partie.href}</a>
    : partie.texte)}</>;
}
