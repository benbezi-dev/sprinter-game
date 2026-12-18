// La jauge de force mesure le temps du maintien. La pose en dérive sans modifier la note.
export const ZONE_FORCE = [.82, .97] as const;
export function amorti(u: number) {
  const x = Math.min(1, Math.max(0, u));
  return x*x*(3-2*x);
}

export function noteForce(u: number) {
  if (u > 1 || u < .6) return 0;
  return u >= ZONE_FORCE[0] && u <= ZONE_FORCE[1] ? 1 : .5;
}

// La dernière impulsion compte à l'instant de l'appui. Le score attend que le
// corps ait parcouru les mètres acquis, même pour un appui juste avant le gong.
export function avancerCote(distance: number, cible: number, dt: number) {
  const reste = Math.max(0, cible - distance);
  const pas = Math.min(reste, 11.5*dt, reste * (1-Math.exp(-9*dt)) + 1.6*dt);
  return distance + Math.max(0, pas);
}

// La qualité baisse par paliers en cas de ralentissement durable. Éviter les
// réallocations pendant une brève saccade, un changement d'onglet ou le chargement.
export class QualiteSeance {
  private duree = 0;
  private images = 0;
  private lentes = 0;
  private rapides = 0;
  constructor(readonly max: number, public ratio = max) {}
  image(dt: number) {
    if (dt <= 0 || dt > .25) return this.ratio;
    this.duree += dt;
    this.images++;
    if (this.duree < 1) return this.ratio;
    const fps = this.images / this.duree;
    this.images = this.duree = 0;
    this.lentes = fps < 27 ? this.lentes + 1 : 0;
    this.rapides = fps > 52 ? this.rapides + 1 : 0;
    if (this.lentes >= 2 || this.rapides >= 6) {
      this.ratio = Math.min(this.max, Math.max(1, this.ratio + (this.lentes ? -.25 : .25)));
      this.lentes = this.rapides = 0;
    }
    return this.ratio;
  }
}
