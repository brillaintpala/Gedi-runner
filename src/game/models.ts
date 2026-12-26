import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { vcMat, glowMat, outlineMat, texBasic } from './materials';
import { signTexture } from './textures';

type V3 = [number, number, number];
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler(0, 0, 0, 'YXZ');
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _d = new THREE.Vector3();
const _c = new THREE.Color();
const UP = new THREE.Vector3(0, 1, 0);
const PI = Math.PI;

export interface Built {
  lit: THREE.BufferGeometry;
  glow: THREE.BufferGeometry | null;
}

/** Tiny "model builder": bakes coloured primitives into one merged, vertex-coloured geometry. */
export class B {
  private lit: THREE.BufferGeometry[] = [];
  private glw: THREE.BufferGeometry[] = [];
  private push(geo: THREE.BufferGeometry, color: number, glow: boolean) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    g.applyMatrix4(_m);
    const n = g.attributes.position.count;
    const col = new Float32Array(n * 3);
    _c.set(color);
    for (let i = 0; i < n; i++) {
      col[i * 3] = _c.r;
      col[i * 3 + 1] = _c.g;
      col[i * 3 + 2] = _c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    (glow ? this.glw : this.lit).push(g);
    return this;
  }
  add(geo: THREE.BufferGeometry, color: number, p: V3 = [0, 0, 0], r: V3 = [0, 0, 0], s: V3 | number = 1, glow = false) {
    _e.set(r[0], r[1], r[2], 'YXZ');
    _q.setFromEuler(_e);
    if (typeof s === 'number') _s.set(s, s, s);
    else _s.set(s[0], s[1], s[2]);
    _m.compose(_p.set(p[0], p[1], p[2]), _q, _s);
    return this.push(geo, color, glow);
  }
  /** Places a primitive with its +Y axis pointing along dir. */
  addDir(geo: THREE.BufferGeometry, color: number, p: V3, dir: V3, s: V3 | number = 1, glow = false) {
    _q.setFromUnitVectors(UP, _d.set(dir[0], dir[1], dir[2]).normalize());
    if (typeof s === 'number') _s.set(s, s, s);
    else _s.set(s[0], s[1], s[2]);
    _m.compose(_p.set(p[0], p[1], p[2]), _q, _s);
    return this.push(geo, color, glow);
  }
  build(): Built {
    return { lit: this.lit.length ? mergeGeometries(this.lit)! : new THREE.BufferGeometry(), glow: this.glw.length ? mergeGeometries(this.glw)! : null };
  }
}

const sph = (r = 1, w = 10, h = 7) => new THREE.SphereGeometry(r, w, h);
const cyl = (rt: number, rb: number, h: number, seg = 10) => new THREE.CylinderGeometry(rt, rb, h, seg);
const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const cone = (r: number, h: number, seg = 8) => new THREE.ConeGeometry(r, h, seg);
const tor = (r: number, t: number, arc = PI * 2, ts = 16) => new THREE.TorusGeometry(r, t, 6, ts, arc);
const pyr = (rt: number, rb: number, h: number) => new THREE.CylinderGeometry(rt, rb, h, 4).rotateY(PI / 4);
const shade = (c: number, k = 0.8) => new THREE.Color(c).multiplyScalar(k).getHex();

export function meshes(b: Built, outline = 0, olColor?: number): THREE.Mesh[] {
  const out: THREE.Mesh[] = [new THREE.Mesh(b.lit, vcMat)];
  if (outline > 0) {
    const o = new THREE.Mesh(b.lit, outlineMat(outline, olColor));
    o.userData.ol = true;
    out.push(o);
  }
  if (b.glow) out.push(new THREE.Mesh(b.glow, glowMat));
  return out;
}
function group(b: Built, outline = 0, olColor?: number) {
  const g = new THREE.Group();
  g.add(...meshes(b, outline, olColor));
  return g;
}
const cache = new Map<string, Built>();
function cached(key: string, fn: () => Built): Built {
  let b = cache.get(key);
  if (!b) {
    b = fn();
    cache.set(key, b);
  }
  return b;
}

const GOLD = 0xf5b21c;
const GOLD_HI = 0xffdc55;
const RED = 0xd21f30;
const FR = [0xe63946, 0x2a9d4a, 0xffffff, 0xffd21f];
const EC = { skin: 0x777383, dark: 0x5c5868, pink: 0xdba9aa, tusk: 0xfff4dc, shadow: 0x2b2735 };

// ------------------------------------------------------------------ ELEPHANT
// forehead -> trunk centre line: [y, z, radius]
const FACE: V3[] = [
  [2.95, 0.95, 0.62], [2.62, 1.28, 0.56], [2.25, 1.5, 0.45], [1.85, 1.62, 0.36], [1.45, 1.7, 0.3], [1.08, 1.74, 0.25],
  [0.76, 1.8, 0.21], [0.52, 1.93, 0.18], [0.42, 2.12, 0.155], [0.5, 2.3, 0.135], [0.68, 2.38, 0.12],
];

function miniRider(b: B, z: number, y: number) {
  b.add(sph(0.3, 8, 6), 0xfdfaf0, [0, y + 0.02, z], [0, 0, 0], [1.1, 0.55, 1]);
  b.add(cyl(0.15, 0.2, 0.52, 8), 0x9a6238, [0, y + 0.36, z]);
  b.add(sph(0.16, 8, 6), 0x9a6238, [0, y + 0.76, z]);
  b.add(sph(0.165, 8, 6), 0x1a1a1f, [0, y + 0.81, z - 0.03], [0, 0, 0], [1, 0.8, 1]);
}

