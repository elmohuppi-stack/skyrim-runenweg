import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import {
  heightAt,
  isWaterAt,
  coastRadiusAt,
  HALF_SIZE,
  HARBOR_CENTER,
} from '../src/world/Terrain.js';
import { createProps } from '../src/world/Props.js';
import { buildVillage } from '../src/world/Village.js';
import { ColliderWindow } from '../src/world/ColliderWindow.js';
import { insideCollider } from '../src/combat/Geometry.js';
import { Exploration } from '../src/gameplay/Exploration.js';
import { migrate } from '../src/gameplay/GameState.js';
import { EnemyGroup, SLEEP_RANGE } from '../src/combat/EnemyGroup.js';
import world from '../src/data/world.json';
import dungeons from '../src/data/dungeons.json';
import loot from '../src/data/loot.json';

describe('Große Insel', () => {
  it('lässt die Hafenstadt am Meer', () => {
    expect(isWaterAt(HARBOR_CENTER.x + 40, HARBOR_CENTER.z)).toBe(true);
  });

  it('ist rundherum von Wasser umgeben', () => {
    for (let a = 0; a < Math.PI * 2; a += 0.05) {
      const r = HALF_SIZE - 5;
      expect(isWaterAt(Math.cos(a) * r, Math.sin(a) * r), `Winkel ${a}`).toBe(true);
    }
  });

  it('hat bis kurz vor die Küste keine Seen', () => {
    for (let x = -HALF_SIZE; x < HALF_SIZE; x += 4) {
      for (let z = -HALF_SIZE; z < HALF_SIZE; z += 4) {
        if (Math.hypot(x, z) < coastRadiusAt(x, z) - 2) {
          expect(isWaterAt(x, z), `${x},${z}`).toBe(false);
        }
      }
    }
  });

  const spots = [
    ...world.waystones,
    ...world.landmarks,
    ...world.enemies,
    ...world.chests,
    ...world.pickups,
  ];

  it('stellt alles an Land', () => {
    for (const s of spots) expect(isWaterAt(s.x, s.z), s.id ?? s.kind).toBe(false);
  });

  it('verbaut keine Wegsteine und lässt neue Orte frei von Häusern', () => {
    const houses = [HARBOR_CENTER, world.village].flatMap(
      (c) => buildVillage(new THREE.Group(), c, heightAt).colliders,
    );
    for (const w of world.waystones) {
      // Auch der Ankunftsplatz südlich davor muss frei sein.
      for (const z of [w.z, w.z + 1.8]) {
        expect(
          houses.some((c) => insideCollider(c, w.x, z, 0.4)),
          w.id,
        ).toBe(false);
      }
    }
  });

  it('hat eindeutige IDs und vorhandene Beutetabellen', () => {
    for (const list of [world.enemies, world.chests, world.pickups, world.waystones]) {
      expect(new Set(list.map((e) => e.id)).size).toBe(list.length);
    }
    for (const c of world.chests) expect(loot[c.loot], c.id).toBeDefined();
  });

  it('hält die Dungeon-Eingänge an Land', () => {
    for (const d of dungeons.dungeons) {
      expect(isWaterAt(d.entrance.x, d.entrance.z), d.id).toBe(false);
    }
  });

  it('bewaldet auch das neue Land, schnell genug', () => {
    const started = Date.now();
    const { colliders } = createProps({ seed: 7 });
    expect(Date.now() - started).toBeLessThan(5000);
    expect(colliders.filter((c) => Math.hypot(c.x, c.z) > 130).length).toBeGreaterThan(1500);
  });
});

describe('Hindernisse in der Nähe', () => {
  it('wechselt mit der Position und behält dasselbe Array', () => {
    const window = new ColliderWindow();
    window.add([
      { x: 0, z: 0, r: 1 },
      { x: 200, z: 0, hw: 2, hd: 2 },
    ]);
    const { active } = window;
    window.update({ x: 0, z: 0 });
    expect(active.map((c) => c.x)).toEqual([0]);
    window.update({ x: 190, z: 0 });
    expect(active.map((c) => c.x)).toEqual([200]);
    expect(window.active).toBe(active);
  });
});

describe('Ferne Gegner', () => {
  it('schlafen und wachen wieder auf', () => {
    let ticks = 0;
    const enemy = {
      id: 'a',
      alive: true,
      x: 0,
      z: 0,
      group: { visible: true },
      config: { range: 1, sight: 5, hearing: 3 },
      update: () => (ticks += 1),
    };
    const group = new EnemyGroup([enemy]);
    const ctx = { playerDead: false, stealth: { sneaking: false, noisy: false }, sneakMult: 1 };
    group.update(0.1, { ...ctx, player: { x: SLEEP_RANGE + 5, z: 0 } });
    expect([ticks, enemy.group.visible]).toEqual([0, false]);
    group.update(0.1, { ...ctx, player: { x: 10, z: 0 } });
    expect([ticks, enemy.group.visible]).toEqual([1, true]);
  });
});

describe('Alte Spielstände', () => {
  it('behalten die aufgedeckte Karte an derselben Stelle', () => {
    const old = new Exploration({ half: 120, cell: 4 });
    old.reveal(-40, 30, 12);
    const now = new Exploration({ half: HALF_SIZE, cell: 4 });
    now.restore(migrate({ version: 1, exploration: old.toJSON() }).exploration);
    const fresh = new Exploration({ half: HALF_SIZE, cell: 4 });
    fresh.reveal(-40, 30, 12);
    expect(now.toJSON()).toEqual(fresh.toJSON());
  });
});
