/** Umkreis, in dem Hindernisse aktiv sind. Größer als die Reichweite wacher Gegner. */
const RANGE = 85;
/** Erst nach so viel Bewegung wird neu ausgewählt. */
const REFRESH = 8;

/**
 * Hält die Hindernisse in der Nähe der Figur bereit. Auf der großen Insel wäre es zu teuer,
 * bei jeder Prüfung alle Bäume und Felsen durchzugehen. `active` bleibt dasselbe Array,
 * wer es einmal bekommen hat, sieht immer die aktuelle Auswahl.
 */
export class ColliderWindow {
  constructor() {
    /** @type {any[]} */
    this.all = [];
    /** @type {any[]} */
    this.active = [];
    this.center = null;
  }

  /** @param {any[]} colliders */
  add(colliders) {
    this.all.push(...colliders);
    this.center = null;
  }

  /** @param {{ x: number, z: number }} focus */
  update(focus) {
    const c = this.center;
    if (c && Math.hypot(focus.x - c.x, focus.z - c.z) < REFRESH) return;
    this.center = { x: focus.x, z: focus.z };
    this.active.length = 0;
    for (const o of this.all) {
      const size = 'hw' in o ? Math.hypot(o.hw, o.hd) : o.r;
      if (Math.hypot(o.x - focus.x, o.z - focus.z) - size < RANGE) this.active.push(o);
    }
  }
}
