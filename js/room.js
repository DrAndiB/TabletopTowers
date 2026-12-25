// What the kitchen has at its windows: the panes themselves, four skies, and a string of fairy lights in December.
import * as THREE from '../vendor/three.bundle.js';
import * as TX from './textures.js';
import { rng, TAU } from './util.js';

// things that give light are brighter than white (HDR), so the bloom pass picks out them alone
const GLOW = 3;
const hdr = (k = GLOW) => new THREE.Color(k, k, k);

// ---------- shared soft glow ----------
let glowTex = null;

export function glowTexture() {
  if (glowTex) return glowTex;
  const c = TX.makeCanvas(64), g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.22, 'rgba(255,255,255,0.6)'); gr.addColorStop(0.55, 'rgba(255,255,255,0.14)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  glowTex = TX.toTexture(c, { wrap: false });
  glowTex.userData.shared = true;
  return glowTex;
}

// ---------- window panes painted on a canvas (day or night), with optional falling snow ----------
export function paneWindow(group, { x, y, z, w, h, ry = 0, sky, frame = 0xf7f4ee, snow = 0, sill = true, depth = 3 }) {
  const cw = 512, ch = Math.round((512 * h) / w);
  const base = TX.makeCanvas(cw, ch);
  sky(base.getContext('2d'), cw, ch);
  const live = snow ? TX.makeCanvas(cw, ch) : base;
  const tex = TX.toTexture(live, { wrap: false });
  const win = new THREE.Group();
  win.position.set(x, y, z); win.rotation.y = ry;
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: true }));
  win.add(glass);
  // the frame: four sides and a cross of glazing bars
  const fm = new THREE.MeshStandardMaterial({ color: frame, roughness: 0.5 });
  const bar = (bw, bh, bx, by, bd = depth) => { const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), fm); m.position.set(bx, by, bd / 2 - 0.4); m.castShadow = true; m.receiveShadow = true; win.add(m); };
  const fw = Math.max(2.4, w * 0.04);
  bar(w + 2 * fw, fw, 0, h / 2 + fw / 2); bar(w + 2 * fw, fw, 0, -h / 2 - fw / 2);
  bar(fw, h, -w / 2 - fw / 2, 0); bar(fw, h, w / 2 + fw / 2, 0);
  bar(fw * 0.5, h, 0, 0, depth * 0.6); bar(w, fw * 0.5, 0, h * 0.1, depth * 0.6);
  if (sill) { const s = new THREE.Mesh(new THREE.BoxGeometry(w + 4 * fw, 1.6, 9), fm); s.position.set(0, -h / 2 - fw - 0.8, 4); s.castShadow = true; s.receiveShadow = true; win.add(s); }
  group.add(win);
  const flakes = [];
  const r = rng(91);
  for (let i = 0; i < snow; i++) flakes.push({ x: r() * cw, y: r() * ch, s: 1 + r() * 2.6, v: 14 + r() * 30, ph: r() * TAU });
  let acc = 0;
  const out = {
    group: win, sillY: y - h / 2 - fw - 0.8 + 0.8,
    update(dt, t) {
      if (!snow) return;
      acc += dt;
      if (acc < 1 / 20) return;
      const step = acc; acc = 0;
      const g = live.getContext('2d');
      g.drawImage(base, 0, 0);
      g.fillStyle = 'rgba(255,255,255,0.9)';
      for (const f of flakes) {
        f.y += f.v * step; f.x += Math.sin(t * 0.8 + f.ph) * 8 * step;
        if (f.y > ch + 4) { f.y = -4; f.x = r() * cw; }
        g.globalAlpha = 0.45 + 0.4 * (f.s / 3.6);
        g.beginPath(); g.arc(f.x, f.y, f.s, 0, TAU); g.fill();
      }
      g.globalAlpha = 1;
      tex.needsUpdate = true;
    },
  };
  return out;
}

