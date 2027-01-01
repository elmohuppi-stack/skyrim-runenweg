import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { CELL } from './DungeonLayout.js';
import { stoneTexture } from './textures.js';
import { seededRandom } from '../world/Props.js';
import { fbm } from '../world/noise.js';

/** Vier Seiten einer Wandzelle: Richtung zum Nachbarn. */
const SIDES = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];
/** Unterteilung einer Wandseite: quer und hoch. */
const ACROSS = 5;
const UP = 8;
/** Meter je Wiederholung der Textur. */
const TEXTURE_SPAN = 3.2;

/**
 * Sammelt Dreiecke mit Farbe und Texturkoordinaten zu einer Geometrie.
 */
class Surface {
  constructor() {
    this.position = [];
    this.uv = [];
    this.color = [];
  }

  /** Viereck a-b-c-d gegen den Uhrzeigersinn, je Ecke { p, uv, color }. */
  quad(a, b, c, d) {
    for (const v of [a, b, c, a, c, d]) {
      this.position.push(...v.p);
      this.uv.push(...v.uv);
      this.color.push(v.color.r, v.color.g, v.color.b);
    }
  }

  mesh(material) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(this.color, 3));
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }
}

/** Welche Zellen sind Wand, welche Boden, und wo liegt ihre Mitte? */
export function grid(layout) {
  const { cols, rows, map } = layout;
  const isWall = (col, row) => (map[row]?.[col] ?? '#') === '#';
  const center = (col, row) => ({
    x: (col + 0.5 - cols / 2) * CELL,
    z: (row + 0.5 - rows / 2) * CELL,
  });
  return { cols, rows, map, isWall, center };
}

/** Höhe der Wand an einer Stelle; hängt nur vom Ort ab, damit Nachbarflächen schließen. */
function wallHeight(style, x, z) {
  const [low, high] = style.height;
  const n = THREE.MathUtils.smoothstep(fbm(x * 0.23 + 4, z * 0.23 + 9), 0.28, 0.72);
  return low + (high - low) * n;
}

/** Verschiebung für rauen Fels, ebenfalls nur vom Ort abhängig. */
function bulge(style, x, y, z) {
  if (!style.rough) return [0, 0];
  const n = (a, b) => (fbm(a, b) - 0.5) * 2 * style.rough;
  // Am Boden kaum verschieben, damit die Figur nicht im Fels steht.
  const grow = 0.25 + THREE.MathUtils.smoothstep(y, 0, 2.4) * 0.75;
  return [n(z * 0.7 + y * 0.9, x * 0.3) * grow, n(x * 0.7 + y * 0.9 + 31, z * 0.3) * grow];
}

/** Wandfarbe: unten dunkel, fleckig, mit Moos. */
function wallColor(style, base, moss, x, y, z) {
  const color = base.clone();
  const patch = fbm(x * 0.5 + y * 0.3, z * 0.5 - y * 0.4);
  const damp = THREE.MathUtils.smoothstep(patch, 0.5, 0.72) * style.mossAmount;
  color.lerp(moss, damp * (1 - THREE.MathUtils.smoothstep(y, 0.6, 3)));
  const shade = 0.4 + 0.6 * THREE.MathUtils.smoothstep(y, 0, 1.5);
  return color.multiplyScalar(shade * (0.82 + fbm(x * 1.1, z * 1.1 + y) * 0.36));
}

