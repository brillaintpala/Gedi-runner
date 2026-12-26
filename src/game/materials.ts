import * as THREE from 'three';

/** Shared uniform that bends the whole world away from the camera (curved-road look). */
export const bendU = { value: new THREE.Vector2(0, 0) };

const BEND = `#include <project_vertex>
{ float bz = mvPosition.z; mvPosition.y -= bz * bz * uBend.y; mvPosition.x += bz * bz * uBend.x; gl_Position = projectionMatrix * mvPosition; }`;

export function bend<T extends THREE.Material>(m: T): T {
  m.onBeforeCompile = (s) => {
    s.uniforms.uBend = bendU;
    s.vertexShader = 'uniform vec2 uBend;\n' + s.vertexShader.replace('#include <project_vertex>', BEND);
  };
  return m;
}

// 3-tone cel shading ramp
const gd = new Uint8Array([92, 168, 255, 255]);
export const gradientMap = new THREE.DataTexture(gd, 4, 1, THREE.RedFormat);
gradientMap.minFilter = THREE.NearestFilter;
gradientMap.magFilter = THREE.NearestFilter;
gradientMap.generateMipmaps = false;
gradientMap.needsUpdate = true;

/** Lit, vertex-coloured toon material used by every merged model. */
export const vcMat = bend(new THREE.MeshToonMaterial({ vertexColors: true, gradientMap }));
/** Unlit vertex-coloured material: lamps, bulbs, glows. */
export const glowMat = bend(new THREE.MeshBasicMaterial({ vertexColors: true }));

const outlines = new Map<string, THREE.Material>();
/** Inverted-hull ink outline. */
export function outlineMat(th: number, color = 0x1d1326): THREE.Material {
  const key = th + '_' + color;
  let m = outlines.get(key);
  if (!m) {
    const mm = new THREE.MeshBasicMaterial({ color, side: THREE.BackSide });
    const u = { value: th };
    mm.onBeforeCompile = (s) => {
      s.uniforms.uBend = bendU;
      s.uniforms.uTh = u;
      s.vertexShader =
        'uniform vec2 uBend;\nuniform float uTh;\n' +
        s.vertexShader
          .replace('#include <begin_vertex>', 'vec3 transformed = position + normalize(normal) * uTh;')
          .replace('#include <project_vertex>', BEND);
    };
    m = mm;
    outlines.set(key, m);
  }
  return m;
}

export function texToon(map: THREE.Texture): THREE.MeshToonMaterial {
  return bend(new THREE.MeshToonMaterial({ map, gradientMap }));
}
export function texBasic(map: THREE.Texture, transparent = false): THREE.MeshBasicMaterial {
  return bend(new THREE.MeshBasicMaterial({ map, transparent }));
}

/** Anime sky dome: gradient, sun / moon, stars, drifting cumulus clouds. */
export function skyMaterial(cloud: THREE.Texture): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: false,
    fog: false,
    uniforms: {
      uTop: { value: new THREE.Color() },
      uHor: { value: new THREE.Color() },
      uBot: { value: new THREE.Color() },
      uCloudTint: { value: new THREE.Color() },
      uSunCol: { value: new THREE.Color() },
      uSun: { value: new THREE.Vector3(-0.45, 0.26, -0.85).normalize() },
      uCloud: { value: cloud },
      uStars: { value: 0 },
      uTime: { value: 0 },
    },
    vertexShader: `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform vec3 uTop, uHor, uBot, uCloudTint, uSunCol, uSun; uniform sampler2D uCloud; uniform float uStars, uTime;
      varying vec3 vP;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main(){
        vec3 d = normalize(vP); float h = d.y;
        vec3 col = mix(uHor, uTop, pow(clamp(h * 1.6, 0.0, 1.0), 0.75));
        col = mix(col, uBot, smoothstep(0.0, -0.22, h));
        float sd = max(dot(d, uSun), 0.0);
        col += uSunCol * (smoothstep(0.9987, 0.9992, sd) + pow(sd, 110.0) * 0.35);
        vec2 sp = vec2(atan(d.x, d.z), asin(clamp(d.y, -1.0, 1.0))) * 70.0;
        vec2 ip = floor(sp);
        float st = step(0.982, hash(ip)) * smoothstep(0.42, 0.08, length(fract(sp) - 0.5));
        col += vec3(st) * uStars * smoothstep(0.02, 0.2, h) * (0.65 + 0.35 * sin(uTime * 3.0 + hash(ip) * 40.0));
        float u = atan(d.x, -d.z) / 6.28318 + 0.5;
        float v = (h + 0.015) * 2.7;
        if (v > 0.0 && v < 1.0) { vec4 c = texture2D(uCloud, vec2(u * 2.0 + uTime * 0.0025, v)); col = mix(col, c.rgb * uCloudTint, c.a); }
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}
