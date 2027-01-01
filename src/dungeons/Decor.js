import * as THREE from 'three';
import { CELL } from './DungeonLayout.js';
import { Bins, grid } from './Scenery.js';
import { seededRandom } from '../world/Props.js';

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cone = (r, h, sides = 6) => new THREE.ConeGeometry(r, h, sides);
const cylinder = (top, bottom, h, sides = 7) => new THREE.CylinderGeometry(top, bottom, h, sides);
const pebble = (r) => new THREE.DodecahedronGeometry(r, 0);

/** So weit ragt Schmuck höchstens von der Wand in die Zelle. */
const DEPTH = 0.75;

/**
 * Freie Bodenzellen an Wänden. `at(along, out)` rechnet in Weltkoordinaten:
 * along entlang der Wand, out von der Wand weg in den Raum.
 */
export function wallSpots(layout) {
  const { cols, rows, map, isWall, center } = grid(layout);
  const spots = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      // Nur reiner Boden: Truhen, Hebel, Fallen, Fackeln und Gegnerplätze bleiben frei.
      if (map[row][col] !== '.') continue;
      for (const [dc, dr] of [
        [0, -1],
        [1, 0],
        [0, 1],
        [-1, 0],
      ]) {
        if (!isWall(col + dc, row + dr)) continue;
        const c = center(col, row);
        const yaw = Math.atan2(-dc, -dr);
        const at = (along, out, y = 0) => [
          c.x + dc * (CELL / 2 - out) + dr * along,
          y,
          c.z + dr * (CELL / 2 - out) - dc * along,
        ];
        spots.push({ col, row, yaw, at });
      }
    }
  }
  return spots;
}

/** Höhle: Tropfsteine, Geröll, Leuchtkristalle, Pilze, Pfützen. */
function cave(bins, spot, rand) {
  const rock = bins.material('#75624f');
  const pick = rand();
  if (pick < 0.3) {
    for (let i = 0; i < 3; i++) {
      const h = 0.4 + rand() * 1.3;
      const r = 0.1 + h * 0.12;
      bins.add(rock, cone(r, h), spot.at((rand() - 0.5) * 1.6, 0.2 + rand() * 0.3, h / 2));
    }
  } else if (pick < 0.46) {
    const hue = rand() < 0.65 ? '#49d6ff' : '#b07bff';
    const crystal = bins.material(hue, { emissive: hue, emissiveIntensity: 0.85, roughness: 0.25 });
    const along = (rand() - 0.5) * 1.2;
    for (let i = 0; i < 5; i++) {
      const h = 0.3 + rand() * 0.75;
      const shard = new THREE.OctahedronGeometry(0.11, 0).scale(1, h / 0.22, 1);
      bins.add(
        crystal,
        shard,
        spot.at(along + (rand() - 0.5) * 0.6, 0.15 + rand() * 0.3, h * 0.4),
        [(rand() - 0.5) * 0.7, rand() * 3, (rand() - 0.5) * 0.7],
      );
    }
    bins.add(rock, pebble(0.3), spot.at(along, 0.2, 0.05));
  } else if (pick < 0.58) {
    const stem = bins.material('#d9d2c0');
    const cap = bins.material('#7dffb0', { emissive: '#1fbf70', emissiveIntensity: 0.9 });
    const along = (rand() - 0.5) * 1.4;
    for (let i = 0; i < 5; i++) {
      const h = 0.1 + rand() * 0.25;
      const p = spot.at(along + (rand() - 0.5) * 0.8, 0.15 + rand() * 0.45, h / 2);
      bins.add(stem, cylinder(0.025, 0.035, h, 5), p);
      const dome = new THREE.SphereGeometry(0.06 + h * 0.25, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2);
      bins.add(cap, dome, [p[0], h, p[2]]);
    }
  } else if (pick < 0.8) {
    for (let i = 0; i < 6; i++) {
      const r = 0.06 + rand() * rand() * 0.35;
      const p = spot.at((rand() - 0.5) * 2, 0.1 + rand() * DEPTH * 0.7, r * 0.5);
      bins.add(rock, pebble(r), p, [rand() * 3, rand() * 3, 0]);
    }
  } else if (pick < 0.88) {
    const water = bins.material('#3d6b78', {
      roughness: 0.15,
      metalness: 0.2,
      emissive: '#0d2a33',
      flatShading: false,
    });
    const pool = new THREE.CircleGeometry(0.5 + rand() * 0.45, 11).rotateX(-Math.PI / 2);
    bins.add(water, pool, spot.at((rand() - 0.5) * 0.6, 0.85, 0.012 + rand() * 0.004));
  }
  // Tropfsteine hängen oben aus der Wand.
  if (rand() < 0.45) {
    for (let i = 0; i < 3; i++) {
      const h = 0.4 + rand() * 1.1;
      const p = spot.at((rand() - 0.5) * 1.8, 0.15 + rand() * 0.2, 3.5 - h / 2);
      bins.add(rock, cone(0.08 + h * 0.08, h), p, [Math.PI, 0, 0]);
    }
  }
}