// a bright summer morning: sky, a soft sun glow, leaves of the tree outside
export function daySky(seed = 5) {
  return (g, w, h) => {
    const r = rng(seed);
    const s = g.createLinearGradient(0, 0, 0, h);
    s.addColorStop(0, '#8fd0f5'); s.addColorStop(0.7, '#d6f0fb'); s.addColorStop(1, '#fff6dc');
    g.fillStyle = s; g.fillRect(0, 0, w, h);
    const sun = g.createRadialGradient(w * 0.25, h * 0.2, 0, w * 0.25, h * 0.2, w * 0.45);
    sun.addColorStop(0, 'rgba(255,250,225,1)'); sun.addColorStop(0.2, 'rgba(255,244,205,0.7)'); sun.addColorStop(1, 'rgba(255,244,205,0)');
    g.fillStyle = sun; g.fillRect(0, 0, w, h);
    // a few clouds
    g.fillStyle = 'rgba(255,255,255,0.85)';
    for (let k = 0; k < 3; k++) { const cx = w * (0.45 + k * 0.2), cy = h * (0.25 + r() * 0.2); for (let j = 0; j < 5; j++) { g.beginPath(); g.ellipse(cx + (j - 2) * w * 0.03, cy + Math.sin(j) * h * 0.02, w * 0.045, h * 0.05, 0, 0, TAU); g.fill(); } }
    // leaves hanging into the top corners
    for (const [cx, cy, n] of [[w * 0.95, 0, 40], [w * 0.05, -h * 0.05, 26]]) {
      for (let k = 0; k < n; k++) {
        const a = r() * TAU, d = r() * w * 0.22;
        g.fillStyle = ['#4f9a4a', '#6cb35a', '#3d7f3f', '#86c46a'][k % 4];
        g.globalAlpha = 0.85;
        g.beginPath(); g.ellipse(cx + Math.cos(a) * d, cy + Math.abs(Math.sin(a)) * d * 0.9, w * 0.035, h * 0.03, a, 0, TAU); g.fill();
      }
      g.globalAlpha = 1;
    }
    // the far garden hedge along the bottom
    g.fillStyle = '#7fbf6a';
    for (let x = 0; x < w; x += w * 0.04) { g.beginPath(); g.arc(x, h * 1.02, w * 0.05, 0, TAU); g.fill(); }
  };
}

// a summer evening: the sun just down, an orange-to-violet sky, a thin moon, trees and roofs in silhouette
export function duskSky(seed = 7) {
  return (g, w, h) => {
    const r = rng(seed);
    const s = g.createLinearGradient(0, 0, 0, h);
    s.addColorStop(0, '#3a3f86'); s.addColorStop(0.45, '#9a5aa0'); s.addColorStop(0.8, '#f28a5a'); s.addColorStop(1, '#ffc66e');
    g.fillStyle = s; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 25; k++) { g.fillStyle = `rgba(255,255,255,${0.3 + r() * 0.6})`; g.fillRect(r() * w, r() * h * 0.35, 1.5, 1.5); }
    g.fillStyle = '#fff6dc'; g.beginPath(); g.arc(w * 0.72, h * 0.2, w * 0.05, 0, TAU); g.fill();
    g.fillStyle = '#4a4890'; g.beginPath(); g.arc(w * 0.74, h * 0.19, w * 0.045, 0, TAU); g.fill();
    // trees and roofs against the glow
    g.fillStyle = '#2a2448';
    for (let x = -20; x < w + 40; x += w * 0.09) { const th = h * (0.18 + r() * 0.14); g.beginPath(); g.ellipse(x, h - th * 0.6, w * 0.06, th, 0, 0, TAU); g.fill(); }
    for (let x = 0; x < w; x += w * 0.22) { const bh = h * (0.12 + r() * 0.08); g.fillRect(x, h - bh, w * 0.16, bh); g.beginPath(); g.moveTo(x - 4, h - bh); g.lineTo(x + w * 0.08, h - bh - h * 0.07); g.lineTo(x + w * 0.16 + 4, h - bh); g.fill(); if (r() < 0.8) { g.fillStyle = '#ffcf6a'; g.fillRect(x + w * 0.05, h - bh * 0.7, w * 0.03, bh * 0.25); g.fillStyle = '#2a2448'; } }
  };
}

// a winter sunrise: pink and gold low in the sky, snowy roofs, smoke from a chimney
export function sunriseSky(seed = 3) {
  return (g, w, h) => {
    const r = rng(seed);
    const s = g.createLinearGradient(0, 0, 0, h);
    s.addColorStop(0, '#7fa6d8'); s.addColorStop(0.5, '#f4b7b0'); s.addColorStop(0.85, '#ffd79a'); s.addColorStop(1, '#fff1d0');
    g.fillStyle = s; g.fillRect(0, 0, w, h);
    const sun = g.createRadialGradient(w * 0.3, h * 0.8, 0, w * 0.3, h * 0.8, w * 0.35);
    sun.addColorStop(0, 'rgba(255,240,200,1)'); sun.addColorStop(0.15, 'rgba(255,220,160,0.7)'); sun.addColorStop(1, 'rgba(255,220,160,0)');
    g.fillStyle = sun; g.fillRect(0, 0, w, h);
    let x = -10;
    while (x < w) {
      const bw = w * (0.14 + r() * 0.1), bh = h * (0.16 + r() * 0.12), top = h - bh;
      g.fillStyle = '#8a7f98'; g.fillRect(x, top, bw, bh);
      g.fillStyle = '#f6f4f8'; g.beginPath(); g.moveTo(x - 4, top + 2); g.lineTo(x + bw / 2, top - h * 0.07); g.lineTo(x + bw + 4, top + 2); g.closePath(); g.fill();
      if (r() < 0.5) { g.fillStyle = 'rgba(255,255,255,0.6)'; for (let k = 0; k < 5; k++) { g.beginPath(); g.arc(x + bw * 0.75 + k * 3, top - h * 0.12 - k * h * 0.05, 4 + k * 2, 0, TAU); g.fill(); } }
      x += bw + w * 0.03;
    }
  };
}

