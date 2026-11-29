import * as THREE from 'three';
import asset from './assets/characterArmor.v3.json';

/** Loads the fixed, embedded glTF subset authored by our offline mesh tool.
 * No URL, async fetch, external buffer or texture; PWA bundle includes all bytes.
 * For arbitrary artist glTF use the standard GLTFLoader/export pipeline instead.
 */
export function createCharacterArmorLibrary() {
  const geometries = new Map<string, THREE.BufferGeometry>();
  try {
    if (asset.asset.version !== '2.0' || asset.buffers.length !== 1) throw Error('Invalid armor asset');
    const prefix = 'data:application/octet-stream;base64,';
    const source = asset.buffers[0];
    if (!source.uri.startsWith(prefix)) throw Error('External armor buffer not allowed');
    const raw = Uint8Array.from(atob(source.uri.slice(prefix.length)), c => c.charCodeAt(0));
    if (raw.byteLength !== source.byteLength) throw Error('Armor buffer length mismatch');
    const data = new DataView(raw.buffer);
    const read = (index: number, component: number, type: string, width: number) => {
      const a = asset.accessors[index], v = asset.bufferViews[a.bufferView];
      const stride = component === 5126 ? 4 : 2;
      if (a.componentType !== component || a.type !== type || v.buffer !== 0 ||
          a.count < 1 || v.byteLength !== a.count * width * stride ||
          v.byteOffset < 0 || v.byteOffset + v.byteLength > raw.byteLength) throw Error('Invalid armor accessor');
      const array = component === 5126 ? new Float32Array(a.count * width) : new Uint16Array(a.count * width);
      for(let i=0;i<array.length;i++) array[i] = component === 5126 ? data.getFloat32(v.byteOffset+i*stride,true) : data.getUint16(v.byteOffset+i*stride,true);
      if (!array.every(Number.isFinite)) throw Error('Nonfinite armor attribute');
      return array;
    };
    for(const m of asset.meshes) {
      if (geometries.has(m.name) || m.primitives.length !== 1) throw Error('Invalid armor mesh');
      const p = m.primitives[0], position = read(p.attributes.POSITION,5126,'VEC3',3);
      const normal = read(p.attributes.NORMAL,5126,'VEC3',3);
      const uv = read(p.attributes.TEXCOORD_0,5126,'VEC2',2);
      const ix = read(p.indices,5123,'SCALAR',1);
      if(normal.length!==position.length || uv.length/2!==position.length/3 ||
          ix.length%3 || !ix.every(i=>i<position.length/3)) throw Error('Invalid armor topology');
      const g = new THREE.BufferGeometry();
      g.name=m.name;
      g.setAttribute('position',new THREE.BufferAttribute(position,3));
      g.setAttribute('normal',new THREE.BufferAttribute(normal,3));
      g.setAttribute('uv',new THREE.BufferAttribute(uv,2));
      g.setIndex(new THREE.BufferAttribute(ix,1));
      g.computeBoundingBox();g.computeBoundingSphere();
      geometries.set(m.name,g);
    }
  } catch {
    for(const g of geometries.values()) g.dispose();
    geometries.clear(); // retain the complete V2 fallback when an asset is invalid
  }
  return {
    get: (name: string) => geometries.get(name),
    count: geometries.size,
    disposeUnused: (active: ReadonlySet<THREE.BufferGeometry>) => {
      for(const g of geometries.values()) if(!active.has(g))g.dispose();
      geometries.clear();
    }
  };
}
