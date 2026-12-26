import * as THREE from 'three';
import { bendU, bend, skyMaterial, texToon, outlineMat, vcMat } from './materials';
import * as M from './models';
import * as T from './textures';
import { Sound } from './audio';
import { LINES, type Who } from './lines';

export type Phase = 'menu' | 'intro' | 'run' | 'dying' | 'over';
export type PowerKind = M.PowerKind;
export interface Hud {
  score: number;
  dung: number;
  mult: number;
  powers: Record<PowerKind, number>;
  close: boolean;
  speed: number;
}
export interface Result {
  score: number;
  dung: number;
  dist: number;
  record: boolean;
}
export interface Callbacks {
  onHud(h: Hud): void;
  onSay(who: Who, text: string, dur: number): void;
  onToast(kind: PowerKind | 'milestone' | 'snip'): void;
  onOver(r: Result): void;
  onHint(kind: 'up' | 'down'): void;
}
export type Action = 'left' | 'right' | 'up' | 'down';

type ObType = 'aana' | 'kutty' | 'gate' | 'barr';
interface Proto {
  obj: THREE.Object3D;
  el?: M.Elephant;
}
interface Ob extends Proto {
  type: ObType;
  key: string;
  lane: number;
  x: number;
  z: number;
  hit: boolean;
  aside: number;
  tip: number;
  ph: number;
  coached?: boolean;
}
interface Coin {
  x: number;
  y: number;
  z: number;
  ph: number;
}
interface Pick {
  kind: PowerKind;
  x: number;
  y: number;
  z: number;
  obj: THREE.Group;
}

const LANE = 2.4;
const GRAV = 36;
const JUMP = 12.6;
const SLOT = 8;
const SLOTS = 27;
const PERIOD = SLOT * SLOTS;
const MAXC = 260;
const V0 = 13.5;
const VMAX = 31;
export const DUR: Record<PowerKind, number> = { thotti: 11, kuda: 8.5, netti: 14, chenda: 12 };
const laneX = (l: number) => (l - 1) * LANE;
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const smooth = (k: number) => {
  const x = clamp(k, 0, 1);
  return x * x * (3 - 2 * x);
};
const rnd = Math.random;

const LAYOUT = ['STCSETSMTSG_CSTSETCSTMSTSCT', 'TSESCTSG_TMSCTSESTCSTSMTSCE'];
const SIGNS = ['ചായക്കട', 'തൃശ്ശൂർ ബേക്കറി', 'പൂരം സ്റ്റോഴ്സ്', 'ആനച്ചന്തം ജ്വല്ലറി', 'ഗഡീസ് തട്ടുകട', 'പടക്കക്കട', 'പുലിക്കളി ക്ലബ്', 'വെള്ളേപ്പം', 'ലോട്ടറി', 'കുട & ചമയം', 'റൗണ്ട് കൂൾബാർ', 'സ്വരാജ് ഹോട്ടൽ'];

interface Key {
  t: number; top: number; hor: number; fog: number; hemi: number; sun: number; sunCol: number; cloud: number; stars: number; sy: number;
}
const DAY = { top: 0x1e7bff, hor: 0xbdeaff, fog: 0xc9ecff, hemi: 1.75, sun: 2.05, sunCol: 0xfff1d0, cloud: 0xffffff, stars: 0, sy: 0.3 };
const DUSK = { top: 0x4a3fb5, hor: 0xffa95e, fog: 0xffbe8a, hemi: 1.5, sun: 1.8, sunCol: 0xffa25e, cloud: 0xffc9b0, stars: 0, sy: 0.07 };
const NIGHT = { top: 0x0a0f38, hor: 0x35327e, fog: 0x262a66, hemi: 1.12, sun: 1.0, sunCol: 0xb4c0ff, cloud: 0x6f78c0, stars: 1, sy: 0.3 };
const KEYS: Key[] = [{ t: 0, ...DAY }, { t: 0.36, ...DAY }, { t: 0.48, ...DUSK }, { t: 0.58, ...NIGHT }, { t: 0.9, ...NIGHT }, { t: 1, ...DAY }];

class Particles {
  pts: THREE.Points;
  private pos: Float32Array;
  private col: Float32Array;
  private base: Float32Array;
  private vel: Float32Array;
  private life: Float32Array;
  private max: Float32Array;
  private cur = 0;
  constructor(private n: number, size: number, tex: THREE.Texture, private grav: number, private scroll: boolean, bent: boolean) {
    this.pos = new Float32Array(n * 3).fill(-999);
    this.col = new Float32Array(n * 3);
    this.base = new Float32Array(n * 3);
    this.vel = new Float32Array(n * 3);
    this.life = new Float32Array(n);
    this.max = new Float32Array(n).fill(1);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    const m = new THREE.PointsMaterial({ size, map: tex, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    this.pts = new THREE.Points(g, bent ? bend(m) : m);
    this.pts.frustumCulled = false;
  }
  emit(x: number, y: number, z: number, vx: number, vy: number, vz: number, c: THREE.Color, life: number) {
    const i = this.cur;
    this.cur = (this.cur + 1) % this.n;
    this.pos.set([x, y, z], i * 3);
    this.vel.set([vx, vy, vz], i * 3);
    this.base.set([c.r, c.g, c.b], i * 3);
    this.life[i] = life;
    this.max[i] = life;
  }
  burst(x: number, y: number, z: number, n: number, c: THREE.Color, sp: number, life: number, up = 0) {
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2, e = Math.acos(rnd() * 2 - 1), s = sp * (0.5 + rnd() * 0.5);
      this.emit(x, y, z, Math.sin(e) * Math.cos(a) * s, Math.cos(e) * s + up, Math.sin(e) * Math.sin(a) * s, c, life * (0.6 + rnd() * 0.4));
    }
  }
  update(dt: number, dz: number) {
    const { pos, vel, life, max, col, base } = this;
    for (let i = 0; i < this.n; i++) {
      if (life[i] <= 0) continue;
      life[i] -= dt;
      const j = i * 3;
      if (life[i] <= 0) {
        pos[j + 1] = -999;
        continue;
      }
      vel[j + 1] -= this.grav * dt;
      pos[j] += vel[j] * dt;
      pos[j + 1] += vel[j + 1] * dt;
      pos[j + 2] += vel[j + 2] * dt + (this.scroll ? dz : 0);
      const k = Math.min(1, (life[i] / max[i]) * 1.6);
      col[j] = base[j] * k;
      col[j + 1] = base[j + 1] * k;
      col[j + 2] = base[j + 2] * k;
    }
    this.pts.geometry.attributes.position.needsUpdate = true;
    this.pts.geometry.attributes.color.needsUpdate = true;
  }
}

function runPose(p: M.Pose, ph: number) {
  const s = Math.sin(ph), c = Math.cos(ph);
  p.tl = s * 0.95;
  p.tr = -s * 0.95;
  p.sl = -(0.25 + 1.2 * Math.max(0, c));
  p.sr = -(0.25 + 1.2 * Math.max(0, -c));
  p.alx = -s + 0.2;
  p.arx = s + 0.2;
  p.alz = -0.1;
  p.arz = 0.1;
  p.brx = -0.2;
  p.bry = s * 0.12;
  p.brz = 0;
  p.by = Math.abs(c) * 0.05 - 0.02;
  p.hx = 0.12;
}

export class Game {
  sound = new Sound();
  phase: Phase = 'menu';
  paused = false;
  best = 0;

  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(60, 1, 0.1, 270);
  private raf = 0;
  private last = 0;
  private time = 0;
  private hudT = 0;
  private dpr = 1;
  private fpsT = 0;
  private fpsN = 0;
  private camDist = 7;
  private camH = 4.3;