// a snowy afternoon: low grey-blue sky, snow on the hills, dark firs
export function snowSky(seed = 12) {
  return (g, w, h) => {
    const r = rng(seed);
    const s = g.createLinearGradient(0, 0, 0, h);
    s.addColorStop(0, '#56709f'); s.addColorStop(0.6, '#a6badb'); s.addColorStop(1, '#e9eef6');
    g.fillStyle = s; g.fillRect(0, 0, w, h);
    g.fillStyle = '#f4f7fb';
    g.beginPath(); g.moveTo(0, h * 0.78); g.quadraticCurveTo(w * 0.25, h * 0.62, w * 0.47, h * 0.74); g.quadraticCurveTo(w * 0.75, h * 0.58, w, h * 0.72); g.lineTo(w, h); g.lineTo(0, h); g.fill();
    g.fillStyle = '#2f3f5a';
    for (let k = 0; k < 7; k++) { const x = r() * w, th = h * (0.1 + r() * 0.12), base = h * (0.8 + r() * 0.06); g.beginPath(); g.moveTo(x, base - th); g.lineTo(x - th * 0.32, base); g.lineTo(x + th * 0.32, base); g.fill(); }
  };
}

// ---------- fairy lights: bulbs on a wire through a list of points, sagging between them ----------
const FAIRY = [0xffd59a, 0xffd59a, 0xff7a6a, 0xffd59a, 0x8fe8a0, 0xffd59a, 0x8cc8ff, 0xffe066];

export class FairyLights {
  constructor(group, points, { sag = 2, per = 6, bulb = 0.55, halo = 5, seed = 4, wire = 0x2a3a2c, colors = FAIRY } = {}) {
    const pts = [];
    for (let i = 0; i < points.length - 1; i++) {
      const a = new THREE.Vector3(...points[i]), b = new THREE.Vector3(...points[i + 1]);
      for (let k = 0; k < per; k++) { const u = k / per, p = a.clone().lerp(b, u); p.y -= sag * 4 * u * (1 - u); pts.push(p); }
    }
    pts.push(new THREE.Vector3(...points[points.length - 1]));
    const curve = new THREE.CatmullRomCurve3(pts);
    const wireM = new THREE.Mesh(new THREE.TubeGeometry(curve, pts.length * 3, 0.12, 4, false), new THREE.MeshStandardMaterial({ color: wire, roughness: 0.7 }));
    group.add(wireM);
    // bulbs every so often along the wire, hanging just below it
    const r = rng(seed), n = Math.max(2, Math.round(curve.getLength() / 3.2));
    this.n = n;
    this.base = new Float32Array(n * 3);
    this.ph = new Float32Array(n);
    this.sp = new Float32Array(n);
    const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), c = new THREE.Color();
    const im = new THREE.InstancedMesh(new THREE.SphereGeometry(bulb, 8, 6).scale(1, 1.35, 1), new THREE.MeshBasicMaterial({ color: hdr() }), n);
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < n; i++) {
      const p = curve.getPointAt((i + 0.5) / n);
      p.y -= bulb * 1.2;
      pos.set([p.x, p.y, p.z], i * 3);
      c.set(colors[i % colors.length]);
      this.base.set([c.r, c.g, c.b], i * 3);
      col.set([c.r, c.g, c.b], i * 3);
      this.ph[i] = r() * TAU; this.sp[i] = 0.6 + r() * 1.8;
      m4.makeTranslation(p.x, p.y, p.z); im.setMatrixAt(i, m4); im.setColorAt(i, c);
    }
    im.instanceMatrix.needsUpdate = true;
    im.castShadow = false; im.receiveShadow = false;
    im.computeBoundingSphere();
    group.add(im);
    this.bulbs = im;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3).setUsage(THREE.DynamicDrawUsage));
    this.halo = new THREE.Points(geo, new THREE.PointsMaterial({ size: halo, map: glowTexture(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.85 }));
    this.halo.renderOrder = 5;
    group.add(this.halo);
    this.parts = [wireM, im, this.halo];
    this.c = c;
  }
  // a gentle twinkle: each bulb breathes at its own pace
  update(t) {
    const col = this.halo.geometry.attributes.color;
    for (let i = 0; i < this.n; i++) {
      const k = 0.55 + 0.45 * Math.sin(t * this.sp[i] + this.ph[i]);
      col.array[i * 3] = this.base[i * 3] * k; col.array[i * 3 + 1] = this.base[i * 3 + 1] * k; col.array[i * 3 + 2] = this.base[i * 3 + 2] * k;
    }
    col.needsUpdate = true;
  }
}
