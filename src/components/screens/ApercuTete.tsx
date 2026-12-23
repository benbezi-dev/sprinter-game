// LA TETE DU COUREUR EN GRAND (22/12/2026, MON VISAGE) : le vrai corps, la vraie matiere (athlete/corps-gens.ts), cadre
// sur le visage. Elle se balance doucement, et tourne sous le doigt. Son moteur 3D nait avec l'ecran et meurt avec lui.
import React, { useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { SprinterI18N } from '@/game/engine';
import * as THREE from 'three';
import { chargeurGLTF, brancherKTX2 } from '@/game/chargeur-gltf';
import { habiller, cheminDe, corpsDuLook, preparerAuVisage, type TenueTripo } from '@/game/athlete/corps-gens';
import { poseDe } from '@/game/visage/texture';
import { liberer, mettre, type Pose } from '@/game/visage/poser';
import type { Fiche } from '@/game/visage/etat';

type Moteur = { R: THREE.WebGLRenderer; scene: THREE.Scene; cam: THREE.PerspectiveCamera; corps: THREE.Object3D | null; U: TenueTripo | null; nom: string; tete: number; vues: Set<THREE.Texture>; pose: Pose | null };
const VIDE = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);

const jeter = (o: THREE.Object3D) => o.traverse((x: any) => {
  if (!x.isMesh) return;
  x.geometry.dispose(); x.skeleton?.dispose?.();
  for (const m of [].concat(x.material) as any[]) { m.map?.dispose(); m.normalMap?.dispose(); m.dispose(); }
});

const retenir = (m: Moteur) => {
  for (const u of Object.values(m.U || {}) as any[]) if (u?.value?.isTexture) m.vues.add(u.value);
  m.corps?.traverse((o: any) => { if (o.name === 'barbe') for (const u of Object.values(o.material.userData.uniforms) as any[]) m.vues.add(u.value); });
};

const ESSAIS = [900, 2500, 6000];   // (un corps qui n'arrive pas est redemande, puis on le dit)

