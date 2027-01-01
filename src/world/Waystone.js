import * as THREE from 'three';

/** So weit deckt ein erweckter Wegstein die Karte auf (Meter). */
export const WAYSTONE_REVEAL = 45;
const GLOW = '#5fe0ff';

export const waystoneFlag = (id) => `waystone:${id}`;

/**
 * Wegstein: Wer ihn einmal berührt, kann über die Karte hierher zurückreisen.
 */
export class Waystone {
  /**
   * @param {object} opts
   * @param {THREE.Object3D} opts.scene
   * @param {string} opts.id
   * @param {string} opts.name
   * @param {number} opts.x
   * @param {number} opts.z
   * @param {(x: number, z: number) => number} opts.groundAt
   */
  constructor({ scene, id, name, x, z, groundAt }) {
    Object.assign(this, { id, name, x, z });
    const group = new THREE.Group();
    group.position.set(x, groundAt(x, z), z);
    const stone = new THREE.MeshStandardMaterial({
      color: '#8a8f99',
      roughness: 0.9,
      flatShading: true,
    });
    const add = (geometry, material, y) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.y = y;
      mesh.castShadow = true;
      group.add(mesh);
      return mesh;
    };
    add(new THREE.CylinderGeometry(0.75, 0.9, 0.5, 8), stone, 0.1);
    add(new THREE.CylinderGeometry(0.22, 0.38, 2.2, 5), stone, 1.4);
    this.crystal = new THREE.MeshStandardMaterial({
      color: '#46525e',
      emissive: GLOW,
      emissiveIntensity: 0,
      flatShading: true,
    });
    add(new THREE.OctahedronGeometry(0.34, 0), this.crystal, 2.9);
    scene.add(group);
    this.collider = { x, z, r: 0.75 };
  }

  /** @param {boolean} on */
  setActive(on) {
    this.crystal.color.set(on ? GLOW : '#46525e');
    this.crystal.emissiveIntensity = on ? 1.4 : 0;
  }
}