/** Gruft: Sarkophage, Gebeine, Kerzen, Wandpfeiler, Nischen mit Schädeln. */
function crypt(bins, spot, rand, index) {
  const stone = bins.material('#7d879b');
  const dark = bins.material('#161a22');
  const bone = bins.material('#d8d2bc');
  const skull = (p, turn) => {
    bins.add(bone, new THREE.IcosahedronGeometry(0.11, 1), p, [0, turn, 0]);
    bins.add(bone, box(0.1, 0.07, 0.1), [p[0], p[1] - 0.09, p[2]], [0, turn, 0]);
  };
  const turn = [0, spot.yaw, 0];
  // Jede dritte Wandzelle bekommt einen Pfeiler, das gliedert die Gänge.
  if (index % 3 === 0) {
    bins.add(stone, box(0.5, 0.25, 0.3), spot.at(-1, 0.12, 0.12), turn);
    bins.add(stone, cylinder(0.15, 0.17, 3.2, 8), spot.at(-1, 0.1, 1.8), turn);
    bins.add(stone, box(0.5, 0.22, 0.34), spot.at(-1, 0.12, 3.45), turn);
  }
  const pick = rand();
  if (pick < 0.16) {
    bins.add(stone, box(1.7, 0.6, 0.7), spot.at(0.15, 0.38, 0.3), turn);
    bins.add(bins.material('#98a2b4'), box(1.85, 0.16, 0.82), spot.at(0.15, 0.4, 0.68), turn);
    bins.add(stone, box(1.1, 0.08, 0.14), spot.at(0.15, 0.4, 0.8), turn);
    bins.add(stone, box(0.14, 0.08, 0.5), spot.at(-0.2, 0.4, 0.8), turn);
  } else if (pick < 0.34) {
    for (let i = 0; i < 7; i++) {
      const p = spot.at((rand() - 0.5) * 1.4, 0.15 + rand() * 0.5, 0.04 + rand() * 0.06);
      bins.add(bone, cylinder(0.025, 0.025, 0.34, 5), p, [Math.PI / 2, rand() * 3, 0]);
    }
    for (let i = 0; i < 2; i++) {
      skull(spot.at((rand() - 0.5) * 1.2, 0.2 + rand() * 0.3, 0.14), rand() * 6);
    }
  } else if (pick < 0.52) {
    const wax = bins.material('#e8dfc2');
    const flame = bins.material('#c8fff0', { emissive: '#5fffd0', emissiveIntensity: 1.6 });
    const along = (rand() - 0.5) * 1.2;
    for (let i = 0; i < 5; i++) {
      const h = 0.14 + rand() * 0.4;
      const p = spot.at(along + (rand() - 0.5) * 0.6, 0.12 + rand() * 0.3, h / 2);
      bins.add(wax, cylinder(0.04, 0.05, h, 6), p);
      bins.add(flame, cone(0.028, 0.1, 5), [p[0], h + 0.06, p[2]]);
    }
  } else if (pick < 0.75) {
    for (const y of [1.25, 2.25]) {
      bins.add(dark, box(1.1, 0.6, 0.06), spot.at(0.1, 0.02, y), turn);
      bins.add(stone, box(1.3, 0.1, 0.24), spot.at(0.1, 0.12, y - 0.35), turn);
      if (rand() < 0.7) skull(spot.at(0.1 + (rand() - 0.5) * 0.5, 0.14, y - 0.14), spot.yaw);
    }
  }
}

