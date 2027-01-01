import * as THREE from 'three';
import { heightAt, groundColorAt, HALF_SIZE } from './Terrain.js';

const TILE = 50;
/** Unterteilungen je Kachel: fein in der Nähe, grob in der Ferne. */
const FINE = 42;
const COARSE = 14;
const FINE_RANGE = 90;
/** Höchstens so viele feine Kacheln je Aufruf nachbauen, damit nichts ruckelt. */
const BUILD_PER_FRAME = 1;
/** Herabhängender Rand, der Ritzen zwischen feinen und groben Kacheln verdeckt. */
const SKIRT = 2.5;

function tileGeometry(cx, cz, segments) {
  // Ein zusätzlicher Ring außen, der auf den Rand gezogen und abgesenkt wird.
  const step = TILE / segments;
  const geo = new THREE.PlaneGeometry(TILE + step * 2, TILE + step * 2, segments + 2, segments + 2);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const normals = new Float32Array(pos.count * 3);
  const color = new THREE.Color();
  const normal = new THREE.Vector3();
  const half = TILE / 2;
  for (let i = 0; i < pos.count; i++) {
    const lx = pos.getX(i);
    const lz = pos.getZ(i);
    const edge = Math.abs(lx) > half + 0.01 || Math.abs(lz) > half + 0.01;
    const x = cx + THREE.MathUtils.clamp(lx, -half, half);
    const z = cz + THREE.MathUtils.clamp(lz, -half, half);
    const h = heightAt(x, z);
    pos.setXYZ(i, x, edge ? h - SKIRT : h, z);
    groundColorAt(x, z, h, color);
    color.toArray(colors, i * 3);
    // Normalen aus der Höhenfunktion, damit an den Kachelgrenzen keine Kanten entstehen.
    normal.set(heightAt(x - 1, z) - heightAt(x + 1, z), 2, heightAt(x, z - 1) - heightAt(x, z + 1));
    normal.normalize().toArray(normals, i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Das Gelände in Kacheln. Grobe Kacheln gibt es von Anfang an für die ganze Insel,
 * feine entstehen erst in der Nähe der Figur. Was außerhalb des Blicks liegt, wird
 * nicht gezeichnet.
 */
export class TerrainTiles {
  constructor() {
    this.group = new THREE.Group();
    this.material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
    this.tiles = [];
    this.first = true;
    for (let x = -HALF_SIZE + TILE / 2; x < HALF_SIZE; x += TILE) {
      for (let z = -HALF_SIZE + TILE / 2; z < HALF_SIZE; z += TILE) {
        const coarse = this.#mesh(x, z, COARSE);
        this.tiles.push({ x, z, coarse, fine: null });
      }
    }
  }

  #mesh(x, z, segments) {
    const mesh = new THREE.Mesh(tileGeometry(x, z, segments), this.material);
    mesh.receiveShadow = true;
    this.group.add(mesh);
    return mesh;
  }

  /** @param {{ x: number, z: number }} focus */
  update(focus) {
    let budget = this.first ? Infinity : BUILD_PER_FRAME;
    this.first = false;
    for (const tile of this.tiles) {
      const dx = Math.max(0, Math.abs(focus.x - tile.x) - TILE / 2);
      const dz = Math.max(0, Math.abs(focus.z - tile.z) - TILE / 2);
      const near = Math.hypot(dx, dz) < FINE_RANGE;
      if (near && !tile.fine && budget > 0) {
        budget -= 1;
        tile.fine = this.#mesh(tile.x, tile.z, FINE);
      }
      const fine = near && tile.fine !== null;
      if (tile.fine) tile.fine.visible = fine;
      tile.coarse.visible = !fine;
    }
  }
}