function elephantBody(netti: boolean, riders: boolean, baby: boolean): Built {
  const b = new B();
  b.add(cyl(1, 1, 0.02, 18), EC.shadow, [0, 0.012, 0.1], [0, 0, 0], [1.25, 1, 2.3]);
  b.add(sph(1, 14, 10), EC.skin, [0, 2.05, -0.7], [0, 0, 0], [1.0, 0.97, 1.5]);
  b.add(sph(1, 14, 10), EC.skin, [0, 2.55, 0.85], [0, 0, 0], [0.8, 0.8, 0.74]);
  for (const sx of [-1, 1]) b.add(sph(0.37, 10, 8), EC.skin, [sx * 0.27, 3.1, 0.9]);
  const curve = new THREE.CatmullRomCurve3(FACE.map((f) => new THREE.Vector3(0, f[0], f[1])));
  const N = 24;
  const samp: { p: THREE.Vector3; r: number }[] = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const p = curve.getPoint(t);
    const fi = t * (FACE.length - 1);
    const i0 = Math.floor(fi);
    const i1 = Math.min(FACE.length - 1, i0 + 1);
    const r = FACE[i0][2] + (FACE[i1][2] - FACE[i0][2]) * (fi - i0);
    samp.push({ p, r });
    b.add(sph(r, 8, 6), t > 0.9 ? EC.pink : EC.skin, [0, p.y, p.z]);
  }
  // legs + toenails
  for (const sx of [-1, 1])
    for (const z of [0.35, -1.55]) {
      b.add(cyl(0.36, 0.41, 1.7, 10), EC.dark, [sx * 0.56, 0.85, z]);
      for (let k = -1; k <= 1; k++) b.add(sph(0.09, 6, 4), 0xeadccd, [sx * 0.56 + k * 0.2, 0.09, z + 0.37 - Math.abs(k) * 0.06]);
      if (netti && z > 0) b.add(tor(0.42, 0.045, PI * 2, 14), GOLD, [sx * 0.56, 0.42, z], [PI / 2, 0, 0]);
    }
  // eyes
  const er = baby ? 0.17 : 0.105;
  for (const sx of [-1, 1]) {
    b.add(sph(er, 8, 6), 0xffffff, [sx * 0.6, 2.45, 1.31]);
    b.add(sph(er * 0.68, 8, 6), 0x1b1420, [sx * 0.615, 2.45, 1.31 + er * 0.55]);
    b.add(sph(er * 0.26, 5, 4), 0xffffff, [sx * 0.59, 2.45 + er * 0.35, 1.31 + er * 1.1]);
    if (!baby) b.add(box(0.3, 0.05, 0.06), EC.dark, [sx * 0.6, 2.58, 1.36], [0, 0, sx * -0.25]);
  }
  // tail
  b.add(cyl(0.06, 0.04, 1.3, 6), EC.dark, [0, 1.75, -2.2], [-0.12, 0, 0]);
  b.add(sph(0.11, 6, 5), 0x1b1420, [0, 1.08, -2.28], [0, 0, 0], [1, 1.6, 1]);
  if (!baby) {
    for (const sx of [-1, 1]) {
      const dir: V3 = [sx * 0.2, -0.5, 0.84];
      b.addDir(cyl(0.035, 0.1, 1.15, 8), EC.tusk, [sx * 0.42 + dir[0] * 0.5, 1.98 + dir[1] * 0.5, 1.4 + dir[2] * 0.5], dir);
    }
  } else {
    for (let k = 0; k < 4; k++) b.add(cone(0.05, 0.3, 5), EC.dark, [(k - 1.5) * 0.14, 3.5, 0.85], [0, 0, (k - 1.5) * -0.25]);
    b.add(tor(0.84, 0.06, PI * 2, 14), RED, [0, 2.3, 0.32]);
    b.add(sph(0.16, 7, 5), GOLD_HI, [0.62, 1.6, 0.42]);
  }
  if (netti) {
    const K = 14;
    for (let i = 0; i < K; i++) {
      const a = samp[i], c = samp[i + 1];
      const s = i / (K - 1);
      const w = 1.12 - 0.82 * Math.pow(s, 0.8);
      const ty = c.p.y - a.p.y, tz = c.p.z - a.p.z;
      const L = Math.hypot(ty, tz);
      const ny = tz / L, nz = -ty / L;
      const th = Math.atan2(-tz, -ty);
      const off = (a.r + c.r) / 2 + 0.04;
      const py = (a.p.y + c.p.y) / 2 + ny * off, pz = (a.p.z + c.p.z) / 2 + nz * off;
      b.add(box(w + 0.12, L + 0.08, 0.04), RED, [0, py - ny * 0.025, pz - nz * 0.025], [th, 0, 0]);
      b.add(box(w, L + 0.08, 0.05), GOLD, [0, py, pz], [th, 0, 0]);
      const nd = Math.max(1, Math.round(w / 0.24));
      for (let j = 0; j < nd; j++) {
        const x = (j - (nd - 1) / 2) * (w / nd);
        const big = i === 3 && Math.abs(x) < 0.01;
        b.add(sph(big ? 0.19 : 0.085, 6, 4), GOLD_HI, [x, py + ny * 0.03, pz + nz * 0.03], [th, 0, 0], [1, 1, 0.6]);
      }
      for (const sx of [-1, 1]) b.add(sph(0.075, 5, 3), FR[i % 4], [sx * (w / 2 + 0.08), py, pz]);
      if (i === 0) {
        // crown crest
        const th2 = Math.atan2(-ty / L, tz / L);
        b.add(cyl(0.56, 0.56, 0.06, 14), GOLD, [0, py + 0.12, pz - 0.1], [th2, 0, 0]);
        for (let k = 0; k < 7; k++) {
          const an = (k / 6) * PI;
          b.add(sph(0.08, 6, 4), FR[k % 4], [Math.cos(an) * 0.58, py + 0.12 + Math.sin(an) * 0.42, pz - 0.1 - Math.sin(an) * 0.42]);
        }
        b.add(sph(0.14, 7, 5), 0xc2185b, [0, py + 0.62, pz - 0.52]);
      }
      if (i === K - 1) {
        b.add(cone(0.12, 0.34, 7), RED, [0, py - 0.3, pz + 0.02], [PI, 0, 0]);
        b.add(sph(0.09, 6, 4), GOLD_HI, [0, py - 0.1, pz + 0.03]);
      }
    }
    b.add(tor(0.86, 0.04, PI * 2, 18), GOLD, [0, 2.28, 0.3]);
    for (const sx of [-1, 1]) b.add(sph(0.12, 7, 5), GOLD_HI, [sx * 0.7, 1.62, 0.36], [0, 0, 0], [1, 1.25, 1]);
  }
  if (riders) {
    miniRider(b, 0.12, 2.98);
    miniRider(b, -0.55, 3.0);
    miniRider(b, -1.2, 2.96);
    // aalavattom (peacock feather discs)
    for (const sx of [-1, 1]) {
      b.add(cyl(0.025, 0.025, 1.2, 5), 0xd9d9e6, [sx * 0.5, 4.0, -0.55]);
      b.add(cyl(0.42, 0.42, 0.05, 14), 0x12a37a, [sx * 0.5, 4.75, -0.55], [PI / 2, 0, 0]);
      b.add(cyl(0.29, 0.29, 0.07, 12), 0x1f4fd1, [sx * 0.5, 4.75, -0.55], [PI / 2, 0, 0]);
      b.add(cyl(0.13, 0.13, 0.09, 10), GOLD_HI, [sx * 0.5, 4.75, -0.55], [PI / 2, 0, 0]);
      // venchamaram (white whisks)
      b.add(cyl(0.025, 0.025, 0.7, 5), 0xd9d9e6, [sx * 0.62, 3.75, -1.2]);
      b.add(sph(0.24, 8, 6), 0xffffff, [sx * 0.62, 4.25, -1.2], [0, 0, 0], [1, 1.5, 1]);
    }
  }
  return b.build();
}

function earGeo(side: number): Built {
  const b = new B();
  b.add(sph(1, 12, 8), EC.skin, [side * 0.52, -0.2, 0], [0, 0, 0], [0.6, 0.78, 0.1]);
  b.add(sph(1, 10, 6), EC.pink, [side * 0.74, -0.56, 0.035], [0, 0, 0], [0.34, 0.38, 0.09]);
  return b.build();
}

