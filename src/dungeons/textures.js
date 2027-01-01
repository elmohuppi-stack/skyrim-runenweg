import * as THREE from 'three';
import { fbm, valueNoise } from '../world/noise.js';

const SIZE = 256;

/** Graustufenbild als kachelbare Textur; die Farbe kommt aus den Eckpunkten. */
function texture(shade) {
  const data = new Uint8Array(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const v = Math.max(0, Math.min(255, shade(x / SIZE, y / SIZE) * 255));
      data.set([v, v, v, 255], (y * SIZE + x) * 4);
    }
  }
  const tex = new THREE.DataTexture(data, SIZE, SIZE);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/** Rauschen, das an den Rändern nahtlos zusammenpasst. */
function tiling(u, v, freq) {
  const at = (a, b) => fbm(a * freq, b * freq);
  const top = at(u, v) * (1 - u) + at(u - 1, v) * u;
  const bottom = at(u, v - 1) * (1 - u) + at(u - 1, v - 1) * u;
  return top * (1 - v) + bottom * v;
}

/** Gemauerte Steine in versetzten Reihen mit dunklen Fugen. */
function bricks(columns, rows, gap) {
  return (u, v) => {
    const row = Math.floor(v * rows);
    const shifted = u * columns + (row % 2) * 0.5;
    const col = Math.floor(shifted) % columns;
    const fu = shifted - Math.floor(shifted);
    const fv = v * rows - row;
    const wear = (tiling(u, v, 14) - 0.5) * 0.07;
    const edge = Math.min(Math.min(fu, 1 - fu) * (rows / columns), Math.min(fv, 1 - fv)) + wear;
    const stone = 0.72 + valueNoise(col * 7.3 + 0.5, row * 3.1 + 0.5) * 0.35;
    const grain = (tiling(u, v, 30) - 0.5) * 0.45;
    // Fase: zum Rand hin wird der Stein dunkler, die Fuge fast schwarz.
    const bevel = THREE.MathUtils.smoothstep(edge, gap * 0.4, gap * 2.6);
    return 0.3 + bevel * (stone + grain - 0.3);
  };
}

/** Gewachsener Fels: weiche Brocken mit körniger Oberfläche. */
function rock(u, v) {
  const lumps = tiling(u, v, 5) - 0.5;
  const pits = tiling((u + 0.37) % 1, (v + 0.61) % 1, 13) - 0.5;
  const grain = tiling(u, v, 40) - 0.5;
  return 0.82 + lumps * 0.65 + pits * 0.45 + grain * 0.35;
}

const cache = new Map();

/** @param {'rock'|'brick'|'flagstone'} kind */
export function stoneTexture(kind) {
  if (!cache.has(kind)) {
    const shade = { rock, brick: bricks(4, 8, 0.06), flagstone: bricks(4, 4, 0.04) }[kind];
    cache.set(kind, texture(shade));
  }
  return cache.get(kind);
}