  private hemi = new THREE.HemisphereLight(0xffffff, 0xd9a066, 1.7);
  private sun = new THREE.DirectionalLight(0xfff1d0, 2);
  private sky!: THREE.Mesh;
  private skyMat!: THREE.ShaderMaterial;
  private roadTex = T.roadTexture();
  private groundTex = T.groundTexture();
  private scen: THREE.Object3D[] = [];
  private sideEls: M.Elephant[] = [];
  private sparks!: Particles;
  private fire!: Particles;
  private fireT = 2;

  private plG = new THREE.Group();
  private gedi = M.makeHuman(M.GEDI);
  private pap = M.makeHuman(M.PAPPAN);
  private boss = M.makeElephant('netti');
  private bossZ = 3.3;
  private P = M.zeroPose();
  private Q = M.zeroPose();
  private kudas: THREE.Group[] = [];
  private kudaHold = new THREE.Group();
  private kudaIdx = 0;
  private kudaSwap = 0;
  private board!: THREE.Group;
  private thottiFx!: THREE.Group;
  private shadow!: THREE.Mesh;
  private coinMesh!: THREE.InstancedMesh;
  private coinOl!: THREE.InstancedMesh;
  private dummy = new THREE.Object3D();
  private col = new THREE.Color();

  private obs: Ob[] = [];
  private coins: Coin[] = [];
  private picks: Pick[] = [];
  private pool = new Map<string, Proto[]>();
  private pickPool = new Map<string, THREE.Group[]>();

  private speed = 0;
  private dist = 0;
  private score = 0;
  private dung = 0;
  private tod = 0.12;
  private lane = 1;
  private prevLane = 1;
  private px = 0;
  private py = 0;
  private vy = 0;
  private grounded = true;
  private slideT = 0;
  private slideQ = false;
  private power: Record<PowerKind, number> = { thotti: 0, kuda: 0, netti: 0, chenda: 0 };
  private flying = false;
  private gliding = false;
  private invuln = 0;
  private close = 0;
  private tauntT = 3;
  private runPh = 0;
  private introT = 0;
  private introStep = 0;
  private camK = 0;
  private overK = 0;
  private dieT = 0;
  private shake = 0;
  private pz = 2.6;
  private ppx = 2.1;
  private nextRow = 62;
  private nextPick = 130;
  private nextMile = 1000;
  private safe = 1;
  private streak = 0;
  private streakT = 0;
  private praise = 40;
  private ambT = 9;
  private coach = 0;

  /** [model build ms, GPU warm-up ms] – handy when profiling load time */
  loadMs: number[] = [];

  constructor(private host: HTMLElement, private cb: Callbacks) {
    const t0 = performance.now();
    const r = (this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }));
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    r.setPixelRatio(this.dpr);
    host.appendChild(r.domElement);
    r.domElement.style.display = 'block';
    this.scene.fog = new THREE.Fog(0xc9ecff, 55, 205);
    this.sun.position.set(-6, 12, 5);
    this.scene.add(this.hemi, this.sun);