export function ApercuTete({ look, fiche }: { look: any; fiche: Pick<Fiche, 'photo' | 'pts'> | null }) {
  const cadre = useRef<HTMLDivElement>(null), mot = useRef<Moteur | null>(null);
  const angle = useRef({ pose: 0, main: 0, touche: -1e9 });
  const [etat, setEtat] = useState<'attente' | 'vu' | 'panne'>('attente');
  const nom = corpsDuLook(look), chemin = cheminDe(look);

  useEffect(() => {
    const el = cadre.current; if (!el) return;
    let R: THREE.WebGLRenderer;
    try { R = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch { setEtat('panne'); return; }
    R.outputColorSpace = THREE.SRGBColorSpace; R.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); brancherKTX2(R);
    R.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;touch-action:none'; el.append(R.domElement);
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(15, 1, 0.1, 12);
    scene.add(new THREE.HemisphereLight(0xffffff, 0xa8a095, 2.1));
    const s = new THREE.DirectionalLight(0xffffff, 1.7); s.position.set(3, 2.2, 1.2); scene.add(s);
    const m: Moteur = { R, scene, cam, corps: null, U: null, nom: '', tete: 1.52, vues: new Set(), pose: null }; mot.current = m;
    const taille = () => { const l = Math.max(1, el.clientWidth), h = Math.max(1, el.clientHeight); R.setSize(l, h, false); cam.aspect = l / h; cam.updateProjectionMatrix(); };
    const ro = new ResizeObserver(taille); ro.observe(el); taille();
    let id = 0;
    const tic = (t: number) => {
      id = requestAnimationFrame(tic);
      if (!m.corps || document.hidden) return;
      const a = angle.current, seul = Math.min(1, Math.max(0, (t - a.touche - 1500) / 1200));
      a.main *= 1 - 0.03 * seul; a.pose = Math.sin(t / 1500) * 0.55 * seul;
      const b = a.main + a.pose, d = Math.max(1.36, 1.3 / Math.max(0.45, cam.aspect));
      cam.position.set(Math.cos(b) * d, m.tete + 0.02, Math.sin(b) * d); cam.lookAt(0, m.tete - 0.015, 0);
      R.render(scene, cam);
    };
    id = requestAnimationFrame(tic);
    let x0: number | null = null;
    const bas = (e: PointerEvent) => { x0 = e.clientX; R.domElement.setPointerCapture?.(e.pointerId); };
    const bouge = (e: PointerEvent) => { if (x0 === null) return; const a = angle.current; if (performance.now() - a.touche > 1500) a.main += a.pose; a.main += (e.clientX - x0) / 120; a.touche = performance.now(); x0 = e.clientX; };
    const haut = () => { x0 = null; };
    R.domElement.addEventListener('pointerdown', bas); R.domElement.addEventListener('pointermove', bouge);
    R.domElement.addEventListener('pointerup', haut); R.domElement.addEventListener('pointercancel', haut);
    return () => {
      cancelAnimationFrame(id); ro.disconnect(); mot.current = null;
      retenir(m); if (m.corps) jeter(m.corps);
      // (les textures communes au jeu aussi : chacune retient ce moteur tant qu'elle n'est pas liberee ; le jeu recharge la sienne)
      m.vues.forEach((t) => t.dispose());
      R.dispose(); R.forceContextLoss(); R.domElement.remove();
    };
  }, []);

  // le corps, puis la photo dessus : un choix fait pendant un chargement annule le precedent
  useEffect(() => {
    let vivant = true, reprise: ReturnType<typeof setTimeout> | undefined; const m = mot.current; if (!m) return;
    const poser = async () => {
      const deja = m.nom === nom && m.corps;
      const [g, p] = await Promise.all([deja ? null : chargeurGLTF().loadAsync(((import.meta as any).env?.BASE_URL || '/') + chemin), fiche ? poseDe(fiche, nom, () => vivant, 768) : null]);
      if (!vivant || mot.current !== m) { liberer(p); if (g) jeter(g.scene); return; }
      const ancienne = m.pose;
      if (g) {
        const T = habiller(g.scene, { ...look, visage: 0 }), b = new THREE.Box3(), v = new THREE.Vector3();
        g.scene.traverse((o: any) => { if (o.name === 'head') { g.scene.updateMatrixWorld(true); b.expandByPoint(o.getWorldPosition(v)); } });
        if (m.corps) { m.scene.remove(m.corps); jeter(m.corps); }
        m.scene.add(g.scene); m.corps = g.scene; m.U = T.tripo || null; m.nom = nom; retenir(m);
        if (!b.isEmpty()) m.tete = b.max.y + 0.1;
      }
      const U = m.U; if (!U) throw new Error('matiere');
      if (p) {
        preparerAuVisage(U);
        m.tete = (p.cadre[2] + p.cadre[3]) / 2 + 0.02;
      }
      mettre(U, p, VIDE); m.pose = p; liberer(ancienne);
      setEtat('vu');
    };
    const essayer = (n: number) => poser().catch((e) => {
      console.warn('apercu du visage', e);
      if (!vivant) return;
      if (n < ESSAIS.length) reprise = setTimeout(() => essayer(n + 1), ESSAIS[n]); else setEtat('panne');
    });
    void essayer(0);
    return () => { vivant = false; clearTimeout(reprise); };
  }, [nom, chemin, fiche]);

  return (
    <>
      <div ref={cadre} className="absolute inset-0 transition-opacity duration-300" style={{ opacity: etat === 'vu' ? 1 : 0 }} aria-hidden />
      {etat !== 'vu' && (
        <span className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm font-bold text-[#14213A] pointer-events-none">
          {etat === 'attente' ? <Loader2 className="w-8 h-8 animate-spin" />
            : (fiche ? ['L’aperçu ne s’affiche pas ici. Ta photo, elle, est bien prise.', 'The preview cannot be shown here. Your photo is fine, though.']
                     : ['L’aperçu ne s’affiche pas ici.', 'The preview cannot be shown here.'])[SprinterI18N.index()]}
        </span>
      )}
    </>
  );
}
