import React, { useState } from 'react';
import { Check, Copy, MessageCircle, MessageSquare, Share2 } from 'lucide-react';
import { SprinterApp } from '@/game/engine';
import { adressePublique } from '@/game/canal';
import { copierTexte, defierUnAmi, smsUrl, whatsappUrl } from '@/game/challenge';
import { toast } from '@/hooks/use-toast';
import type { DefiFantome } from '@/game/sauts-classement';

/**
 * L'ENVOI D'UN FANTOME DE JUMPER : le code, DEFIER UN AMI, WhatsApp, SMS,
 * copier le code ou le lien. Partage par le CODE DU DEFI (FantomeSaut) et par
 * la fin d'un concours (FantomeConcours). A part, et leger : la fin d'un
 * concours et le menu n'ont pas a charger la page du defi pour s'en servir.
 */

const metres = (cm: number) => cm ? (cm / 100).toFixed(2).replace('.', SprinterApp.N.getLang() === 'fr' ? ',' : '.') + ' m' : '–';

/** Le lien qui ouvre Jumper sur ce fantome (sauts-partie, codeFantomeUrl). */
const lienDuFantome = (code: string) => `${adressePublique()}?fantome=${code}&src=share`;

/** Le message envoye avec le code : la marque, l'epreuve, 1 ou 3 sauts, le lien. */
export const messageFantome = (defi: DefiFantome) => SprinterApp.N.t('sf_message', {
  m: metres(defi.cible), e: SprinterApp.N.t('disc_' + defi.epreuve).toLowerCase(),
  n: SprinterApp.N.t(defi.format === 1 ? 'sf_n_un' : 'sf_n_trois'), url: lienDuFantome(defi.code),
});

/** L'envoi, comme a la fin d'un one shot de Sprinter (OneShotEndScreen). */
export function Envoi({ defi }: { defi: DefiFantome }) {
  const { N } = SprinterApp;
  const [copie, setCopie] = useState<'code' | 'lien' | null>(null);
  const message = messageFantome(defi);
  const partager = async () => {
    const issue = await defierUnAmi(message);
    if (issue === 'copie') toast({ title: N.t('defi_ami_copie_titre'), description: N.t('defi_ami_copie_texte') });
    else if (issue === 'echec') toast({ title: N.t('defi_ami_echec_titre'), description: N.t('defi_ami_echec_texte', { c: defi.code }) });
  };
  const copier = async (quoi: 'code' | 'lien') => {
    const ok = await copierTexte(quoi === 'code' ? defi.code : lienDuFantome(defi.code));
    if (!ok) { window.prompt(N.t('challenge_copy_code'), defi.code); return; }
    setCopie(quoi); setTimeout(() => setCopie(null), 1800);
  };
  return <div className="flex flex-col items-center gap-2">
    <div className="font-mono font-black text-3xl md:text-4xl tracking-[0.35em] text-primary pl-[0.35em] select-text">{defi.code}</div>
    <span className="text-[10px] md:text-xs font-bold tracking-widest text-muted-foreground mt-1">{N.t('share_send')}</span>
    <button onClick={partager}
      className="w-full max-w-xs px-4 py-3 rounded-xl font-black tracking-wide text-sm md:text-base text-background bg-primary hover:bg-primary/90 transition-colors flex items-center justify-center gap-2 shadow-lg shadow-primary/20">
      <Share2 className="w-4 h-4" />{N.t('challenge_make')}
    </button>
    <div className="flex flex-wrap gap-2 justify-center">
      <a href={whatsappUrl(message)} target="_blank" rel="noopener noreferrer"
        className="px-4 py-2 rounded-xl font-bold tracking-wide text-[10px] md:text-xs text-background hover:opacity-90 transition-opacity flex items-center gap-2"
        style={{ backgroundColor: '#25D366' }}>
        <MessageCircle className="w-3.5 h-3.5" />{N.t('share_whatsapp')}
      </a>
      <a href={smsUrl(message)}
        className="px-4 py-2 rounded-xl font-bold tracking-wide text-[10px] md:text-xs text-background hover:opacity-90 transition-opacity flex items-center gap-2"
        style={{ backgroundColor: '#4FC3F7' }}>
        <MessageSquare className="w-3.5 h-3.5" />{N.t('share_sms')}
      </a>
    </div>
    <div className="flex flex-wrap gap-x-5 gap-y-1 justify-center pt-1">
      <button onClick={() => copier('code')}
        className="text-[10px] md:text-xs font-bold tracking-widest text-muted-foreground hover:text-primary transition-colors flex items-center gap-1.5">
        {copie === 'code' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
        {copie === 'code' ? N.t('code_copied') : N.t('challenge_copy_code')}
      </button>
      <button onClick={() => copier('lien')}
        className="text-[10px] md:text-xs font-bold tracking-widest text-muted-foreground hover:text-primary transition-colors flex items-center gap-1.5">
        {copie === 'lien' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
        {copie === 'lien' ? N.t('challenge_copied') : N.t('challenge_copy')}
      </button>
    </div>
  </div>;
}
