import * as THREE from 'three';

const mk = (w: number, h: number) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return { c, g: c.getContext('2d')! };
};
const wrap = (c: HTMLCanvasElement, rep = true) => {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
};
let seed = 11;
const rnd = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

export const FONT = '"Baloo Chettan 2", "Noto Sans Malayalam", "Nirmala UI", sans-serif';

/** 12m wide x 12m long tile: laterite shoulders + asphalt road with 3 lanes and pooram litter. */
export function roadTexture(): THREE.Texture {
  const S = 512;
  const { c, g } = mk(S, S);
  g.fillStyle = '#c06a3c';
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 900; i++) {
    g.fillStyle = ['#a9562e', '#d07a48', '#b8623a', '#cf8656'][i % 4];
    g.globalAlpha = 0.5;
    g.fillRect(rnd() * S, rnd() * S, 3 + rnd() * 9, 2 + rnd() * 5);
  }
  g.globalAlpha = 1;
  const x0 = S * 0.15, x1 = S * 0.85;
  g.fillStyle = '#5a5566';
  g.fillRect(x0, 0, x1 - x0, S);
  for (let i = 0; i < 1400; i++) {
    g.fillStyle = ['#655f72', '#4e4959', '#5f596c', '#6b6578'][i % 4];
    g.globalAlpha = 0.55;
    g.fillRect(x0 + rnd() * (x1 - x0 - 6), rnd() * S, 2 + rnd() * 7, 2 + rnd() * 3);
  }
  g.globalAlpha = 1;
  g.fillStyle = '#ffd43b';
  g.fillRect(x0 + 5, 0, 6, S);
  g.fillRect(x1 - 11, 0, 6, S);
  g.fillStyle = '#fff8e7';
  for (const u of [0.4, 0.6]) {
    g.fillRect(S * u - 3, 20, 6, 120);
    g.fillRect(S * u - 3, 276, 6, 120);
  }
  // firecracker paper, petals
  for (let i = 0; i < 160; i++) {
    g.fillStyle = ['#e63946', '#ff8fab', '#ffd166', '#e63946', '#ffffff'][i % 5];
    g.globalAlpha = 0.85;
    g.save();
    g.translate(rnd() * S, rnd() * S);
    g.rotate(rnd() * 3);
    g.fillRect(0, 0, 3 + rnd() * 4, 2);
    g.restore();
  }
  g.globalAlpha = 1;
  return wrap(c);
}

export function groundTexture(): THREE.Texture {
  const S = 256;
  const { c, g } = mk(S, S);
  g.fillStyle = '#5cbf6a';
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 500; i++) {
    g.fillStyle = ['#4fb05f', '#6fd07c', '#58b867', '#7bd98a', '#49a85a'][i % 5];
    g.globalAlpha = 0.6;
    g.beginPath();
    g.ellipse(rnd() * S, rnd() * S, 4 + rnd() * 14, 3 + rnd() * 7, rnd() * 3, 0, 7);
    g.fill();
  }
  for (let i = 0; i < 26; i++) {
    g.fillStyle = '#c06a3c';
    g.globalAlpha = 0.35;
    g.beginPath();
    g.ellipse(rnd() * S, rnd() * S, 6 + rnd() * 12, 4 + rnd() * 6, rnd() * 3, 0, 7);
    g.fill();
  }
  g.globalAlpha = 1;
  return wrap(c);
}

/** Fluffy anime cumulus band, wraps horizontally. */
export function cloudTexture(): THREE.Texture {
  const W = 1024, H = 256;
  const { c, g } = mk(W, H);
  const puff = (cx: number, cy: number, r: number, col: string) => {
    for (const ox of [-W, 0, W]) {
      g.fillStyle = col;
      g.beginPath();
      g.arc(cx + ox, cy, r, 0, 7);
      g.fill();
    }
  };
  for (let k = 0; k < 9; k++) {
    const cx = (k / 9) * W + rnd() * 60;
    const big = k % 3 === 0;
    const base = H - 4;
    const n = big ? 16 : 9;
    const blobs: [number, number, number][] = [];
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1) - 0.5;
      const r = (big ? 36 : 22) * (1 - Math.abs(t) * 1.1) + 10 + rnd() * 8;
      blobs.push([cx + t * (big ? 230 : 140), base - r * 0.6 - (1 - Math.abs(t) * 2) * (big ? 90 : 34) * rnd(), r]);
    }
    for (const b of blobs) puff(b[0], b[1] + 9, b[2] + 2, '#b9c8ee');
    for (const b of blobs) puff(b[0], b[1], b[2], '#ffffff');
    for (const b of blobs) puff(b[0] - b[2] * 0.2, b[1] - b[2] * 0.25, b[2] * 0.55, '#ffffff');
  }
  // erase the bottom edge softly so it melts into the horizon
  const gr = g.createLinearGradient(0, H - 40, 0, H);
  gr.addColorStop(0, 'rgba(0,0,0,0)');
  gr.addColorStop(1, 'rgba(0,0,0,1)');
  g.globalCompositeOperation = 'destination-out';
  g.fillStyle = gr;
  g.fillRect(0, H - 40, W, 40);
  const t = wrap(c);
  t.wrapT = THREE.ClampToEdgeWrapping;
  t.flipY = true;
  t.generateMipmaps = false;
  t.minFilter = THREE.LinearFilter;
  return t;
}

export function sparkTexture(): THREE.Texture {
  const { c, g } = mk(64, 64);
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.35, 'rgba(255,255,255,0.85)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  return wrap(c, false);
}

/** Malayalam shop board / banner. */
export function signTexture(text: string, bg: string, fg: string, border = '#ffd43b', w = 512, h = 112): THREE.Texture {
  const { c, g } = mk(w, h);
  g.fillStyle = border;
  g.fillRect(0, 0, w, h);
  g.fillStyle = bg;
  g.fillRect(7, 7, w - 14, h - 14);
  g.fillStyle = 'rgba(255,255,255,0.12)';
  g.fillRect(7, 7, w - 14, (h - 14) / 2);
  let size = h * 0.62;
  g.font = `800 ${size}px ${FONT}`;
  const tw = g.measureText(text).width;
  if (tw > w - 50) {
    size *= (w - 50) / tw;
    g.font = `800 ${size}px ${FONT}`;
  }
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.lineWidth = Math.max(4, size * 0.16);
  g.strokeStyle = 'rgba(0,0,0,0.55)';
  g.strokeText(text, w / 2, h / 2 + size * 0.06);
  g.fillStyle = fg;
  g.fillText(text, w / 2, h / 2 + size * 0.06);
  const t = wrap(c, false);
  return t;
}