export const KUDA_COLORS = [0xe0162b, 0x0f9d58, 0xff3fa4, 0x2456e6, 0x8e24aa, 0xffb300];
function kudaGeo(color: number): Built {
  const b = new B();
  const L = 2.3;
  b.add(cyl(0.03, 0.03, L, 6), 0xd9d9e6, [0, L / 2, 0]);
  b.add(cyl(0.14, 1.0, 0.42, 16), color, [0, L + 0.1, 0]);
  b.add(sph(0.16, 8, 6), color, [0, L + 0.3, 0], [0, 0, 0], [1, 0.6, 1]);
  b.add(cyl(1.01, 1.01, 0.1, 16), GOLD_HI, [0, L - 0.15, 0]);
  b.add(cyl(0.99, 0.99, 0.2, 16), 0xf1f1f8, [0, L - 0.3, 0]);
  b.add(tor(0.58, 0.03, PI * 2, 16), GOLD_HI, [0, L + 0.11, 0], [PI / 2, 0, 0]);
  b.add(sph(0.09, 6, 5), GOLD_HI, [0, L + 0.44, 0]);
  b.add(cone(0.05, 0.22, 6), GOLD_HI, [0, L + 0.6, 0]);
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * PI * 2;
    b.add(sph(0.06, 5, 4), k % 2 ? GOLD_HI : 0xffffff, [Math.cos(a) * 0.99, L - 0.46, Math.sin(a) * 0.99], [0, 0, 0], [1, 1.5, 1]);
    b.add(sph(0.055, 5, 4), GOLD_HI, [Math.cos(a + 0.26) * 0.8, L + 0.03, Math.sin(a + 0.26) * 0.8]);
  }
  return b.build();
}
export function makeKuda(idx: number): THREE.Group {
  const i = ((idx % KUDA_COLORS.length) + KUDA_COLORS.length) % KUDA_COLORS.length;
  return group(cached('kuda' + i, () => kudaGeo(KUDA_COLORS[i])), 0.035);
}

export type ElephantKind = 'plain' | 'netti' | 'deluxe' | 'baby';
export interface Elephant {
  root: THREE.Group;
  earL: THREE.Group;
  earR: THREE.Group;
  kind: ElephantKind;
}
export function makeElephant(kind: ElephantKind, kudaIdx = 0): Elephant {
  const root = new THREE.Group();
  const baby = kind === 'baby';
  const body = cached('el_' + kind, () => elephantBody(kind === 'netti' || kind === 'deluxe', kind === 'deluxe', baby));
  const ol = baby ? 0.085 : 0.045;
  root.add(...meshes(body, ol));
  const ears: THREE.Group[] = [];
  for (const side of [-1, 1]) {
    const pv = new THREE.Group();
    pv.position.set(side * 0.66, 2.82, 0.76);
    pv.add(...meshes(cached('ear' + side, () => earGeo(side)), ol));
    root.add(pv);
    ears.push(pv);
  }
  if (kind === 'deluxe') {
    const k = makeKuda(kudaIdx);
    k.position.set(0, 3.2, 0.42);
    root.add(k);
  }
  if (baby) root.scale.setScalar(0.36);
  return { root, earL: ears[0], earR: ears[1], kind };
}

// ------------------------------------------------------------------ PICKUPS
export function dungGeo(): Built {
  return cached('dung', () => {
    const b = new B();
    b.add(sph(0.27, 8, 6), 0x8f6d2c, [0, 0.02, 0], [0, 0, 0], [1, 0.86, 1]);
    b.add(sph(0.18, 6, 5), 0x7b5d25, [0.2, -0.07, 0.1]);
    b.add(sph(0.16, 6, 5), 0x846429, [-0.18, -0.08, -0.1]);
    b.add(sph(0.13, 6, 4), 0x9c7a35, [0.02, 0.2, -0.03]);
    b.add(sph(0.06, 5, 4), 0xc9a556, [-0.09, 0.14, 0.17]);
    const straws: V3[] = [[0.3, 0.4, 0.2], [-0.4, 0.5, -0.1], [0.1, 0.6, -0.4], [-0.2, 0.3, 0.5]];
    for (const d of straws) b.addDir(box(0.02, 0.3, 0.02), 0xe9cc6a, [d[0] * 0.5, d[1] * 0.4, d[2] * 0.5], d);
    return b.build();
  });
}

function thottiGeo(): Built {
  const b = new B();
  b.add(cyl(0.04, 0.045, 1.5, 8), 0x8a5a2b, [0, 0, 0]);
  for (const y of [-0.5, 0, 0.45]) b.add(cyl(0.058, 0.058, 0.06, 8), GOLD_HI, [0, y, 0]);
  b.add(cone(0.055, 0.3, 8), 0xe6edf5, [0, 0.9, 0]);
  b.add(tor(0.17, 0.038, PI * 1.15, 12), 0xe6edf5, [0.17, 0.6, 0]);
  b.add(cone(0.045, 0.16, 6), 0xe6edf5, [0.34, 0.53, 0], [PI, 0, 0]);
  return b.build();
}
function boardGeo(): Built {
  const b = new B();
  const n = 9;
  for (let i = 0; i < n; i++) {
    const s = i / (n - 1);
    const z = 0.95 - s * 1.9;
    const w = 0.92 - 0.56 * Math.pow(s, 0.9);
    const L = 1.9 / (n - 1) + 0.02;
    b.add(box(w + 0.1, 0.05, L), RED, [0, 0, z]);
    b.add(box(w, 0.06, L), GOLD, [0, 0.02, z]);
    const nd = Math.max(1, Math.round(w / 0.22));
    for (let j = 0; j < nd; j++) b.add(sph(0.08, 7, 5), GOLD_HI, [(j - (nd - 1) / 2) * (w / nd), 0.06, z], [0, 0, 0], [1, 0.6, 1]);
    for (const sx of [-1, 1]) b.add(sph(0.06, 6, 4), FR[i % 4], [sx * (w / 2 + 0.07), 0.01, z]);
  }
  b.add(cyl(0.5, 0.5, 0.06, 14), GOLD, [0, 0.01, 1.02], [0, 0, 0], [0.92, 1, 0.45]);
  b.add(cone(0.08, 0.3, 6), RED, [0, 0, -1.15], [-PI / 2, 0, 0]);
  b.add(cyl(0.5, 0.3, 0.04, 12), 0x8ff9ff, [0, -0.13, 0], [0, 0, 0], [1, 1, 1.9], true);
  return b.build();
}
function chendaGeo(): Built {
  const b = new B();
  b.add(cyl(0.3, 0.3, 0.62, 14), 0xb5682c, [0, 0, 0]);
  for (const y of [-0.33, 0.33]) {
    b.add(cyl(0.34, 0.34, 0.05, 14), 0xfff3d6, [0, y, 0]);
    b.add(tor(0.34, 0.03, PI * 2, 14), 0x3b2414, [0, y, 0], [PI / 2, 0, 0]);
  }
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * PI * 2;
    b.add(box(0.035, 0.62, 0.035), GOLD_HI, [Math.cos(a) * 0.31, 0, Math.sin(a) * 0.31]);
  }
  b.addDir(cyl(0.02, 0.03, 0.62, 6), 0xf2d6a2, [0.2, 0.6, 0.05], [0.6, 0.8, 0.1]);
  b.addDir(cyl(0.02, 0.03, 0.62, 6), 0xf2d6a2, [-0.2, 0.6, -0.05], [-0.6, 0.8, 0.2]);
  return b.build();
}
export const boardBuilt = () => cached('board', boardGeo);
export const thottiBuilt = () => cached('thotti', thottiGeo);

