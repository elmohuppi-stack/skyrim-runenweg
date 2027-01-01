import * as THREE from 'three';
import regionsData from '../data/regions.json';
import { fbm } from './noise.js';

/** Halbe Kantenlänge der spielbaren Insel in Metern (600 × 600 m). */
export const HALF_SIZE = 300;

/** Radius um den Startpunkt, in dem das Gelände völlig eben ist. */
export const FLAT_RADIUS = 14;
/** Mitte und Radius des Dorfes (ebenes Gelände). */
export const VILLAGE_CENTER = { x: -22, z: 0 };
export const VILLAGE_RADIUS = 13;

/** Küstenradius in der Bucht der Hafenstadt und im offenen Land. */
const BAY_RADIUS = 80;
const COAST_RADIUS = 250;
/** Breite des Streifens, über den das Land zum Meeresboden abfällt. */
const SHORE_WIDTH = 20;
/** Tiefe des Meeresbodens am Inselrand in Metern. */
export const SEA_DEPTH = 5;
/**
 * Höhe des Meeresspiegels. Alles darunter ist Wasser und unbegehbar.
 * Liegt tiefer als jede Senke im Inland (die Geländeamplitude ist höchstens 3,85 m),
 * damit nur der Küstenrand unter Wasser liegt.
 */
export const WATER_LEVEL = -3.9;

/** Mitte und Radius der Hafenstadt (ebenes Gelände, entspricht der Region „hafenstadt“). */
export const HARBOR_CENTER = { x: 72, z: 10 };
export const HARBOR_RADIUS = 13;

/** Regionen der Insel (Daten in data/regions.json). */
export const REGIONS = regionsData.regions;

/**
 * Gewicht einer Region an (x, z): 1 im Kern, 0 am Rand, weicher Übergang dazwischen.
 * @param {{x: number, z: number, radius: number}} region
 * @param {number} x
 * @param {number} z
 * @returns {number}
 */
function regionWeight(region, x, z) {
  const d = Math.hypot(x - region.x, z - region.z);
  return 1 - THREE.MathUtils.smoothstep(d, region.radius * 0.4, region.radius);
}

/**
 * Region an Position (x, z) oder null, wenn außerhalb aller Regionen (Wildnis).
 * Bei Überlappung gewinnt die Region mit dem größeren Gewicht.
 * @param {number} x
 * @param {number} z
 * @returns {(typeof REGIONS)[number] | null}
 */
export function regionAt(x, z) {
  let best = null;
  let bestWeight = 0;
  for (const region of REGIONS) {
    const w = regionWeight(region, x, z);
    if (w > bestWeight) {
      best = region;
      bestWeight = w;
    }
  }
  return best;
}

/** Zusätzliche Höhe durch Gebirgsregionen (Nordgebirge). */
function regionRise(x, z) {
  let rise = 0;
  for (const region of REGIONS) {
    if (region.rise) rise += region.rise * regionWeight(region, x, z);
  }
  return rise;
}

/**
 * Abstand der Küste von der Inselmitte in Richtung (x, z). Im Osten schneidet eine Bucht
 * ein, damit die Hafenstadt am Meer liegt.
 * @param {number} x
 * @param {number} z
 * @returns {number}
 */
export function coastRadiusAt(x, z) {
  const angle = Math.atan2(z, x);
  const bay = Math.atan2(HARBOR_CENTER.z, HARBOR_CENTER.x);
  const off = Math.abs(Math.atan2(Math.sin(angle - bay), Math.cos(angle - bay)));
  const open = THREE.MathUtils.smoothstep(off, 0.4, 1.1);
  // Buchten und Landzungen, damit die Küste nicht wie mit dem Zirkel gezogen aussieht.
  const ragged = 9 * Math.sin(angle * 5 + 1) + 5 * Math.sin(angle * 11);
  return BAY_RADIUS + open * (COAST_RADIUS - BAY_RADIUS + ragged);
}

/** Anteil Land an (x, z): 1 im Inland, 0 draußen im Meer. */
function landFactor(x, z) {
  const coast = coastRadiusAt(x, z);
  return 1 - THREE.MathUtils.smoothstep(Math.hypot(x, z), coast, coast + SHORE_WIDTH);
}

/** Sanfte Hügel im neuen Land; der Kern rund um Dorf und Hafen bleibt, wie er war. */
function outerHills(x, z) {
  const outer = THREE.MathUtils.smoothstep(Math.hypot(x, z), 110, 150);
  return outer === 0 ? 0 : outer * 7 * fbm(x * 0.018 + 20, z * 0.018 + 5);
}

/**
 * Höhe des Geländes an Position (x, z). Rein analytisch und deterministisch:
 * gleiche Eingabe, gleiche Höhe. Dadurch kann Kollision ohne Raycasts auskommen.
 * @param {number} x
 * @param {number} z
 * @returns {number}
 */
export function heightAt(x, z) {
  const raw =
    2.4 * Math.sin(x * 0.05) * Math.cos(z * 0.06) +
    1.1 * Math.sin(x * 0.13 + z * 0.07 + 1.3) +
    0.35 * Math.sin(x * 0.31) * Math.cos(z * 0.27);
  // Weicher Übergang von eben (Start, Dorf, Hafen) zum Gelände.
  const toStart = THREE.MathUtils.smoothstep(Math.hypot(x, z), FLAT_RADIUS, FLAT_RADIUS + 10);
  const toVillage = THREE.MathUtils.smoothstep(
    Math.hypot(x - VILLAGE_CENTER.x, z - VILLAGE_CENTER.z),
    VILLAGE_RADIUS,
    VILLAGE_RADIUS + 10,
  );
  const toHarbor = THREE.MathUtils.smoothstep(
    Math.hypot(x - HARBOR_CENTER.x, z - HARBOR_CENTER.z),
    HARBOR_RADIUS,
    HARBOR_RADIUS + 10,
  );
  const flat = Math.min(toStart, toVillage, toHarbor);
  const land = landFactor(x, z);
  return (raw * flat + outerHills(x, z)) * land - (1 - land) * SEA_DEPTH + regionRise(x, z);
}

