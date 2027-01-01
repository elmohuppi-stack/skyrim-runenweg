import * as THREE from 'three';

const mat = (color, extra = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.9, flatShading: true, ...extra });

const cylinder = (top, bottom, h, sides = 8) => new THREE.CylinderGeometry(top, bottom, h, sides);

/** Riesenbaum im Tiefen Wald. */
function giantTree(add) {
  add(cylinder(1.6, 2.8, 18), mat('#6b4527'), 0, 8, 0);
  const leaves = mat('#3f8a4a');
  for (const [x, y, z, r] of [
    [0, 22, 0, 9],
    [6, 18, 2, 5.5],
    [-6, 19, -2, 6],
    [1, 17, 6, 5],
    [-1, 28, 1, 5],
  ]) {
    add(new THREE.IcosahedronGeometry(r, 0), leaves, x, y, z);
  }
  return 2.8;
}

/** Alter Wachturm auf dem Nordkamm. */
function watchtower(add) {
  const stone = mat('#a39b8c');
  add(cylinder(2.6, 3.2, 20, 9), stone, 0, 8, 0);
  add(cylinder(3.3, 3.3, 1.2, 9), stone, 0, 18.4, 0);
  add(new THREE.ConeGeometry(3.6, 4.5, 9), mat('#b0503a'), 0, 21.2, 0);
  return 3.2;
}

/** Leuchtturm am Südstrand, die Laterne leuchtet. */
function lighthouse(add) {
  const white = mat('#f0e6d0');
  const red = mat('#b0503a');
  for (let i = 0; i < 5; i++) {
    add(
      cylinder(2.4 - i * 0.25 - 0.25, 2.4 - i * 0.25, 3.4),
      i % 2 ? red : white,
      0,
      1 + i * 3.4,
      0,
    );
  }
  add(cylinder(1.1, 1.1, 1.8), mat('#ffd97a', { emissive: '#ffb347' }), 0, 17.4, 0);
  add(new THREE.ConeGeometry(1.5, 1.6, 8), red, 0, 19.1, 0);
  return 2.4;
}

/** Steinkreis auf der Westheide. */
function stoneCircle(add) {
  const stone = mat('#8b8f99');
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const m = add(
      new THREE.BoxGeometry(1.8, 6 + (i % 3), 1),
      stone,
      Math.sin(a) * 9,
      2.4,
      Math.cos(a) * 9,
    );
    m.rotation.y = a;
  }
  return 0;
}

const KINDS = { tree: giantTree, tower: watchtower, lighthouse, circle: stoneCircle };

/**
 * Weithin sichtbare Wahrzeichen, an denen man sich auf der Insel orientiert.
 * @param {{ kind: keyof typeof KINDS, x: number, z: number }[]} landmarks
 * @param {(x: number, z: number) => number} groundAt
 */
export function buildLandmarks(landmarks, groundAt) {
  const group = new THREE.Group();
  const colliders = [];
  for (const { kind, x, z } of landmarks) {
    const base = new THREE.Group();
    base.position.set(x, groundAt(x, z), z);
    const add = (geometry, material, px, py, pz) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(px, py, pz);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      base.add(mesh);
      return mesh;
    };
    const radius = KINDS[kind](add);
    if (radius) colliders.push({ x, z, r: radius });
    else {
      for (const m of base.children) {
        colliders.push({ x: x + m.position.x, z: z + m.position.z, r: 0.8 });
      }
    }
    group.add(base);
  }
  return { group, colliders };
}