export type PowerKind = 'thotti' | 'kuda' | 'netti' | 'chenda';
export const POWER_COLOR: Record<PowerKind, number> = { thotti: 0x4cc9f0, kuda: 0xff5fa2, netti: 0xffd21f, chenda: 0xff7b00 };
export function makePickup(kind: PowerKind): THREE.Group {
  const g = new THREE.Group();
  const spin = new THREE.Group();
  spin.name = 'spin';
  let item: THREE.Group;
  if (kind === 'thotti') {
    item = group(thottiBuilt(), 0.035, 0xffffff);
    item.rotation.z = -0.45;
    item.scale.setScalar(1.1);
  } else if (kind === 'kuda') {
    item = makeKuda(2);
    item.scale.setScalar(0.62);
    item.position.y = -0.85;
  } else if (kind === 'netti') {
    item = group(boardBuilt(), 0.035, 0xffffff);
    item.rotation.x = 1.15;
    item.scale.setScalar(0.85);
  } else {
    item = group(cached('chenda', chendaGeo), 0.035, 0xffffff);
    item.rotation.z = 0.35;
    item.scale.setScalar(1.15);
  }
  spin.add(item);
  g.add(spin);
  const ring = cached('ring_' + kind, () => {
    const b = new B();
    b.add(tor(0.85, 0.06, PI * 2, 24), POWER_COLOR[kind], [0, -1.22, 0], [PI / 2, 0, 0], 1, true);
    b.add(tor(0.6, 0.03, PI * 2, 20), 0xffffff, [0, -1.22, 0], [PI / 2, 0, 0], 1, true);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * PI * 2;
      b.add(box(0.05, 0.5, 0.05), POWER_COLOR[kind], [Math.cos(a) * 0.85, -0.95, Math.sin(a) * 0.85], [0, 0, 0], 1, true);
    }
    return b.build();
  });
  const r = new THREE.Mesh(ring.glow!, glowMat);
  r.name = 'ring';
  g.add(r);
  return g;
}

// ------------------------------------------------------------------ OBSTACLES
export function makeGate(): THREE.Group {
  const built = cached('gate', () => {
    const b = new B();
    for (const sx of [-1, 1]) {
      b.add(cyl(0.07, 0.08, 3.3, 7), 0xdcb85c, [sx * 1.08, 1.65, 0]);
      for (const y of [0.8, 1.6, 2.4]) b.add(cyl(0.09, 0.09, 0.06, 7), 0x7a9a3a, [sx * 1.08, y, 0]);
      b.add(sph(0.14, 7, 5), GOLD_HI, [sx * 1.08, 3.36, 0]);
    }
    b.add(box(2.3, 0.92, 0.12), 0xb5121f, [0, 2.28, 0]);
    b.add(box(2.36, 0.08, 0.16), GOLD_HI, [0, 2.76, 0]);
    b.add(box(2.36, 0.08, 0.16), GOLD_HI, [0, 1.8, 0]);
    // kuruthola (tender palm leaf) strips + marigold
    for (let k = 0; k < 15; k++) {
      const x = -1.0 + (k / 14) * 2.0;
      const len = k % 2 ? 0.5 : 0.34;
      b.add(box(0.07, len, 0.03), k % 2 ? 0xe8f08a : 0xcfe36a, [x, 1.76 - len / 2, 0.05], [0, 0, (k % 3 - 1) * 0.08]);
      if (k % 2 === 0) b.add(sph(0.075, 6, 4), k % 4 ? 0xff9f1c : 0xffd21f, [x, 1.78, 0.1]);
    }
    return b.build();
  });
  const g = group(built, 0.035);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 0.74), texBasic(gateSign()));
  sign.position.set(0, 2.28, 0.075);
  g.add(sign);
  return g;
}
let _gateSign: THREE.Texture | null = null;
const gateSign = () => (_gateSign ??= signTexture('↓ കുനിഞ്ഞോ ↓', '#b5121f', '#fff3b0', '#ffd43b', 512, 180));

export function makeBarricade(): THREE.Group {
  const built = cached('barr', () => {
    const b = new B();
    for (const sx of [-1, 1]) {
      b.addDir(cyl(0.04, 0.04, 1.15, 6), 0x9aa3ad, [sx * 0.92, 0.55, 0.2], [0, 1, -0.38]);
      b.addDir(cyl(0.04, 0.04, 1.15, 6), 0x9aa3ad, [sx * 0.92, 0.55, -0.2], [0, 1, 0.38]);
    }
    for (let k = 0; k < 8; k++) {
      const x = -0.875 + k * 0.25;
      b.add(box(0.25, 0.26, 0.07), k % 2 ? 0x24202b : 0xffd21f, [x, 0.9, 0]);
      b.add(box(0.25, 0.2, 0.07), k % 2 ? 0xffd21f : 0x24202b, [x, 0.5, 0]);
    }
    b.add(sph(0.11, 7, 5), 0xff3b30, [0, 1.12, 0], [0, 0, 0], 1, true);
    b.add(cyl(1, 1, 0.02, 12), EC.shadow, [0, 0.012, 0], [0, 0, 0], [1.05, 1, 0.3]);
    return b.build();
  });
  return group(built, 0.035);
}

// ------------------------------------------------------------------ HUMANS
export interface HumanOpts {
  skin: number;
  shirt: number;
  mundu: number;
  border: number;
  hair: number;
  stache: number;
  band?: number;
  towel?: boolean;
  chain?: boolean;
  prop: 'scissors' | 'stick';
  angry?: boolean;
}
export const GEDI: HumanOpts = { skin: 0xd9955c, shirt: 0xffd21f, mundu: 0xfdfaf0, border: 0xe0a81a, hair: 0x16131c, stache: 0x16131c, band: 0xe1262d, chain: true, prop: 'scissors' };
export const PAPPAN: HumanOpts = { skin: 0x7a4a2a, shirt: 0x8d8248, mundu: 0xe8731f, border: 0x5b3a8a, hair: 0x8f8f96, stache: 0xd9d9de, towel: true, prop: 'stick', angry: true };