    // sky
    this.skyMat = skyMaterial(T.cloudTexture());
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(200, 24, 16), this.skyMat);
    this.sky.frustumCulled = false;
    this.sky.renderOrder = -10;
    this.scene.add(this.sky);

    // ground
    const road = new THREE.Mesh(new THREE.PlaneGeometry(12, 290, 1, 72).rotateX(-Math.PI / 2), texToon(this.roadTex));
    road.position.set(0, 0, -125);
    this.roadTex.repeat.set(1, 290 / 12);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(280, 290, 10, 72).rotateX(-Math.PI / 2), texToon(this.groundTex));
    ground.position.set(0, -0.04, -125);
    this.groundTex.repeat.set(280 / 20, 290 / 20);
    this.scene.add(road, ground);

    this.buildScenery();

    // characters
    this.gedi.root.scale.setScalar(0.95);
    this.plG.add(this.gedi.root);
    this.kudaHold.position.set(0.3, 1.5, -0.05);
    this.kudaHold.scale.setScalar(0.8);
    for (let i = 0; i < M.KUDA_COLORS.length; i++) {
      const k = M.makeKuda(i);
      k.visible = false;
      this.kudaHold.add(k);
      this.kudas.push(k);
    }
    this.kudaHold.visible = false;
    this.plG.add(this.kudaHold);
    this.board = new THREE.Group();
    this.board.add(...M.meshes(M.boardBuilt(), 0.035));
    this.board.position.y = 0.2;
    this.board.visible = false;
    this.plG.add(this.board);
    this.thottiFx = new THREE.Group();
    this.thottiFx.add(...M.meshes(M.thottiBuilt(), 0.035, 0x4cc9f0));
    this.thottiFx.visible = false;
    this.plG.add(this.thottiFx);
    this.scene.add(this.plG);
    this.scene.add(this.pap.root);
    this.boss.root.scale.setScalar(1.12);
    this.scene.add(this.boss.root);
    this.shadow = new THREE.Mesh(new THREE.CircleGeometry(0.5, 18).rotateX(-Math.PI / 2), bend(new THREE.MeshBasicMaterial({ color: 0x1a1020, transparent: true, opacity: 0.32, depthWrite: false })));
    this.shadow.position.y = 0.03;
    this.scene.add(this.shadow);

    // dung "coins"
    const dg = M.dungGeo().lit;
    this.coinMesh = new THREE.InstancedMesh(dg, vcMat, MAXC);
    this.coinOl = new THREE.InstancedMesh(dg, outlineMat(0.045, 0xffd21f), MAXC);
    for (const m of [this.coinMesh, this.coinOl]) {
      m.frustumCulled = false;
      m.count = 0;
      this.scene.add(m);
    }

    const sp = T.sparkTexture();
    this.sparks = new Particles(260, 0.42, sp, 9, true, true);
    this.fire = new Particles(520, 2.6, sp, 3, false, false);
    this.scene.add(this.sparks.pts, this.fire.pts);

    window.addEventListener('resize', this.resize);
    window.addEventListener('keydown', this.onKey);
    host.addEventListener('pointerdown', this.onTouchStart);
    host.addEventListener('pointermove', this.onTouchMove);
    window.addEventListener('pointerup', this.onTouchEnd);
    window.addEventListener('pointercancel', this.onTouchEnd);
    this.resize();
    this.reset();
    this.applyTod();
    const t1 = performance.now();
    this.prewarm();
    this.loadMs = [Math.round(t1 - t0), Math.round(performance.now() - t1)];
    (window as unknown as { __game: Game }).__game = this;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.loop);
  }

  // ------------------------------------------------------------ setup
  private buildScenery() {
    let shop = 0, v = 0;
    for (let s = 0; s < 2; s++)
      for (let i = 0; i < SLOTS; i++) {
        const slot = new THREE.Group();
        slot.position.z = 20 - i * SLOT;
        if (s === 1) slot.rotation.y = Math.PI;
        const put = (o: THREE.Object3D, x: number, z = 0, ry = 0, sc = 1) => {
          o.position.set(x, 0, z);
          o.rotation.y = ry;
          o.scale.multiplyScalar(sc);
          slot.add(o);
        };
        const ch = LAYOUT[s][i];
        if (ch === 'S') put(M.makeShop(shop + s * 3, SIGNS[shop++ % SIGNS.length]), -10.8);
        if (ch === 'T') {
          put(M.makeCoconut(v++), -8, -2, v);
          put(M.makeCoconut(v++), -11.5, 1.5, v * 2, 1.15);
          put(M.makeBanana(), -7, 2.2, v);
          put(M.makeBanana(), -9.6, -0.6, v * 3, 1.2);
        }
        if (ch === 'C') {
          put(M.makeCrowd(v++), -6.3);
          put(M.makeLamp(), -8.8, 0);
          put(M.makeCoconut(v++), -12, 2.5, v);
        }
        if (ch === 'M') {
          put(M.makeMelam(), -6.5);
          put(M.makeLamp(), -9, -3.2);
          put(M.makeLamp(), -9, 3.2);
        }
        if (ch === 'E')
          for (const k of [-2.7, 0, 2.7]) {
            const el = M.makeElephant('deluxe', v++);
            put(el.root, -9.2, k, Math.PI / 2);
            this.sideEls.push(el);
          }
        if (ch === 'G') put(M.makeTemple(), -19.5, 0);
        if (ch !== 'G') put(M.makeCoconut(v++), -16 - rnd() * 9, rnd() * 6 - 3, rnd() * 6, 1 + rnd() * 0.5);
        this.scene.add(slot);
        this.scen.push(slot);
      }
    const pandal = M.makePandal('തൃശ്ശൂർ പൂരം');
    pandal.position.z = -116;
    pandal.userData.tall = true;
    this.scene.add(pandal);
    this.scen.push(pandal);
    for (const z of [-36, -90, -144, -198]) {
      const f = M.makeFlags();
      f.position.z = z;
      this.scene.add(f);
      this.scen.push(f);
    }
  }

  private resize = () => {
    const w = this.host.clientWidth || window.innerWidth, h = this.host.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h);
    const a = w / h;
    const k = clamp((1.25 - a) / 0.75, 0, 1); // 0 = landscape, 1 = tall portrait
    this.camera.aspect = a;
    this.camera.fov = lerp(60, 76, k);
    this.camDist = lerp(6.3, 8.0, k);
    this.camH = lerp(4.0, 5.0, k);
    this.camera.updateProjectionMatrix();
  };

  private onKey = (e: KeyboardEvent) => {
    const map: Record<string, Action> = { ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right', ArrowUp: 'up', w: 'up', W: 'up', ' ': 'up', ArrowDown: 'down', s: 'down', S: 'down' };
    const a = map[e.key];
    if (a && this.phase !== 'menu' && this.phase !== 'over') {
      e.preventDefault();
      if (!e.repeat) this.input(a);
    }
  };
  private tx = 0;
  private ty = 0;
  private tOn = false;
  private onTouchStart = (e: PointerEvent) => {
    this.tx = e.clientX;
    this.ty = e.clientY;
    this.tOn = true;
  };
  private onTouchEnd = () => {
    this.tOn = false;
  };
  private onTouchMove = (e: PointerEvent) => {
    if (!this.tOn) return;
    const dx = e.clientX - this.tx, dy = e.clientY - this.ty;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 26) return;
    this.tOn = false;
    if (Math.abs(dx) > Math.abs(dy)) this.input(dx > 0 ? 'right' : 'left');
    else this.input(dy > 0 ? 'down' : 'up');
  };

  // ------------------------------------------------------------ public API
  start() {
    this.sound.init();
    this.reset();
    this.phase = 'intro';
    this.paused = false;
    this.sound.intensity = 0;
    this.sound.startMusic();
  }
  toMenu() {
    this.reset();
    this.phase = 'menu';
    this.paused = false;
    this.sound.stopMusic();
  }
  setPaused(p: boolean) {
    if (this.phase === 'menu' || this.phase === 'over') return;
    this.paused = p;
    if (p) this.sound.suspend();
    else this.sound.resume();
    this.last = performance.now();
  }
  dispose() {
    cancelAnimationFrame(this.raf);
    window.removeEventListener('resize', this.resize);
    window.removeEventListener('keydown', this.onKey);
    this.host.removeEventListener('pointerdown', this.onTouchStart);
    this.host.removeEventListener('pointermove', this.onTouchMove);
    window.removeEventListener('pointerup', this.onTouchEnd);
    window.removeEventListener('pointercancel', this.onTouchEnd);
    this.sound.stopMusic(true);
    this.sound.suspend();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
  input(a: Action) {
    if (this.phase !== 'run' || this.paused) return;
    if (a === 'left' && this.lane > 0) {
      this.prevLane = this.lane--;
      this.sound.lane();
    } else if (a === 'right' && this.lane < 2) {
      this.prevLane = this.lane++;
      this.sound.lane();
    } else if (a === 'up' && this.grounded && !this.flying) {
      this.vy = JUMP;
      this.grounded = false;
      this.slideT = 0;
      this.sound.jump();
    } else if (a === 'down' && !this.flying) {
      if (this.grounded) {
        this.slideT = 0.75;
        this.sound.slide();
      } else if (!this.gliding) {
        this.vy = -24;
        this.slideQ = true;
      }
    }
  }

  /** continue the run after bribing the pappan with dung */
  revive() {
    if (this.phase !== 'over') return;
    this.phase = 'run';
    this.paused = false;
    this.speed = 6;
    this.close = 0;
    this.invuln = 2.5;
    this.py = this.vy = 0;
    this.grounded = true;
    this.slideT = 0;
    this.lane = this.prevLane = clamp(Math.round(this.px / LANE) + 1, 0, 2);
    this.pz = 7;
    this.pap.root.rotation.y = 0;
    this.clearAhead(-34);
    this.sound.startMusic();
    this.pickSay(['g_poli', 'g_kidu'], 2);
  }

  /** build one of everything and render a frame so shaders and buffers are ready before the first run */
  private prewarm() {
    const tmp: THREE.Object3D[] = [];
    const stash = (key: string, p: Proto) => {
      p.obj.position.set(((tmp.length % 5) - 2) * 3, 0, -14 - Math.floor(tmp.length / 5) * 6);
      this.scene.add(p.obj);
      tmp.push(p.obj);
      this.pool.set(key, [p]);
    };
    for (const k of ['plain', 'netti', 'deluxe', 'baby'] as M.ElephantKind[]) {
      const el = M.makeElephant(k);
      stash(k === 'baby' ? 'kutty' : k, { obj: el.root, el });
    }
    stash('gate', { obj: M.makeGate() });
    stash('barr', { obj: M.makeBarricade() });
    for (const k of ['thotti', 'kuda', 'netti', 'chenda'] as PowerKind[]) {
      const o = M.makePickup(k);
      o.position.set(tmp.length * 1.5 - 12, 1.3, -8);
      this.scene.add(o);
      tmp.push(o);
      this.pickPool.set(k, [o]);
    }
    for (const k of this.kudas) k.visible = true;
    this.kudaHold.visible = this.board.visible = this.thottiFx.visible = true;
    this.coinMesh.count = this.coinOl.count = 1;
    this.camera.position.set(0, 6, 12);
    this.camera.lookAt(0, 2, -30);
    this.renderer.render(this.scene, this.camera);
    for (const o of tmp) this.scene.remove(o);
    for (const k of this.kudas) k.visible = false;
    this.kudaHold.visible = this.board.visible = this.thottiFx.visible = false;
    this.coinMesh.count = this.coinOl.count = 0;
  }

  // ------------------------------------------------------------ state
  private reset() {
    for (const o of this.obs) this.release(o);
    this.obs.length = 0;
    this.coins.length = 0;
    for (const p of this.picks) this.releasePick(p);
    this.picks.length = 0;
    this.speed = this.dist = this.score = this.dung = 0;
    this.lane = this.prevLane = 1;
    this.px = this.py = this.vy = 0;
    this.grounded = true;
    this.slideT = 0;
    this.slideQ = false;
    this.power = { thotti: 0, kuda: 0, netti: 0, chenda: 0 };
    this.flying = this.gliding = false;
    this.invuln = this.close = 0;
    this.tauntT = 3;
    this.introT = this.introStep = this.camK = this.overK = this.dieT = this.shake = 0;
    this.pz = 2.6;
    this.ppx = 2.1;
    this.bossZ = 3.3;
    this.nextRow = 62;
    this.nextPick = 130;
    this.nextMile = 1000;
    this.safe = 1;
    this.streak = 0;
    this.praise = 40;
    this.gedi.root.rotation.y = Math.PI;
    this.pap.root.rotation.y = Math.PI * 0.6;
    this.pap.root.visible = true;
    this.boss.root.visible = true;
    this.kudaHold.visible = this.board.visible = this.thottiFx.visible = false;
    this.sound.kalasam = false;
    this.sound.setWind(false);
  }

  private say(id: string, maxWait = 1.2): boolean {
    const L = LINES[id];
    const d = this.sound.say(id, L.rate, maxWait);
    if (d < 0) return false;
    const dur = 1.1 + L.text.length * 0.075;
    window.setTimeout(() => this.cb.onSay(L.who, L.text, dur), d * 1000);
    return true;
  }
  private pickSay(ids: string[], maxWait = 0.4) {
    this.say(ids[Math.floor(rnd() * ids.length)], maxWait);
  }

  private addOb(type: ObType, lane: number, z: number) {
    let key: string = type;
    if (type === 'aana') {
      const r = rnd();
      key = r < 0.34 ? 'plain' : r < 0.72 ? 'netti' : 'deluxe';
    }
    let p = this.pool.get(key)?.pop();
    if (!p) {
      if (type === 'aana') {
        const el = M.makeElephant(key as M.ElephantKind, Math.floor(rnd() * 6));
        p = { obj: el.root, el };
      } else if (type === 'kutty') {
        const el = M.makeElephant('baby');
        p = { obj: el.root, el };
      } else p = { obj: type === 'gate' ? M.makeGate() : M.makeBarricade() };
    }
    p.obj.rotation.set(0, 0, 0);
    p.obj.position.set(laneX(lane), 0, z);
    this.scene.add(p.obj);
    this.obs.push({ ...p, type, key, lane, x: laneX(lane), z, hit: false, aside: 0, tip: 0, ph: rnd() * 6 });
  }
  private release(o: Ob) {
    this.scene.remove(o.obj);
    let list = this.pool.get(o.key);
    if (!list) this.pool.set(o.key, (list = []));
    list.push({ obj: o.obj, el: o.el });
  }
  private releasePick(p: Pick) {
    this.scene.remove(p.obj);
    let list = this.pickPool.get(p.kind);
    if (!list) this.pickPool.set(p.kind, (list = []));
    list.push(p.obj);
  }
  private addCoin(x: number, y: number, z: number) {
    if (this.coins.length < MAXC) this.coins.push({ x, y, z, ph: rnd() * 6 });
  }
  private coinLine(lane: number, z: number, n: number, y = 0.95) {
    for (let k = 0; k < n; k++) this.addCoin(laneX(lane), y, z - k * 2.4);
  }
  private coinArc(lane: number, z: number) {
    const len = clamp(this.speed, 14, 30) * 0.6;
    for (let k = 0; k < 7; k++) this.addCoin(laneX(lane), 0.95 + 1.6 * Math.sin((Math.PI * k) / 6), z + len * (0.5 - k / 6));
  }
  private addPick(kind: PowerKind, x: number, z: number) {
    const obj = this.pickPool.get(kind)?.pop() ?? M.makePickup(kind);
    obj.position.set(x, 1.35, z);
    this.scene.add(obj);
    this.picks.push({ kind, x, y: 1.35, z, obj });
  }

  private spawnRow(z: number): number {
    const d = Math.min(1, this.dist / 2600);
    const early = this.nextRow < 220;
    if (rnd() < 0.65) this.safe = clamp(this.safe + (rnd() < 0.5 ? -1 : 1), 0, 2);
    const safe = this.safe;
    const low = (): ObType => {
      const r = rnd();
      return r < 0.42 ? 'kutty' : r < 0.72 ? 'gate' : 'barr';
    };
    if (!early && rnd() < 0.2 + d * 0.12) {
      // elephant procession: a long line of tuskers
      const n = rnd() < 0.5 ? 2 : 3;
      const both = rnd() < 0.35 + d * 0.4;
      const others = [0, 1, 2].filter((l) => l !== safe);
      const first = others[Math.floor(rnd() * 2)];
      for (const l of others) {
        if (!both && l !== first) continue;
        for (let k = 0; k < n; k++) this.addOb('aana', l, z - k * 5.4);
      }
      const len = (n - 1) * 5.4;
      this.coinLine(safe, z + 5, Math.floor((len + 10) / 2.4));
      return len;
    }
    const types: (ObType | null)[] = [null, null, null];
    for (let l = 0; l < 3; l++) {
      const r = rnd();
      if (l === safe) types[l] = r < (early ? 0.2 : 0.34 + d * 0.22) ? low() : null;
      else types[l] = r < 0.5 + d * 0.22 ? 'aana' : r < 0.74 + d * 0.14 ? low() : null;
    }
    if (!types[0] && !types[1] && !types[2]) types[(safe + 1) % 3] = 'aana';
    for (let l = 0; l < 3; l++) if (types[l]) this.addOb(types[l]!, l, z);
    const ts = types[safe];
    if (!ts && this.nextRow >= this.nextPick) {
      const kinds: PowerKind[] = ['thotti', 'kuda', 'netti', 'netti', 'kuda', 'thotti', 'chenda'];
      let kind = kinds[Math.floor(rnd() * kinds.length)];
      if (this.power[kind] > 0) kind = 'chenda';
      this.addPick(kind, laneX(safe), z);
      this.nextPick = this.nextRow + 230 + rnd() * 200;
    } else if (ts === 'kutty' || ts === 'barr') this.coinArc(safe, z);
    else if (ts === 'gate') this.coinLine(safe, z + 4.8, 5, 0.5);
    else this.coinLine(safe, z + 6, 6);
    for (let l = 0; l < 3; l++) if (l !== safe && types[l] === null && rnd() < 0.3) this.coinLine(l, z + 3.6, 4);
    return 0;
  }

  private givePower(kind: PowerKind) {
    this.power[kind] = DUR[kind];
    this.sound.powerup();
    this.cb.onToast(kind);
    this.sparks.burst(this.px, this.py + 1.2, 0, 40, this.col.set(M.POWER_COLOR[kind]), 6, 0.7, 2);
    if (kind === 'kuda') {
      this.flying = true;
      this.gliding = false;
      this.grounded = false;
      this.slideT = 0;
      this.vy = 0;
      this.kudaSwap = 0;
      this.kudaHold.visible = true;
      this.sound.setWind(true);
      const total = this.speed * (DUR.kuda - 1.6);
      let l = this.lane;
      for (let dd = 16, i = 0; dd < total; dd += 2.6, i++) {
        if (i % 9 === 8) l = clamp(l + (rnd() < 0.5 ? -1 : 1), 0, 2);
        this.addCoin(laneX(l), 8 + Math.sin(i * 0.5) * 0.3, -dd);
      }
      this.say('g_kuda', 1);
    } else if (kind === 'netti') {
      this.board.visible = true;
      this.sound.bells();
      this.say('g_netti', 1);
    } else if (kind === 'thotti') {
      this.thottiFx.visible = true;
      this.say('g_thotti', 1);
    } else {
      this.sound.kalasam = true;
      this.say('g_chenda', 1);
    }
  }

  private clearAhead(z0: number) {
    for (const o of this.obs) if (!o.aside && o.z > z0 && o.z < 4) o.aside = o.lane === 0 ? -1 : o.lane === 2 ? 1 : rnd() < 0.5 ? -1 : 1;
  }

  private stumble() {
    if (this.close > 0.4) return this.die();
    this.close = 6;
    this.tauntT = 0.6;
    this.shake = 0.5;
    this.invuln = 0.35;
    this.speed *= 0.72;
    this.streak = 0;
    this.sound.stumble();
    navigator.vibrate?.(60);
    this.pickSay(['g_ayyo', 'g_amme', 'g_vadak'], 0.3);
  }

  private die() {
    this.phase = 'dying';
    this.dieT = 0;
    this.speed = -5;
    this.shake = 0.9;
    this.flying = this.gliding = false;
    this.kudaHold.visible = this.board.visible = this.thottiFx.visible = false;
    this.power = { thotti: 0, kuda: 0, netti: 0, chenda: 0 };
    this.sound.kalasam = false;
    this.sound.crash();
    navigator.vibrate?.([90, 50, 140]);
    this.sound.stopMusic();
    this.sparks.burst(this.px, this.py + 1.6, 0, 30, this.col.set(0xffe066), 5, 0.8, 2);
    this.say('g_ayyo', 0.2);
    window.setTimeout(() => this.say('p_caught', 3), 700);
  }

  private onHit(o: Ob) {
    if (this.invuln > 0) return;
    if (this.power.netti > 0) {
      this.power.netti = 0;
      this.board.visible = false;
      this.invuln = 1.2;
      this.shake = 0.6;
      this.sound.boardBreak();
      this.sparks.burst(this.px, 0.6, 0, 60, this.col.set(0xffd21f), 8, 0.9, 3);
      this.clearAhead(-16);
      o.aside ||= 1;
      return;
    }
    const sideways = this.lane !== this.prevLane && this.lane === o.lane && Math.abs(this.px - laneX(this.lane)) > 0.45;
    if (sideways) {
      this.lane = this.prevLane;
      return this.stumble();
    }
    if (o.type === 'aana') {
      this.sound.trumpet(0.05, 0.7);
      return this.die();
    }
    o.hit = true;
    if (o.type === 'kutty') {
      o.aside = o.lane === 0 ? -1 : 1;
      this.sound.squeak();
    }
    this.stumble();
  }

  // ------------------------------------------------------------ loop
  private loop = (now: number) => {
    this.raf = requestAnimationFrame(this.loop);
    const raw = (now - this.last) / 1000;
    const dt = Math.min(0.05, raw);
    this.last = now;
    if (!this.paused && this.phase === 'run' && raw < 0.2) {
      // adaptive resolution: drop the pixel ratio if the device cannot hold ~40fps
      this.fpsT += raw;
      if (++this.fpsN >= 90) {
        if (this.fpsT / this.fpsN > 0.025 && this.dpr > 1) {
          this.dpr = Math.max(1, this.dpr - 0.5);
          this.renderer.setPixelRatio(this.dpr);
          this.resize();
        }
        this.fpsT = this.fpsN = 0;
      }
    }
    if (!this.paused && dt > 0) this.update(dt);
    if (this.phase !== 'menu') this.renderer.render(this.scene, this.camera);
  };

  /** exposed for automated testing */
  step(dt: number, n = 1) {
    for (let i = 0; i < n; i++) this.update(dt);
  }

  private update(dt: number) {
    this.time += dt;
    if (this.phase === 'menu') this.updMenu();
    else if (this.phase === 'intro') this.updIntro(dt);
    else if (this.phase === 'run') this.updRun(dt);
    else this.updDead(dt);
    this.scroll(dt);
    this.updCamera(dt);
    this.hudT -= dt;
    if (this.hudT <= 0 && this.phase !== 'menu') {
      this.hudT = 0.08;
      this.cb.onHud({
        score: Math.floor(this.score),
        dung: this.dung,
        mult: this.power.chenda > 0 ? 2 : 1,
        powers: { thotti: this.power.thotti / DUR.thotti, kuda: this.power.kuda / DUR.kuda, netti: this.power.netti / DUR.netti, chenda: this.power.chenda / DUR.chenda },
        close: this.close > 0 && this.phase === 'run',
        speed: clamp((this.speed - V0) / (VMAX - V0), 0, 1),
      });
    }
  }

  private sneakPose(p: M.Pose, t: number) {
    Object.assign(p, M.zeroPose());
    p.brx = -0.32;
    p.by = -0.13 + Math.sin(t * 2.2) * 0.02;
    p.tl = 0.55;
    p.sl = -0.95;
    p.tr = -0.3;
    p.sr = -0.5;
    p.arx = 1.2 + Math.sin(t * 9) * 0.1;
    p.alx = 0.8;
    p.hx = -0.1;
  }

  private updMenu() {
    const t = this.time;
    this.sneakPose(this.P, t);
    M.applyPose(this.gedi, this.P, 0.2);
    Object.assign(this.Q, M.zeroPose());
    this.Q.hx = 0.35 + Math.sin(t * 1.4) * 0.1;
    this.Q.arx = 0.3;
    M.applyPose(this.pap, this.Q, 0.2);
    this.plG.position.set(0, 0, 0);
    this.pap.root.position.set(this.ppx, 0, this.pz);
  }

  private updIntro(dt: number) {
    const t = (this.introT += dt);
    const P = this.P, Q = this.Q;
    if (this.introStep === 0 && t > 0.3) {
      this.introStep = 1;
      this.sound.snip();
      this.cb.onToast('snip');
    }
    if (this.introStep === 1 && t > 0.55) {
      this.introStep = 2;
      this.sound.trumpet(0, 0.9);
      this.shake = 0.7;
      this.say('p_start', 0.5);
    }
    if (t < 0.6) {
      this.sneakPose(P, t);
      Object.assign(Q, M.zeroPose());
      Q.hx = 0.3;
    } else {
      const k = smooth((t - 0.6) / 0.5);
      this.gedi.root.rotation.y = Math.PI * (1 - k);
      this.pap.root.rotation.y = Math.PI * 0.6 * (1 - k);
      this.runPh += dt * 13;
      runPose(P, this.runPh);
      runPose(Q, this.runPh * 0.9 + 1);
      Q.arx = 2.5 + Math.sin(this.time * 14) * 0.25;
    }
    M.applyPose(this.gedi, P, 1 - Math.exp(-dt * 22));
    M.applyPose(this.pap, Q, 1 - Math.exp(-dt * 16));
    this.pap.root.position.set(this.ppx, 0, this.pz);
    if (t > 1.15) {
      this.phase = 'run';
      this.speed = 5;
      this.close = 3.6;
      this.tauntT = 6;
      this.gedi.root.rotation.y = 0;
      this.pap.root.rotation.y = 0;
      this.say('g_start', 9);
    }
  }

  private updRun(dt: number) {
    const t = this.time;
    this.camK = Math.min(1, this.camK + dt / 1.25);
    this.overK = Math.max(0, this.overK - dt * 2.5);
    // speed
    const target = Math.min(VMAX, V0 + this.dist / 170);
    this.speed = Math.min(target, this.speed + dt * (this.speed < V0 ? 10 : 5));
    this.sound.intensity = clamp((this.speed - V0) / (VMAX - V0), 0, 1);
    this.tod = (this.tod + dt / 150) % 1;
    const dz = this.speed * dt;
    this.dist += dz;
    const mult = this.power.chenda > 0 ? 2 : 1;
    this.score += dz * mult;

    // timers
    for (const k of ['thotti', 'netti', 'chenda'] as PowerKind[])
      if (this.power[k] > 0) {
        this.power[k] -= dt;
        if (this.power[k] <= 0) {
          this.power[k] = 0;
          if (k === 'netti') this.board.visible = false;
          if (k === 'thotti') this.thottiFx.visible = false;
          if (k === 'chenda') this.sound.kalasam = false;
        }
      }
    this.invuln = Math.max(0, this.invuln - dt);
    this.close = Math.max(0, this.close - dt);
    this.slideT = Math.max(0, this.slideT - dt);
    this.streakT -= dt;
    if (this.streakT < 0) this.streak = 0;

    // movement
    this.px += (laneX(this.lane) - this.px) * (1 - Math.exp(-dt * 15));
    if (Math.abs(this.px - laneX(this.lane)) < 0.08) this.prevLane = this.lane;
    if (this.flying) {
      this.py += (7.2 - this.py) * (1 - Math.exp(-dt * 3.2));
      this.power.kuda -= dt;
      this.kudaSwap -= dt;
      if (this.kudaSwap <= 0) {
        // kudamattam: swap to the next parasol colour
        this.kudaSwap = 1.15;
        this.kudas[this.kudaIdx].visible = false;
        this.kudaIdx = (this.kudaIdx + 1) % this.kudas.length;
        this.kudas[this.kudaIdx].visible = true;
        this.sound.kudaPop();
        this.sparks.burst(this.px + 0.3, this.py + 3.8, 0, 18, this.col.set(M.KUDA_COLORS[this.kudaIdx]), 5, 0.5, 1);
      }
      if (this.power.kuda <= 0) {
        this.power.kuda = 0;
        this.flying = false;
        this.gliding = true;
        this.vy = 0;
        this.sound.setWind(false);
        this.clearAhead(-this.speed * 1.5 - 6);
        for (let i = this.coins.length - 1; i >= 0; i--) if (this.coins[i].y > 5) this.coins.splice(i, 1);
      }
    } else if (!this.grounded) {
      this.vy -= GRAV * dt;
      if (this.gliding) this.vy = Math.max(this.vy, -7.5);
      this.py += this.vy * dt;
      if (this.py <= 0) {
        this.py = 0;
        this.vy = 0;
        this.grounded = true;
        if (this.gliding) {
          this.gliding = false;
          this.kudaHold.visible = false;
          this.invuln = 1.1;
          this.sound.kudaPop();
        }
        if (this.slideQ) this.slideT = 0.6;
        this.slideQ = false;
        this.sparks.burst(this.px, 0.15, 0, 8, this.col.set(0xd9a066), 2.5, 0.35, 1);
      }
    }

    // spawn
    while (this.dist + 168 >= this.nextRow) {
      const len = this.spawnRow(-(this.nextRow - this.dist));
      this.nextRow += len + clamp(this.speed * 1.05, 15, 30) + rnd() * 6;
    }

    // collisions
    if (!this.flying && this.py < 4) {
      const sliding = this.slideT > 0;
      for (const o of this.obs) {
        if (o.hit || o.aside) continue;
        let z0 = -0.32, z1 = 0.32, hw = 1.15, blocked = !sliding;
        if (o.type === 'aana') {
          z0 = -2.1;
          z1 = 2.25;
          blocked = true;
        } else if (o.type === 'kutty') {
          z0 = -0.8;
          z1 = 0.88;
          hw = 0.95;
          blocked = this.py < 1.0;
        } else if (o.type === 'barr') blocked = this.py < 0.85;
        if (!blocked || Math.abs(o.x - this.px) > hw || o.z + z0 > 0.35 || o.z + z1 < -0.35) continue;
        this.onHit(o);
        break;
      }
      if (this.phase !== 'run') return;
    }

    // coach the first few low obstacles: jump or duck
    if (this.coach < 6 && this.grounded) {
      for (const o of this.obs) {
        if (o.type === 'aana' || o.lane !== this.lane || o.hit || o.aside || o.coached) continue;
        if (o.z < -this.speed * 0.3 && o.z > -this.speed * 0.95) {
          o.coached = true;
          this.coach++;
          this.cb.onHint(o.type === 'gate' ? 'down' : 'up');
          break;
        }
      }
    }

    // dung
    const mag = this.power.thotti > 0;
    const cy = this.py + 0.95;
    for (let i = this.coins.length - 1; i >= 0; i--) {
      const c = this.coins[i];
      if (mag && c.z > -11 && c.z < 3 && Math.abs(c.y - cy) < 4) {
        const k = 1 - Math.exp(-dt * 11);
        c.x += (this.px - c.x) * k;
        c.y += (cy - c.y) * k;
        c.z += (0 - c.z) * k;
      }
      if (Math.abs(c.z) < 1.0 && Math.abs(c.x - this.px) < 0.9 && Math.abs(c.y - cy) < 1.25) {
        this.coins.splice(i, 1);
        this.dung++;
        this.score += 5 * mult;
        this.streak = this.streakT > 0 ? this.streak + 1 : 0;
        this.streakT = 0.45;
        this.sound.dung(this.streak);
        this.sparks.burst(c.x, c.y, 0, 5, this.col.set(0xffe066), 3, 0.35, 1.5);
        if (this.dung >= this.praise) {
          this.praise += 60;
          this.pickSay(['g_poli', 'g_kalakki', 'g_jaathi', 'g_kidu']);
        }
      }
    }
    // power-ups
    for (let i = this.picks.length - 1; i >= 0; i--) {
      const p = this.picks[i];
      if (Math.abs(p.z) < 1.2 && Math.abs(p.x - this.px) < 1.1 && this.py < 3) {
        this.releasePick(p);
        this.picks.splice(i, 1);
        this.givePower(p.kind);
      }
    }
    // milestones
    if (this.score >= this.nextMile) {
      this.nextMile += 1000;
      this.cb.onToast('milestone');
      this.sound.horn();
      this.say('a_pooram', 0.3);
      for (let i = 0; i < 3; i++) this.firework(0.25);
    }

    // distant elephants of the pooram
    this.ambT -= dt;
    if (this.ambT <= 0) {
      this.ambT = 13 + rnd() * 14;
      this.sound.trumpet(0, 0.22, 0.75 + rnd() * 0.4);
    }

    // pappan
    const tz = this.close > 0 ? 2.9 : 11.5;
    this.pz += (tz - this.pz) * (1 - Math.exp(-dt * 2.4));
    this.ppx += (this.px + 1.3 - this.ppx) * (1 - Math.exp(-dt * 5));
    this.pap.root.visible = this.pz < 10.8;
    this.pap.root.position.set(this.ppx, 0, this.pz);
    runPose(this.Q, this.runPh * 0.92 + 1);
    this.Q.arx = 2.5 + Math.sin(t * 14) * 0.25;
    this.Q.arz = 0.25;
    M.applyPose(this.pap, this.Q, 1 - Math.exp(-dt * 20));
    if (this.close > 0) {
      this.tauntT -= dt;
      if (this.tauntT <= 0) {
        this.tauntT = 3.5;
        this.pickSay(['p_vidilla', 'p_evide', 'p_vaal', 'p_nikkada'], 0.3);
      }
    }

    // gedi pose
    const P = this.P;
    this.runPh += dt * (9 + this.speed * 0.42);
    let rate = 26;
    if (this.flying || this.gliding) {
      Object.assign(P, M.zeroPose());
      P.arx = 2.75;
      P.arz = 0.12;
      P.alx = 0.4;
      P.alz = -0.5;
      P.tl = 0.35 + Math.sin(t * 3) * 0.25;
      P.sl = -0.7;
      P.tr = -0.15 + Math.sin(t * 3 + 2) * 0.25;
      P.sr = -0.9;
      P.brz = Math.sin(t * 2) * 0.1;
      rate = 10;
    } else if (this.slideT > 0) {
      Object.assign(P, M.zeroPose());
      P.brx = 1.2;
      P.by = -0.62 + (this.power.netti > 0 ? 0.1 : 0);
      P.tl = 0.25;
      P.tr = -0.1;
      P.sl = -0.3;
      P.sr = -0.6;
      P.alx = P.arx = -0.6;
      P.hx = -0.5;
      rate = 18;
    } else if (!this.grounded) {
      Object.assign(P, M.zeroPose());
      P.tl = 1.0;
      P.sl = -1.5;
      P.tr = -0.2;
      P.sr = -0.9;
      P.alx = 2.6;
      P.arx = 2.2;
      P.brx = -0.1;
      rate = 16;
    } else if (this.power.netti > 0) {
      Object.assign(P, M.zeroPose());
      P.bry = 1.0;
      P.by = -0.1;
      P.tl = 0.45;
      P.sl = -0.8;
      P.tr = -0.15;
      P.sr = -0.55;
      P.alz = -1.25;
      P.arz = 1.25;
      P.brz = Math.sin(t * 3) * 0.06;
      rate = 12;
    } else runPose(P, this.runPh);
    M.applyPose(this.gedi, P, 1 - Math.exp(-dt * rate));

    const onBoard = this.power.netti > 0 && !this.flying && !this.gliding;
    const hover = onBoard ? 0.34 + Math.sin(t * 5) * 0.04 : 0;
    this.plG.position.set(this.px, this.py + hover, 0);
    this.gedi.root.position.y = 0;
    this.plG.rotation.z = (this.px - laneX(this.lane)) * 0.09;
    this.gedi.root.visible = this.invuln <= 0 || Math.floor(t * 18) % 2 === 0;
    if (this.board.visible) {
      this.board.position.y = -0.14;
      this.board.rotation.z = (this.px - laneX(this.lane)) * 0.2;
      if (rnd() < 0.5) this.sparks.emit(this.px + (rnd() - 0.5) * 0.6, this.py + 0.15, 0.6, 0, 0.5, 0, this.col.set(0xffd21f), 0.4);
    }
    if (this.thottiFx.visible) {
      this.thottiFx.position.set(Math.cos(t * 4) * 0.75, 1.5 + Math.sin(t * 3) * 0.15, Math.sin(t * 4) * 0.75);
      this.thottiFx.rotation.set(0.3, -t * 4, 0.5);
      if (rnd() < 0.4) this.sparks.emit(this.px + Math.cos(t * 4) * 0.75, this.py + 2.1, Math.sin(t * 4) * 0.75, 0, 0.6, 0, this.col.set(0x4cc9f0), 0.4);
    }
  }

  private updDead(dt: number) {
    const t = (this.dieT += dt);
    this.speed *= Math.exp(-dt * 6);
    this.overK = Math.min(1, this.overK + dt / 1.2);
    // fall
    if (this.py > 0) {
      this.vy -= GRAV * dt;
      this.py = Math.max(0, this.py + this.vy * dt);
    }
    const P = this.P;
    Object.assign(P, M.zeroPose());
    P.brx = 0.55;
    P.by = -0.56;
    P.tl = 1.35;
    P.tr = 1.2;
    P.sl = -0.2;
    P.sr = -0.1;
    P.alx = -0.5;
    P.arx = -0.4;
    P.alz = -0.5;
    P.arz = 0.5;
    P.hx = 0.25 + Math.sin(this.time * 6) * 0.15;
    P.brz = Math.sin(this.time * 6) * 0.06;
    M.applyPose(this.gedi, P, 1 - Math.exp(-dt * 10));
    this.gedi.root.visible = true;
    this.plG.position.set(this.px, this.py, 0);
    this.plG.rotation.z = 0;
    // pappan arrives
    this.pap.root.visible = true;
    this.pz += (1.25 - this.pz) * (1 - Math.exp(-dt * 3));
    this.ppx += (this.px + 0.8 - this.ppx) * (1 - Math.exp(-dt * 4));
    this.pap.root.rotation.y += (0.45 - this.pap.root.rotation.y) * (1 - Math.exp(-dt * 4));
    this.pap.root.position.set(this.ppx, 0, this.pz);
    const Q = this.Q;
    if (this.pz > 1.9) {
      this.runPh += dt * 12;
      runPose(Q, this.runPh);
    } else {
      Object.assign(Q, M.zeroPose());
      Q.brx = -0.2;
      Q.hx = 0.3;
      Q.alx = 0.6;
    }
    Q.arx = 2.45 + Math.sin(this.time * 11) * 0.3;
    M.applyPose(this.pap, Q, 1 - Math.exp(-dt * 14));
    if (rnd() < 0.3) this.sparks.emit(this.px + Math.cos(this.time * 7) * 0.4, this.py + 1.55, Math.sin(this.time * 7) * 0.4 + 0.3, 0, 0.3, 0, this.col.set(0xffe066), 0.35);
    if (this.phase === 'dying' && t > 1.9) {
      this.phase = 'over';
      const sc = Math.floor(this.score);
      const record = sc > this.best && this.best > 0;
      if (record) this.say('a_record', 4);
      this.cb.onOver({ score: sc, dung: this.dung, dist: Math.floor(this.dist), record });
    }
  }

  /** ink outlines are sub-pixel far away: skip drawing them there */
  private lod(o: THREE.Object3D, near: boolean) {
    const u = o.userData;
    if (u.near === near) return;
    u.near = near;
    if (!u.ols) {
      const list: THREE.Object3D[] = (u.ols = []);
      o.traverse((m) => {
        if (m.userData.ol) list.push(m);
      });
    }
    for (const m of u.ols as THREE.Object3D[]) m.visible = near;
  }

  private firework(vol: number) {
    const x = (rnd() - 0.5) * 110, y = 26 + rnd() * 22, z = -70 - rnd() * 70;
    const c = this.col.setHSL(rnd(), 1, 0.6);
    this.fire.burst(x, y, z, 80, c, 13, 1.5);
    this.fire.burst(x, y, z, 24, c.setHSL(rnd(), 1, 0.8), 6, 1.1);
    this.sound.firework(vol);
  }

  /** moves the world towards the camera and animates everything that lives in it */
  private scroll(dt: number) {
    const dz = this.phase === 'run' ? this.speed * dt : this.phase === 'dying' || this.phase === 'over' ? this.speed * dt : 0;
    const t = this.time;
    this.roadTex.offset.y = (this.roadTex.offset.y + dz / 12) % 1;
    this.groundTex.offset.y = (this.groundTex.offset.y + dz / 20) % 1;
    for (const s of this.scen) {
      s.position.z += dz;
      if (s.position.z > 30) s.position.z -= PERIOD;
      // the curved world hides everything past ~160m below the horizon
      s.visible = !!s.userData.tall || s.position.z > -165;
      this.lod(s, s.position.z > -80);
    }
    const flap = (el: M.Elephant, ph: number, sp = 2.4) => {
      const a = 0.25 + Math.sin(t * sp + ph) * 0.3;
      el.earL.rotation.y = -a;
      el.earR.rotation.y = a;
    };
    for (let i = 0; i < this.sideEls.length; i++) flap(this.sideEls[i], i * 1.7);
    // boss elephant
    this.bossZ += dz;
    this.boss.root.visible = this.bossZ < 40;
    const angry = this.phase !== 'menu';
    this.boss.root.position.set(0, 0, this.bossZ);
    this.boss.root.rotation.z = angry ? Math.sin(t * 9) * 0.03 : 0;
    flap(this.boss, 0, angry ? 12 : 2);

    for (let i = this.obs.length - 1; i >= 0; i--) {
      const o = this.obs[i];
      o.z += dz;
      let y = 0;
      if (o.aside) {
        o.x = clamp(o.x + o.aside * dt * 10, -8.2, 8.2);
        y = Math.abs(Math.sin(t * 14 + o.ph)) * (o.type === 'kutty' ? 0.3 : 0.12);
      }
      if (o.hit && o.type !== 'kutty') {
        o.tip = Math.min(1, o.tip + dt * 7);
        o.obj.rotation.x = -1.45 * o.tip;
      }
      if (o.el) {
        flap(o.el, o.ph, o.type === 'kutty' ? 5 : 2.6);
        if (!o.aside) o.obj.rotation.z = Math.sin(t * 1.3 + o.ph) * 0.02;
        if (o.type === 'kutty' && !o.aside) y = Math.abs(Math.sin(t * 4 + o.ph)) * 0.08;
      }
      o.obj.position.set(o.x, y, o.z);
      o.obj.visible = o.z > -128;
      this.lod(o.obj, o.z > -80);
      if (o.z > 16) {
        this.release(o);
        this.obs.splice(i, 1);
      }
    }
    // dung instances
    let n = 0;
    const d = this.dummy;
    for (let i = this.coins.length - 1; i >= 0; i--) {
      const c = this.coins[i];
      c.z += dz;
      if (c.z > 9) {
        this.coins.splice(i, 1);
        continue;
      }
      d.position.set(c.x, c.y + Math.sin(t * 4 + c.ph) * 0.1, c.z);
      d.rotation.set(0, t * 3 + c.ph, 0.2);
      d.scale.setScalar(1.2);
      d.updateMatrix();
      this.coinMesh.setMatrixAt(n, d.matrix);
      this.coinOl.setMatrixAt(n, d.matrix);
      n++;
    }
    this.coinMesh.count = this.coinOl.count = n;
    this.coinMesh.instanceMatrix.needsUpdate = true;
    this.coinOl.instanceMatrix.needsUpdate = true;

    for (let i = this.picks.length - 1; i >= 0; i--) {
      const p = this.picks[i];
      p.z += dz;
      p.obj.position.set(p.x, p.y + Math.sin(t * 3) * 0.15, p.z);
      p.obj.children[0].rotation.y = t * 2.6;
      p.obj.children[1].rotation.y = -t * 1.5;
      if (p.z > 10) {
        this.releasePick(p);
        this.picks.splice(i, 1);
      }
    }

    // shadow
    this.shadow.position.set(this.px, 0.03, 0);
    this.shadow.scale.setScalar(clamp(1 - this.py * 0.09, 0.35, 1));

    // sky, light, bend
    this.applyTod();
    const k = smooth(this.camK) * (1 - smooth(this.overK) * 0.6);
    bendU.value.set(Math.sin(this.dist * 0.006) * 0.00045 * k, 0.00105 * k);
    this.skyMat.uniforms.uTime.value = t;

    // fireworks at night
    const night = this.skyMat.uniforms.uStars.value as number;
    if (night > 0.5 && this.phase !== 'menu') {
      this.fireT -= dt;
      if (this.fireT <= 0) {
        this.fireT = 0.7 + rnd() * 1.6;
        this.firework(0.16);
      }
    }
    this.sparks.update(dt, dz);
    this.fire.update(dt, 0);
  }

  private cA = new THREE.Color();
  private cB = new THREE.Color();
  private applyTod() {
    const td = this.tod;
    let i = 0;
    while (i < KEYS.length - 2 && td > KEYS[i + 1].t) i++;
    const a = KEYS[i], b = KEYS[i + 1];
    const k = clamp((td - a.t) / (b.t - a.t), 0, 1);
    const mix = (x: number, y: number, out: THREE.Color) => out.copy(this.cA.set(x)).lerp(this.cB.set(y), k);
    const u = this.skyMat.uniforms;
    mix(a.top, b.top, u.uTop.value);
    mix(a.hor, b.hor, u.uHor.value);
    mix(a.fog, b.fog, u.uBot.value);
    mix(a.cloud, b.cloud, u.uCloudTint.value);
    mix(a.sunCol, b.sunCol, u.uSunCol.value);
    mix(a.fog, b.fog, (this.scene.fog as THREE.Fog).color);
    mix(a.sunCol, b.sunCol, this.sun.color);
    this.hemi.color.copy(u.uHor.value as THREE.Color).lerp(this.cA.set(0xffffff), 0.55);
    this.hemi.intensity = lerp(a.hemi, b.hemi, k);
    this.sun.intensity = lerp(a.sun, b.sun, k);
    u.uStars.value = lerp(a.stars, b.stars, k);
    (u.uSun.value as THREE.Vector3).set(-0.45, lerp(a.sy, b.sy, k), -0.85).normalize();
  }

  private look = new THREE.Vector3();
  private updCamera(dt: number) {
    const k = smooth(this.camK);
    const ok = smooth(this.overK);
    const th = 2.45 * (1 - k);
    const d = lerp(5.6, this.camDist, k);
    const fx = this.px * 0.72 * k;
    const h = lerp(1.7, this.camH + this.py * (0.6 + 0.35 * clamp(this.py / 7, 0, 1)), k);
    const cam = this.camera;
    let cx = fx + Math.sin(th) * d, cy = h, cz = Math.cos(th) * d;
    let lx = fx, ly = lerp(1.25, 1.7 + this.py * 0.62, k), lz = lerp(1.0, -9, k);
    if (ok > 0) {
      cx = lerp(cx, this.px - 1.9, ok);
      cy = lerp(cy, 2.5 + this.py, ok);
      cz = lerp(cz, 4.6, ok);
      lx = lerp(lx, this.px + 0.3, ok);
      ly = lerp(ly, 1.2 + this.py, ok);
      lz = lerp(lz, -0.6, ok);
    }
    this.shake = Math.max(0, this.shake - dt * 1.6);
    const sh = this.shake * this.shake * 0.5;
    cam.position.set(cx + (rnd() - 0.5) * sh, cy + (rnd() - 0.5) * sh, cz);
    cam.lookAt(this.look.set(lx, ly, lz));
    const fovKick = this.phase === 'run' ? clamp((this.speed - V0) / (VMAX - V0), 0, 1) * 5 : 0;
    if (Math.abs(cam.zoom - (1 - fovKick * 0.012)) > 0.001) {
      cam.zoom = 1 - fovKick * 0.012;
      cam.updateProjectionMatrix();
    }
    this.sky.position.copy(cam.position);
  }
}