/** Boden mit Schatten entlang der Wände und die Wände samt Oberseiten. */
export function buildShell(layout, style) {
  const { cols, rows, isWall, center } = grid(layout);
  const group = new THREE.Group();
  const walls = new Surface();
  const floor = new Surface();
  const base = new THREE.Color(style.wall);
  const ground = new THREE.Color(style.floor);
  const moss = new THREE.Color(style.moss);
  const half = CELL / 2;

  const wallVertex = (x, y, z, along) => {
    const [dx, dz] = bulge(style, x, y, z);
    return {
      p: [x + dx, y, z + dz],
      uv: [along / TEXTURE_SPAN, y / TEXTURE_SPAN],
      color: wallColor(style, base, moss, x, y, z),
    };
  };

  /** Dunkler, je mehr Wände an diese Ecke stoßen. */
  const floorVertex = (x, z) => {
    const col = x / CELL + cols / 2;
    const row = z / CELL + rows / 2;
    let near = 0;
    for (const dc of [-0.2, 0.2]) {
      for (const dr of [-0.2, 0.2]) {
        if (isWall(Math.floor(col + dc), Math.floor(row + dr))) near += 0.25;
      }
    }
    const color = ground.clone();
    const damp = THREE.MathUtils.smoothstep(fbm(x * 0.4, z * 0.4), 0.52, 0.72);
    color.lerp(moss, damp * style.mossAmount);
    color.multiplyScalar((1 - near * 0.75) * (0.75 + fbm(x * 0.8 + 7, z * 0.8) * 0.5));
    return { p: [x, 0, z], uv: [x / TEXTURE_SPAN, z / TEXTURE_SPAN], color };
  };

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const c = center(col, row);
      if (!isWall(col, row)) {
        const steps = 4;
        const s = CELL / steps;
        for (let i = 0; i < steps; i++) {
          for (let j = 0; j < steps; j++) {
            const x = c.x - half + i * s;
            const z = c.z - half + j * s;
            floor.quad(
              floorVertex(x, z),
              floorVertex(x, z + s),
              floorVertex(x + s, z + s),
              floorVertex(x + s, z),
            );
          }
        }
        continue;
      }
      let open = false;
      for (const [dc, dr] of SIDES) {
        if (isWall(col + dc, row + dr)) continue;
        open = true;
        // Laufrichtung entlang der Seite, von vorn gesehen nach rechts.
        const ax = dr;
        const az = -dc;
        const vertex = (i, j) => {
          const t = (i / ACROSS) * CELL - half;
          const x = c.x + dc * half + ax * t;
          const z = c.z + dr * half + az * t;
          const y = (j / UP) * wallHeight(style, x, z);
          return wallVertex(x, y, z, ax * x + az * z);
        };
        for (let i = 0; i < ACROSS; i++) {
          for (let j = 0; j < UP; j++) {
            walls.quad(vertex(i, j), vertex(i + 1, j), vertex(i + 1, j + 1), vertex(i, j + 1));
          }
        }
      }
      // Oberseite: nur dort, wo man sie vom Gang aus sehen kann.
      const seen =
        open ||
        [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ].some(([dc, dr]) => !isWall(col + dc, row + dr));
      const s = CELL / ACROSS;
      for (let i = 0; i < ACROSS; i++) {
        for (let j = 0; j < ACROSS; j++) {
          const top = (a, b) => {
            const x = c.x - half + a * s;
            const z = c.z - half + b * s;
            const y = wallHeight(style, x, z);
            const v = wallVertex(x, y, z, x);
            v.uv = [x / TEXTURE_SPAN, z / TEXTURE_SPAN];
            v.color.multiplyScalar(seen ? 0.6 : 0.4);
            return v;
          };
          walls.quad(top(i, j), top(i, j + 1), top(i + 1, j + 1), top(i + 1, j));
        }
      }
    }
  }

  const material = (kind) =>
    new THREE.MeshStandardMaterial({
      map: stoneTexture(kind),
      bumpMap: stoneTexture(kind),
      bumpScale: 2.2,
      vertexColors: true,
      roughness: 0.95,
      side: THREE.DoubleSide,
    });
  group.add(walls.mesh(material(style.wallTexture)), floor.mesh(material(style.floorTexture)));
  return group;
}

/**
 * Feuerschalen mit Flammen und Schein an den Fackelplätzen.
 * @returns {{ group: THREE.Group, update: (time: number) => void }}
 */