export interface Human {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  armL: THREE.Group;
  armR: THREE.Group;
  thL: THREE.Group;
  thR: THREE.Group;
  shL: THREE.Group;
  shR: THREE.Group;
}
export interface Pose {
  by: number; brx: number; bry: number; brz: number; hx: number;
  alx: number; alz: number; arx: number; arz: number;
  tl: number; tr: number; sl: number; sr: number;
}
export const zeroPose = (): Pose => ({ by: 0, brx: 0, bry: 0, brz: 0, hx: 0, alx: 0, alz: -0.06, arx: 0, arz: 0.06, tl: 0, tr: 0, sl: 0, sr: 0 });

export function applyPose(h: Human, p: Pose, k: number) {
  const L = (a: number, b: number) => a + (b - a) * k;
  h.body.position.y = L(h.body.position.y, 0.92 + p.by);
  h.body.rotation.x = L(h.body.rotation.x, p.brx);
  h.body.rotation.y = L(h.body.rotation.y, p.bry);
  h.body.rotation.z = L(h.body.rotation.z, p.brz);
  h.head.rotation.x = L(h.head.rotation.x, p.hx);
  h.armL.rotation.x = L(h.armL.rotation.x, p.alx);
  h.armL.rotation.z = L(h.armL.rotation.z, p.alz);
  h.armR.rotation.x = L(h.armR.rotation.x, p.arx);
  h.armR.rotation.z = L(h.armR.rotation.z, p.arz);
  h.thL.rotation.x = L(h.thL.rotation.x, p.tl);
  h.thR.rotation.x = L(h.thR.rotation.x, p.tr);
  h.shL.rotation.x = L(h.shL.rotation.x, p.sl);
  h.shR.rotation.x = L(h.shR.rotation.x, p.sr);
}

export function makeHuman(o: HumanOpts): Human {
  const OL = 0.022;
  const root = new THREE.Group();
  const body = new THREE.Group();
  body.position.y = 0.92;
  root.add(body);
  const part = (b: B, x = 0, y = 0, z = 0, parent: THREE.Object3D = body) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.add(...meshes(b.build(), OL));
    parent.add(g);
    return g;
  };
  // torso + folded mundu
  let b = new B();
  b.add(cyl(0.235, 0.3, 0.44, 12), o.mundu, [0, -0.2, 0], [0, 0, 0], [1, 1, 0.84]);
  b.add(cyl(0.306, 0.306, 0.055, 12), o.border, [0, -0.4, 0], [0, 0, 0], [1, 1, 0.84]);
  b.add(box(0.1, 0.32, 0.04), o.mundu, [0.05, -0.17, -0.235], [0, 0, 0.1]);
  b.add(box(0.03, 0.32, 0.045), o.border, [0.105, -0.17, -0.24], [0, 0, 0.1]);
  b.add(cyl(0.26, 0.236, 0.56, 12), o.shirt, [0, 0.29, 0], [0, 0, 0], [1, 1, 0.76]);
  for (const sx of [-1, 1]) b.add(sph(0.115, 8, 6), o.shirt, [sx * 0.25, 0.5, 0]);
  b.add(cyl(0.075, 0.085, 0.14, 8), o.skin, [0, 0.62, 0]);
  b.add(tor(0.1, 0.032, PI * 2, 12), shade(o.shirt, 0.82), [0, 0.575, 0], [PI / 2, 0, 0]);
  if (o.chain) b.add(tor(0.11, 0.014, PI * 2, 12), 0xffc61a, [0, 0.5, -0.1], [PI / 2 - 0.95, 0, 0]);
  if (o.towel) {
    b.add(box(0.14, 0.44, 0.05), 0xfaf6ea, [-0.19, 0.36, -0.2]);
    b.add(box(0.14, 0.38, 0.05), 0xfaf6ea, [-0.19, 0.4, 0.2]);
    b.add(box(0.145, 0.07, 0.44), 0xfaf6ea, [-0.19, 0.59, 0]);
    b.add(box(0.145, 0.03, 0.055), 0xb5121f, [-0.19, 0.2, -0.2]);
    b.add(box(0.145, 0.03, 0.055), 0xb5121f, [-0.19, 0.26, 0.2]);
  }
  part(b);
  // head (face looks towards -z)
  b = new B();
  b.add(sph(0.215, 12, 10), o.skin, [0, 0.2, 0], [0, 0, 0], [1, 1.05, 1]);
  for (const sx of [-1, 1]) b.add(sph(0.05, 6, 5), o.skin, [sx * 0.215, 0.18, 0.01]);
  b.add(sph(0.232, 12, 9), o.hair, [0, 0.255, 0.04], [0, 0, 0], [1, 0.95, 1]);
  if (!o.angry) {
    for (let k = 0; k < 5; k++) b.add(cone(0.075, 0.2, 5), o.hair, [(k - 2) * 0.085, 0.44, -0.08 + Math.abs(k - 2) * 0.03], [-0.5, 0, (k - 2) * -0.3]);
    for (let k = 0; k < 4; k++) b.add(cone(0.06, 0.15, 5), o.hair, [(k - 1.5) * 0.09, 0.33, -0.19], [PI - 0.3, 0, (k - 1.5) * 0.2]);
  } else {
    b.add(sph(0.12, 8, 6), o.skin, [0, 0.4, -0.06], [0, 0, 0], [1.2, 0.5, 1]);
  }
  if (o.band) {
    b.add(tor(0.222, 0.04, PI * 2, 16), o.band, [0, 0.3, 0.0], [PI / 2 + 0.12, 0, 0]);
    b.add(box(0.07, 0.05, 0.3), o.band, [0.05, 0.25, 0.36], [0.5, 0.2, 0]);
    b.add(box(0.07, 0.05, 0.26), o.band, [-0.04, 0.22, 0.34], [0.75, -0.2, 0]);
  }
  for (const sx of [-1, 1]) {
    b.add(sph(0.052, 8, 6), 0xffffff, [sx * 0.085, 0.2, -0.188], [0, 0, 0], [1, 1.25, 0.4]);
    b.add(sph(0.032, 7, 5), 0x16131c, [sx * 0.085, 0.195, -0.205], [0, 0, 0], [1, 1.3, 0.4]);
    b.add(sph(0.012, 5, 4), 0xffffff, [sx * 0.075, 0.215, -0.218]);
    b.add(box(0.1, 0.026, 0.02), o.hair, [sx * 0.085, 0.29, -0.2], [0, 0, sx * (o.angry ? 0.45 : -0.2)]);
    b.add(sph(0.058, 7, 5), o.stache, [sx * 0.05, 0.1, -0.2], [0, 0, sx * -0.35], o.angry ? [1.7, 0.6, 0.6] : [1.35, 0.5, 0.55]);
  }
  b.add(sph(0.032, 6, 5), shade(o.skin, 0.88), [0, 0.15, -0.215]);
  b.add(box(o.angry ? 0.07 : 0.1, o.angry ? 0.05 : 0.03, 0.012), o.angry ? 0x5a1a1a : 0xffffff, [0, 0.055, -0.197]);
  const head = part(b, 0, 0.66, 0);
  // arms: fixed elbow bend, forearm points forward
  const mkArm = (side: number) => {
    const a = new B();
    a.add(cyl(0.088, 0.082, 0.2, 8), o.shirt, [0, -0.09, 0]);
    a.add(cyl(0.062, 0.058, 0.3, 8), o.skin, [0, -0.22, 0]);
    a.add(sph(0.06, 6, 5), o.skin, [0, -0.37, 0]);
    const dir: V3 = [0, -0.26, -0.97];
    a.addDir(cyl(0.05, 0.056, 0.3, 8), o.skin, [0, -0.37 + dir[1] * 0.15, dir[2] * 0.15], dir);
    const fy = -0.37 + dir[1] * 0.33, fz = dir[2] * 0.33;
    a.add(sph(0.07, 7, 5), o.skin, [0, fy, fz]);
    if (side > 0 && o.prop === 'stick') a.addDir(cyl(0.02, 0.028, 1.35, 6), 0x7a4b22, [0, fy - 0.03, fz - 0.5], [0, -0.06, -1]);
    if (side > 0 && o.prop === 'scissors') {
      a.addDir(box(0.03, 0.34, 0.012), 0xe6edf5, [0.03, fy, fz - 0.2], [0.22, 0, -1]);
      a.addDir(box(0.03, 0.34, 0.012), 0xe6edf5, [-0.03, fy, fz - 0.2], [-0.22, 0, -1]);
      a.add(tor(0.04, 0.014, PI * 2, 8), 0xe1262d, [0.05, fy, fz + 0.02], [PI / 2, 0, 0]);
      a.add(tor(0.04, 0.014, PI * 2, 8), 0xe1262d, [-0.05, fy, fz + 0.02], [PI / 2, 0, 0]);
    }
    if (side < 0 && o.prop === 'scissors') {
      // the stolen tail hair!
      for (let k = 0; k < 5; k++) a.addDir(cone(0.022, 0.5, 4), 0x16131c, [(k - 2) * 0.03, fy - 0.27, fz + (k % 2) * 0.03], [(k - 2) * 0.12, -1, 0.1]);
    }
    return part(a, side * 0.3, 0.5, 0);
  };
  const armL = mkArm(-1);
  const armR = mkArm(1);
  const mkLeg = (side: number) => {
    const t = new B();
    t.add(cyl(0.088, 0.07, 0.42, 8), o.skin, [0, -0.2, 0]);
    t.add(sph(0.07, 6, 5), o.skin, [0, -0.4, 0]);
    const th = part(t, side * 0.115, -0.05, 0);
    const s = new B();
    s.add(cyl(0.066, 0.05, 0.42, 8), o.skin, [0, -0.21, 0]);
    s.add(box(0.095, 0.055, 0.22), o.skin, [0, -0.425, -0.05]);
    s.add(box(0.11, 0.03, 0.27), 0x2b2028, [0, -0.458, -0.05]);
    const sh = part(s, 0, -0.4, 0, th);
    return [th, sh];
  };
  const [thL, shL] = mkLeg(-1);
  const [thR, shR] = mkLeg(1);
  return { root, body, head, armL, armR, thL, thR, shL, shR };
}