/**
 * Liegt an (x, z) Wasser (Meer oder Senke unter dem Meeresspiegel)?
 * @param {number} x
 * @param {number} z
 * @returns {boolean}
 */
export function isWaterAt(x, z) {
  return heightAt(x, z) < WATER_LEVEL;
}

/**
 * Wasserfläche des Meeres. Reicht über die Insel hinaus, damit der Horizont nicht endet.
 * @returns {THREE.Mesh}
 */
export function createWaterMesh() {
  const geo = new THREE.PlaneGeometry(1600, 1600);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshStandardMaterial({
    color: '#2f7fa8',
    roughness: 0.25,
    metalness: 0.1,
    transparent: true,
    opacity: 0.82,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = WATER_LEVEL;
  return mesh;
}

const GRASS = new THREE.Color('#78ad4c');
const GRASS_DARK = new THREE.Color('#4c8238');
const GRASS_DRY = new THREE.Color('#a9b255');
const DIRT = new THREE.Color('#8f7047');
const PATH = new THREE.Color('#bf9c66');
const SAND = new THREE.Color('#d8c48a');
const SNOW = new THREE.Color('#eef2f5');
const ROCK = new THREE.Color('#7d7a74');
const ROCK_DARK = new THREE.Color('#5f5d5b');
const REGION_COLORS = REGIONS.map((r) => new THREE.Color(r.tint));

/** Wege vom Dorf in die Regionen, als Streckenzüge [x, z]. */
export const PATHS = [
  [
    [14, 0],
    [60, 2],
  ],
  [
    [-32, 8],
    [-46, 24],
    [-50, 42],
    [-72, 60],
    [-105, 82],
    [-135, 106],
  ],
  [
    [-8, -13],
    [-14, -40],
    [-16, -58],
  ],
  [
    [-16, -58],
    [8, -95],
    [2, -135],
    [-26, -165],
  ],
  [
    [-35, -4],
    [-70, -16],
    [-120, -14],
    [-180, -20],
  ],
  [
    [6, 14],
    [22, 34],
    [34, 46],
    [36, 90],
    [22, 140],
    [22, 190],
  ],
];

function distanceToPaths(x, z) {
  let best = Infinity;
  for (const path of PATHS) {
    for (let i = 1; i < path.length; i++) {
      const [ax, az] = path[i - 1];
      const dx = path[i][0] - ax;
      const dz = path[i][1] - az;
      const t = THREE.MathUtils.clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
      best = Math.min(best, Math.hypot(x - ax - t * dx, z - az - t * dz));
    }
  }
  return best;
}

/** Liegt (x, z) auf einem Weg? Die Ränder sind leicht ausgefranst. */
export function isPathAt(x, z, margin = 0) {
  const wobble = (fbm(x * 0.25, z * 0.25) - 0.5) * 1.2;
  return distanceToPaths(x + wobble * 0.4, z + wobble * 0.6) < 1.4 + wobble + margin;
}

/**
 * Bodenfarbe an (x, z). Gelände und Grasbüschel benutzen dieselbe, damit sie zusammenpassen.
 * @param {number} x
 * @param {number} z
 * @param {number} h Geländehöhe an der Stelle
 * @param {THREE.Color} out
 * @returns {THREE.Color}
 */
export function groundColorAt(x, z, h, out) {
  const patch = THREE.MathUtils.smoothstep(fbm(x * 0.09, z * 0.09), 0.3, 0.7);
  out.copy(GRASS_DARK).lerp(GRASS, patch);
  out.lerp(GRASS_DRY, THREE.MathUtils.smoothstep(fbm(x * 0.045 + 40, z * 0.045 + 9), 0.55, 0.78));
  // Vereinzelte erdige Stellen und Erde an hohen Lagen.
  out.lerp(DIRT, 0.6 * THREE.MathUtils.smoothstep(fbm(x * 0.17 + 90, z * 0.17), 0.68, 0.82));
  if (h > 2.2) out.lerp(DIRT, Math.min((h - 2.2) / 1.5, 1) * (0.55 + 0.45 * patch));
  // Felsbänder und Geröll am Berg, damit der Hang nicht wie eine glatte Kuppel wirkt.
  if (h > 4.5) {
    const band = fbm(x * 0.12 + h * 0.35, z * 0.12);
    out.lerp(ROCK, THREE.MathUtils.smoothstep(h, 4.5, 10) * 0.75);
    out.lerp(ROCK_DARK, THREE.MathUtils.smoothstep(band, 0.45, 0.7) * Math.min((h - 4.5) / 4, 1));
  }
  // Sandstrand unmittelbar über dem Meeresspiegel.
  out.lerp(SAND, THREE.MathUtils.clamp((WATER_LEVEL + 0.9 - h) / 0.6, 0, 1));
  // Regionsfarbe: Hafenstadt sandig, Zauberwald moosig, Nordgebirge felsig.
  REGIONS.forEach((region, idx) => {
    const w = regionWeight(region, x, z);
    if (w > 0) out.lerp(REGION_COLORS[idx], w * region.tintStrength);
    if (region.snowLine !== undefined && h > region.snowLine) {
      out.lerp(SNOW, Math.min((h - region.snowLine) / 4, 1) * w);
    }
  });
  if (isPathAt(x, z)) out.lerp(PATH, 0.85);
  return out;
}