/** Turmruine: Schutt, Säulenreste, Banner, Efeu, Fässer, Gras. */
function ruin(bins, spot, rand, index) {
  const stone = bins.material('#a89c85');
  const turn = [0, spot.yaw, 0];
  const pick = rand();
  if (pick < 0.2) {
    for (let i = 0; i < 5; i++) {
      const s = 0.12 + rand() * 0.3;
      const p = spot.at((rand() - 0.5) * 1.8, 0.15 + rand() * DEPTH * 0.6, s * 0.35);
      bins.add(stone, box(s * 1.5, s * 0.8, s), p, [rand() * 0.5, rand() * 3, rand() * 0.5]);
    }
  } else if (pick < 0.28) {
    const h = 0.6 + rand() * 1.5;
    bins.add(stone, box(0.65, 0.2, 0.65), spot.at(0, 0.36, 0.1), turn);
    bins.add(stone, cylinder(0.22, 0.26, h, 9), spot.at(0, 0.36, 0.2 + h / 2), [0, 0, 0.03]);
    bins.add(stone, pebble(0.24), spot.at(0.6, 0.45, 0.12), [1, 2, 0]);
  } else if (pick < 0.37) {
    const wood = bins.material('#7a5230');
    const iron = bins.material('#3a3d42', { metalness: 0.5 });
    for (const along of rand() < 0.5 ? [0] : [-0.35, 0.4]) {
      bins.add(wood, cylinder(0.28, 0.28, 0.75, 10), spot.at(along, 0.38, 0.38));
      for (const y of [0.18, 0.58]) {
        bins.add(iron, cylinder(0.3, 0.3, 0.06, 10), spot.at(along, 0.38, y));
      }
    }
  }
  if (index % 5 === 2) {
    const cloth = bins.material('#9c2f2a', { side: THREE.DoubleSide });
    const gold = bins.material('#d9a93c', { metalness: 0.4 });
    bins.add(cloth, box(0.8, 1.3, 0.04), spot.at(0, 0.07, 1.85), turn);
    bins.add(cloth, cone(0.4, 0.4, 3).scale(1, 1, 0.08), spot.at(0, 0.07, 1), [
      Math.PI,
      spot.yaw,
      0,
    ]);
    bins.add(gold, new THREE.OctahedronGeometry(0.17, 0), spot.at(0, 0.12, 1.95), turn);
    bins.add(bins.material('#5a3b22'), box(1, 0.08, 0.08), spot.at(0, 0.09, 2.52), turn);
  } else if (rand() < 0.35) {
    const leaves = [bins.material('#4f7f32'), bins.material('#6a9a3c')];
    let along = (rand() - 0.5) * 1.6;
    for (let y = 0.1; y < 1.2 + rand() * 1.4; y += 0.11) {
      along += (rand() - 0.5) * 0.22;
      for (let i = 0; i < 2; i++) {
        const leaf = new THREE.OctahedronGeometry(0.11, 0).scale(1, 0.8, 0.3);
        const p = spot.at(along + (rand() - 0.5) * 0.35, 0.04, y);
        bins.add(leaves[Math.floor(rand() * 2)], leaf, p, [0, spot.yaw, rand() * 3]);
      }
    }
  }
  if (rand() < 0.5) {
    const grass = bins.material('#759c42');
    for (let i = 0; i < 9; i++) {
      const h = 0.12 + rand() * 0.22;
      const p = spot.at((rand() - 0.5) * 1.4, 0.05 + rand() * 0.25, h / 2);
      bins.add(grass, cone(0.025, h, 3), p, [(rand() - 0.5) * 0.6, 0, (rand() - 0.5) * 0.6]);
    }
  }
}

const KINDS = { hoehle: cave, gruft: crypt, turm: ruin };

/**
 * Ausstattung entlang der Wände. Reine Optik ohne Kollision, fest aus dem Seed.
 * @param {ReturnType<import('./DungeonLayout.js').parseDungeon>} layout
 */
export function buildDecor(layout) {
  const bins = new Bins();
  const rand = seededRandom(layout.id.length * 97 + layout.cols);
  wallSpots(layout).forEach((spot, i) => KINDS[layout.id]?.(bins, spot, rand, i));
  return bins.finish();
}