// ------------------------------------------------------------------ SCENERY (all prefabs face +x = towards the road)
const WALLS = [0xfff0cf, 0xffe1a8, 0xbfe9df, 0xffcabd, 0xd7e6ff, 0xfff8ea, 0xe5d4ff];
const SIGN_BG = ['#c1121f', '#1d4ed8', '#0f766e', '#7e22ce', '#b45309', '#be185d'];
export function makeShop(i: number, sign: string): THREE.Group {
  const D = 5, W = 6.6, H = 3.2;
  const wall = WALLS[i % WALLS.length];
  const built = cached('shop' + (i % WALLS.length), () => {
    const b = new B();
    const S2 = Math.SQRT2;
    b.add(box(D + 1.6, 0.3, W + 0.8), 0xb7a692, [0.4, 0.15, 0]);
    b.add(box(D, H, W), wall, [0, 0.3 + H / 2, 0]);
    b.add(box(D + 0.05, 0.55, W + 0.05), shade(wall, 0.84), [0, 0.58, 0]);
    b.add(box(0.12, 2.1, 1.2), 0x6b3f22, [D / 2, 1.35, -1.6]);
    b.add(box(0.16, 2.1, 0.08), 0x4a2a14, [D / 2, 1.35, -1.6]);
    b.add(box(0.12, 1.15, 1.8), 0x2f4a66, [D / 2, 1.95, 1.2]);
    b.add(box(0.18, 1.25, 0.1), 0x6b3f22, [D / 2, 1.95, 1.2]);
    b.add(box(0.18, 0.1, 1.9), 0x6b3f22, [D / 2, 1.95, 1.2]);
    b.add(box(0.7, 0.9, 2.3), 0x8d5a2b, [D / 2 + 0.5, 0.75, 1.2]);
    const jars = [0xff8fab, 0xffd166, 0x8ecae6];
    for (let k = 0; k < 3; k++) b.add(cyl(0.15, 0.15, 0.32, 8), jars[k], [D / 2 + 0.5, 1.36, 0.6 + k * 0.6]);
    for (let k = 0; k < 7; k++) b.add(sph(0.09, 6, 4), 0xffd43b, [D / 2 + 0.8 + (k % 2) * 0.1, 2.55 - k * 0.09, -0.3 + (k % 3) * 0.08], [0, 0, 0], [1, 1.7, 1]);
    b.add(cyl(0.015, 0.015, 0.5, 5), 0x6b4f2a, [D / 2 + 0.85, 2.9, -0.24]);
    for (const z of [-W / 2 + 0.3, W / 2 - 0.3]) b.add(cyl(0.1, 0.13, 2.9, 8), 0x6b3f22, [D / 2 + 1.05, 1.75, z]);
    b.add(pyr(0.66, 1, 1.1), 0xcc5a31, [0.25, 0.3 + H + 0.45, 0], [0, 0, 0], [(D + 2.7) / S2, 1, (W + 1.8) / S2]);
    b.add(box(D * 0.62, 0.7, W * 0.62), wall, [0.25, 0.3 + H + 1.2, 0]);
    b.add(pyr(0.05, 1, 1.5), 0xb5472a, [0.25, 0.3 + H + 2.25, 0], [0, 0, 0], [(D * 0.62 + 1.5) / S2, 1, (W * 0.62 + 1.5) / S2]);
    b.add(sph(0.17, 6, 5), GOLD_HI, [0.25, 0.3 + H + 3.05, 0]);
    return b.build();
  });
  const g = group(built, 0.06);
  const s = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 1.05), texBasic(signTexture(sign, SIGN_BG[i % SIGN_BG.length], '#fff7d6')));
  s.rotation.y = PI / 2;
  s.position.set(D / 2 + 1.5, 3.3, 0);
  g.add(s);
  return g;
}