export function buildFires(torches, style) {
  const group = new THREE.Group();
  const iron = new THREE.MeshStandardMaterial({ color: '#2d2a28', roughness: 0.6, metalness: 0.6 });
  const ember = new THREE.MeshBasicMaterial({ color: style.flame[0] });
  const flameMaterial = (color, opacity) =>
    new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
  const outer = flameMaterial(style.flame[0], 0.75);
  const inner = flameMaterial(style.flame[1], 0.95);
  const stem = new THREE.CylinderGeometry(0.05, 0.08, 1.2, 6);
  const foot = new THREE.CylinderGeometry(0.22, 0.28, 0.08, 8);
  const bowl = new THREE.CylinderGeometry(0.28, 0.14, 0.22, 8, 1, true);
  const coals = new THREE.CircleGeometry(0.24, 8).rotateX(-Math.PI / 2);
  const tongue = new THREE.ConeGeometry(0.2, 0.6, 7).translate(0, 0.3, 0);
  const core = new THREE.ConeGeometry(0.1, 0.36, 6).translate(0, 0.18, 0);
  const halo = haloTexture(style.flame[0]);
  const flames = [];

  const add = (geometry, material, x, y, z) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  };
  for (const [i, t] of torches.entries()) {
    add(foot, iron, t.x, 0.04, t.z);
    add(stem, iron, t.x, 0.65, t.z);
    add(bowl, iron, t.x, 1.33, t.z).material.side = THREE.DoubleSide;
    add(coals, ember, t.x, 1.4, t.z);
    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: halo,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        opacity: 0.5,
      }),
    );
    glow.position.set(t.x, 1.7, t.z);
    glow.scale.setScalar(2.2);
    group.add(glow);
    flames.push({
      outer: add(tongue, outer, t.x, 1.4, t.z),
      inner: add(core, inner, t.x, 1.4, t.z),
      glow,
      phase: i * 1.7,
    });
  }

  const update = (time) => {
    for (const f of flames) {
      const a = Math.sin(time * 11 + f.phase) + 0.6 * Math.sin(time * 23 + f.phase * 2);
      f.outer.scale.set(1 - a * 0.07, 1 + a * 0.16, 1 - a * 0.07);
      f.outer.rotation.set(a * 0.06, time * 2 + f.phase, Math.sin(time * 7 + f.phase) * 0.08);
      f.inner.scale.set(1, 1 - a * 0.12, 1);
      f.glow.scale.setScalar(2.2 + a * 0.15);
    }
  };
  return { group, update };
}

/** Weicher runder Lichtfleck. */
function haloTexture(color) {
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  const c = new THREE.Color(color).convertLinearToSRGB();
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const d = Math.hypot(x - size / 2 + 0.5, y - size / 2 + 0.5) / (size / 2);
      const a = Math.max(0, 1 - d) ** 2;
      data.set([c.r * 255, c.g * 255, c.b * 255, a * 255], (y * size + x) * 4);
    }
  }
  const tex = new THREE.DataTexture(data, size, size);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Schwebende Staubkörnchen rund um die Figur.
 * @returns {{ points: THREE.Points, update: (time: number, focus: { x: number, z: number }) => void }}
 */
export function buildMotes(style) {
  const count = 160;
  const rand = seededRandom(17);
  const seeds = Array.from({ length: count }, () => [rand() * 16, rand() * 3.2, rand() * 16]);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  const points = new THREE.Points(
    geo,
    new THREE.PointsMaterial({
      color: style.motes,
      map: haloTexture('#ffffff'),
      size: 0.08,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  points.frustumCulled = false;
  const wrap = (v, c) => c + ((((v - c + 8) % 16) + 16) % 16) - 8;
  const update = (time, focus) => {
    const pos = geo.attributes.position;
    seeds.forEach(([x, y, z], i) => {
      pos.setXYZ(
        i,
        wrap(x + Math.sin(time * 0.2 + i) * 0.6, focus.x),
        0.2 + ((y + time * 0.06 + Math.sin(time * 0.5 + i) * 0.1) % 3.2),
        wrap(z + Math.cos(time * 0.17 + i * 2) * 0.6, focus.z),
      );
    });
    pos.needsUpdate = true;
  };
  return { points, update };
}

/** Teile je Werkstoff sammeln und am Ende verschmelzen. */
export class Bins {
  constructor() {
    this.parts = new Map();
    this.materials = new Map();
    this.dummy = new THREE.Object3D();
    this.dummy.rotation.order = 'YXZ';
  }

  /** @returns {THREE.MeshStandardMaterial} je Farbe und Eigenschaft einmal */
  material(color, extra = {}) {
    const key = color + JSON.stringify(extra);
    if (!this.materials.has(key)) {
      this.materials.set(
        key,
        new THREE.MeshStandardMaterial({ color, roughness: 0.9, flatShading: true, ...extra }),
      );
    }
    return this.materials.get(key);
  }

  add(material, geometry, [x, y, z], [rx = 0, ry = 0, rz = 0] = []) {
    this.dummy.position.set(x, y, z);
    this.dummy.rotation.set(rx, ry, rz);
    this.dummy.updateMatrix();
    const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    g.applyMatrix4(this.dummy.matrix);
    if (!this.parts.has(material)) this.parts.set(material, []);
    this.parts.get(material).push(g);
  }

  finish() {
    const group = new THREE.Group();
    for (const [material, parts] of this.parts) {
      const mesh = new THREE.Mesh(mergeGeometries(parts), material);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
    }
    return group;
  }
}