export function makeCoconut(v: number): THREE.Group {
  const built = cached('coco' + (v % 3), () => {
    const b = new B();
    const n = 7, lean = 0.05 + (v % 3) * 0.035;
    let x = 0, y = 0;
    for (let i = 0; i < n; i++) {
      const dx = lean * (i + 1) * 0.9;
      b.addDir(cyl(0.19 - i * 0.012, 0.21 - i * 0.012, 1.34, 7), i % 2 ? 0x9a7b56 : 0x8a6c4a, [x + dx / 2, y + 0.62, 0], [dx, 1.25, 0]);
      x += dx;
      y += 1.25;
    }
    const greens = [0x2f9e44, 0x37b24d, 0x40c057];
    for (let k = 0; k < 9; k++) {
      const leaf = sph(1, 7, 4).scale(0.36, 0.07, 1.5).translate(0, 0, 1.45);
      b.add(leaf, greens[k % 3], [x, y + 0.1, 0], [0.32 + (k % 3) * 0.2, (k / 9) * PI * 2, 0]);
    }
    for (let k = 0; k < 4; k++) b.add(sph(0.2, 6, 5), k % 2 ? 0xffa000 : 0x8bc34a, [x + Math.cos(k * 1.6) * 0.26, y - 0.18, Math.sin(k * 1.6) * 0.26]);
    return b.build();
  });
  return group(built);
}
export function makeBanana(): THREE.Group {
  const built = cached('banana', () => {
    const b = new B();
    b.add(cyl(0.11, 0.16, 1.9, 7), 0x9ccc65, [0, 0.95, 0]);
    for (let k = 0; k < 6; k++) {
      const leaf = sph(1, 7, 4).scale(0.42, 0.05, 1.05).translate(0, 0, 1.0);
      b.add(leaf, k % 2 ? 0x66bb6a : 0x81c784, [0, 1.85, 0], [-0.5 + (k % 3) * 0.42, (k / 6) * PI * 2, 0]);
    }
    for (let k = 0; k < 5; k++) b.add(sph(0.07, 5, 4), 0xffd43b, [0.2, 1.5 - k * 0.07, 0.1 * (k % 2)], [0, 0, 0], [1, 1.6, 1]);
    return b.build();
  });
  return group(built);
}

const SHIRTS = [0xff595e, 0xffca3a, 0x8ac926, 0x1982c4, 0x6a4c93, 0xff924c, 0xffffff, 0x52b69a, 0xf15bb5];
const SKINS = [0xc98a5b, 0xb5774a, 0x9c623a, 0xd9a06f];
function person(b: B, x: number, z: number, shirt: number, skin: number, mundu: number, up: boolean) {
  b.add(cyl(0.2, 0.25, 0.82, 7), mundu, [x, 0.41, z]);
  b.add(cyl(0.24, 0.21, 0.62, 7), shirt, [x, 1.1, z], [0, 0, 0], [0.76, 1, 1]);
  b.add(sph(0.19, 8, 6), skin, [x, 1.62, z]);
  b.add(sph(0.2, 8, 6), 0x1a1a1f, [x - 0.04, 1.68, z], [0, 0, 0], [1, 0.8, 1]);
  if (up) {
    b.addDir(cyl(0.05, 0.05, 0.6, 5), skin, [x + 0.1, 1.6, z - 0.3], [0.3, 1, -0.25]);
    b.addDir(cyl(0.05, 0.05, 0.6, 5), skin, [x + 0.1, 1.6, z + 0.3], [0.3, 1, 0.25]);
  }
}
export function makeCrowd(v: number): THREE.Group {
  const built = cached('crowd' + (v % 3), () => {
    const b = new B();
    let s = 3 + (v % 3) * 7;
    const r = () => ((s = (s * 16807) % 2147483647), s / 2147483647);
    for (let i = 0; i < 11; i++) {
      const row = i % 2;
      person(b, -row * 0.75 + r() * 0.2, -3.2 + i * 0.64 + r() * 0.2, SHIRTS[Math.floor(r() * SHIRTS.length)], SKINS[Math.floor(r() * 4)], r() < 0.65 ? 0xfdfaf0 : 0x33415c, r() < 0.4);
    }
    // balloon seller
    b.add(cyl(0.025, 0.025, 2.6, 5), 0x8a6c4a, [-0.4, 1.6, 3.4]);
    const bal = [0xff595e, 0xffca3a, 0x1982c4, 0x8ac926, 0xf15bb5, 0xff924c, 0x9b5de5];
    for (let k = 0; k < 7; k++) b.add(sph(0.27, 8, 6), bal[k], [-0.4 + Math.cos(k * 0.9) * 0.4, 2.9 + (k % 3) * 0.36, 3.4 + Math.sin(k * 0.9) * 0.4], [0, 0, 0], [1, 1.15, 1]);
    return b.build();
  });
  return group(built, 0.03);
}
export function makeMelam(): THREE.Group {
  const built = cached('melam', () => {
    const b = new B();
    for (let i = 0; i < 7; i++) {
      const z = -3 + i;
      person(b, 0, z, SKINS[i % 4], SKINS[i % 4], 0xfdfaf0, false);
      b.add(cyl(0.255, 0.255, 0.06, 7), GOLD, [0, 0.12, z]);
      b.add(cyl(0.2, 0.2, 0.5, 10), 0xb5682c, [0.36, 0.95, z], [0, 0, -0.35]);
      b.add(cyl(0.22, 0.22, 0.04, 10), 0xfff3d6, [0.45, 1.19, z], [0, 0, -0.35]);
      b.addDir(cyl(0.015, 0.02, 0.4, 5), 0xf2d6a2, [0.4, 1.42, z - 0.12], [0.5, -1, 0.3]);
      b.addDir(cyl(0.015, 0.02, 0.4, 5), 0xf2d6a2, [0.4, 1.42, z + 0.12], [0.5, -1, -0.3]);
    }
    for (let i = 0; i < 3; i++) {
      const z = -2 + i * 2;
      person(b, -0.95, z, SKINS[(i + 1) % 4], SKINS[(i + 1) % 4], 0xfdfaf0, true);
      b.add(tor(0.5, 0.045, PI * 1.1, 14), GOLD_HI, [-0.6, 2.2, z], [0, 0, 0.3]);
      b.add(cone(0.12, 0.2, 8), GOLD_HI, [-0.12, 2.36, z], [0, 0, -0.2]);
    }
    return b.build();
  });
  return group(built, 0.03);
}
export function makeLamp(): THREE.Group {
  const built = cached('lamp', () => {
    const b = new B();
    b.add(cyl(0.5, 0.65, 0.35, 10), 0x8d6a22, [0, 0.17, 0]);
    b.add(cyl(0.09, 0.13, 5.2, 8), 0xa97c25, [0, 2.9, 0]);
    for (let t = 0; t < 6; t++) {
      const y = 1.0 + t * 0.78, r = 0.8 - t * 0.1;
      b.add(cyl(r, r * 0.7, 0.09, 12), 0xc9952e, [0, y, 0]);
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * PI * 2 + t * 0.4;
        b.add(sph(0.085, 5, 4), 0xffb347, [Math.cos(a) * r, y + 0.13, Math.sin(a) * r], [0, 0, 0], [1, 1.6, 1], true);
      }
    }
    b.add(sph(0.16, 6, 5), 0xffe08a, [0, 5.7, 0], [0, 0, 0], [1, 1.7, 1], true);
    return b.build();
  });
  return group(built);
}
export function makeTemple(): THREE.Group {
  const built = cached('temple', () => {
    const b = new B();
    const S2 = Math.SQRT2;
    const roof = 0xb84a2b, wall = 0xfff6e3, wood = 0x7a4a26;
    b.add(box(11, 0.6, 9), 0xb7a692, [0, 0.3, 0]);
    b.add(box(9.4, 3.8, 7.4), wall, [0, 2.5, 0]);
    b.add(box(9.5, 0.9, 7.5), wood, [0, 3.7, 0]);
    b.add(box(0.2, 2.4, 1.7), wood, [4.7, 1.8, 0]);
    b.add(pyr(0.6, 1, 1.9), roof, [0, 5.3, 0], [0, 0, 0], [13 / S2, 1, 11 / S2]);
    b.add(box(5.8, 2.2, 4.6), wall, [0, 7.1, 0]);
    b.add(box(5.9, 0.6, 4.7), wood, [0, 7.7, 0]);
    b.add(pyr(0.55, 1, 1.6), roof, [0, 8.9, 0], [0, 0, 0], [8.6 / S2, 1, 7.2 / S2]);
    b.add(box(3, 1.3, 2.4), wall, [0, 10.2, 0]);
    b.add(pyr(0.04, 1, 2.2), roof, [0, 11.9, 0], [0, 0, 0], [5.2 / S2, 1, 4.4 / S2]);
    b.add(sph(0.32, 8, 6), GOLD_HI, [0, 13.1, 0]);
    b.add(cone(0.14, 0.9, 6), GOLD_HI, [0, 13.7, 0]);
    // vilakkumadam: rows of oil lamps
    for (let r = 0; r < 3; r++) for (let k = 0; k < 14; k++) b.add(box(0.1, 0.16, 0.16), 0xffc15e, [4.76, 1.2 + r * 0.8, -3.4 + k * 0.52], [0, 0, 0], 1, true);
    for (let k = 0; k < 9; k++) b.add(box(0.1, 0.16, 0.16), 0xffc15e, [2.96, 6.6, -2 + k * 0.5], [0, 0, 0], 1, true);
    // kodimaram (golden flag mast)
    b.add(cyl(0.16, 0.2, 10, 8), GOLD, [7.2, 5, 3]);
    b.add(cyl(0.5, 0.6, 0.5, 8), 0xb7a692, [7.2, 0.25, 3]);
    b.add(cone(0.3, 0.7, 8), GOLD_HI, [7.2, 10.3, 3]);
    return b.build();
  });
  return group(built, 0.07);
}
export function makePandal(text: string): THREE.Group {
  const built = cached('pandal', () => {
    const b = new B();
    const cream = 0xfff3d9;
    const bulbs = [0xff4d6d, 0xffd60a, 0x4cc9f0, 0x80ed99, 0xff9f1c, 0xf72585];
    let n = 0;
    const bulb = (x: number, y: number, z = 0.45) => b.add(box(0.2, 0.2, 0.12), bulbs[n++ % bulbs.length], [x, y, z], [0, 0, 0], 1, true);
    for (const sx of [-1, 1]) {
      b.add(box(1.5, 12, 1.2), cream, [sx * 7.6, 6, 0]);
      b.add(box(1.7, 0.5, 1.4), 0xc2185b, [sx * 7.6, 0.25, 0]);
      b.add(box(1.7, 0.4, 1.4), 0x1d4ed8, [sx * 7.6, 8.2, 0]);
      b.add(pyr(0.05, 1, 1.6), 0xc2185b, [sx * 7.6, 12.8, 0], [0, 0, 0], [1.5, 1, 1.3]);
      b.add(sph(0.22, 6, 5), GOLD_HI, [sx * 7.6, 13.7, 0]);
      for (let k = 0; k < 22; k++) {
        bulb(sx * 7.6 - 0.62, 0.6 + k * 0.52, 0.62);
        bulb(sx * 7.6 + 0.62, 0.6 + k * 0.52, 0.62);
      }
    }
    const tiers: [number, number, number, number][] = [[16.6, 2.4, 10.4, 0xfff3d9], [12, 1.7, 12.45, 0xc2185b], [8, 1.6, 14.1, 0x1d4ed8], [4.4, 1.5, 15.65, 0x0f9d58]];
    for (const [w, h, y, col] of tiers) {
      b.add(box(w, h, 0.9), col, [0, y, 0]);
      const cnt = Math.floor(w / 0.5);
      for (let k = 0; k <= cnt; k++) {
        bulb(-w / 2 + (k / cnt) * w, y + h / 2 - 0.12);
        bulb(-w / 2 + (k / cnt) * w, y - h / 2 + 0.12);
      }
    }
    b.add(pyr(0.05, 1, 1.6), GOLD, [0, 17.2, 0], [0, 0, 0], [2.4, 1, 0.8]);
    b.add(sph(0.3, 7, 5), GOLD_HI, [0, 18.2, 0]);
    return b.build();
  });
  const g = group(built, 0.07);
  const s = new THREE.Mesh(new THREE.PlaneGeometry(11.5, 1.75), texBasic(signTexture(text, '#7a0c1e', '#ffe066', '#ffd43b', 1024, 156)));
  s.position.set(0, 10.4, 0.47);
  g.add(s);
  return g;
}
export function makeFlags(): THREE.Group {
  const built = cached('flags', () => {
    const b = new B();
    const cols = [0xe63946, 0xffd21f, 0x2a9d4a, 0x2456e6, 0xff7b00, 0xf15bb5];
    for (const sx of [-1, 1]) b.add(cyl(0.07, 0.09, 7, 6), 0xdcb85c, [sx * 6.6, 3.5, 0]);
    const N = 21;
    for (let k = 0; k < N; k++) {
      const t = k / (N - 1);
      const x = -6.6 + t * 13.2;
      const y = 7 - Math.sin(t * PI) * 1.0;
      b.add(cone(0.3, 0.6, 3), cols[k % cols.length], [x, y - 0.32, 0], [PI, 0, 0], [1, 1, 0.12]);
      if (k < N - 1) {
        const t2 = (k + 1) / (N - 1);
        const y2 = 7 - Math.sin(t2 * PI) * 1.0;
        b.addDir(cyl(0.02, 0.02, 0.7, 4), 0x5a4632, [x + 0.33, (y + y2) / 2, 0], [0.66, y2 - y, 0]);
      }
    }
    return b.build();
  });
  return group(built);
}
