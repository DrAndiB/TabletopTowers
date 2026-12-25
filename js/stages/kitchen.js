// The kitchen: cupboards, a tiled wall with the window over the sink, the dresser at the far end, and the table everything
// happens on. The game plays along +x: the player at the near end (x = 0), the castle at the far end (x = 125).
import * as THREE from '../../vendor/three.bundle.js';
import { S } from '../dressing.js';
import { Play, closeRoom } from '../play.js';
import { paneWindow, sunriseSky, daySky, duskSky, snowSky, FairyLights } from '../room.js';

// the same kitchen at four times of the day and the year
export const MOODS = {
  morning: {
    light: { sunDir: [-0.42, 0.78, -0.62], sunColor: 0xffd2a0, sunIntensity: 2.5, hemiSky: 0xe2e8f6, hemiGround: 0x6a4a33, hemiIntensity: 0.66, envIntensity: 0.55, exposure: 1.0, background: 0x2a2421, shadowRadius: 4 },
    sky: sunriseSky, floor: 0x9fb5ad, paper: { bg: '#efe3c8', ink: '#e2d3ae', dot: '#d9a05a' }, wood: [0x86ab8e, 0x7aa083], table: [0xb5835a, 0xa97850, 0xc08f64, 0xb07c50], tiles: 0xf0e6d0,
  },
  noon: {
    light: { sunDir: [-0.5, 0.95, -0.45], sunColor: 0xfff2dc, sunIntensity: 2.7, hemiSky: 0xdfecff, hemiGround: 0x7a6a58, hemiIntensity: 0.8, envIntensity: 0.6, exposure: 1.0, background: 0x2b2f33, shadowRadius: 3 },
    sky: daySky, floor: 0x8fb0c4, paper: { bg: '#dfe9ea', ink: '#c9dadb', dot: '#e8a35c' }, wood: [0x8fb3c7, 0x81a5ba], table: [0xc79c6d, 0xbb8f61, 0xd1a878, 0xc2966a], tiles: 0xf4f1e8,
  },
  evening: {
    light: { sunDir: [-0.55, 0.62, -0.55], sunColor: 0xffb070, sunIntensity: 2.2, hemiSky: 0xc9bfe0, hemiGround: 0x6e4630, hemiIntensity: 0.62, envIntensity: 0.5, exposure: 1.05, background: 0x211a20, shadowRadius: 5 },
    sky: duskSky, floor: 0xb59a86, paper: { bg: '#e7cfae', ink: '#d9bb93', dot: '#b5563c' }, wood: [0xc58a5c, 0xb77d51], table: [0xa06e48, 0x94643f, 0xab7a52, 0x9a6943], tiles: 0xf1dfc0,
  },
  winter: {
    light: { sunDir: [-0.45, 0.8, -0.5], sunColor: 0xffc890, sunIntensity: 2.1, hemiSky: 0xbccbec, hemiGround: 0x5c3e30, hemiIntensity: 0.68, envIntensity: 0.52, exposure: 1.05, background: 0x1b1d28, shadowRadius: 5 },
    sky: snowSky, snow: 1, fairy: true, floor: 0xa5796a, paper: { bg: '#7c2f34', ink: '#8b3b3f', dot: '#d9b46a' }, wood: [0x5f8f76, 0x54836b], table: [0xa9744b, 0x9d6a43, 0xb58157, 0xa36f48], tiles: 0xf0e3cf,
  },
};

export class Kitchen extends Play {
  buildRoom(K, mood) {
    const m = MOODS[mood];
    this.ctx.R.setLighting(m.light);
    this.buildKitchen(K, mood);
    closeRoom(K, [{ x: 420, z: 60, ry: -Math.PI / 2, w: 460, y: -76, window: [150, 96, 142], view: m.sky(8) }, { x: -300, z: 60, ry: Math.PI / 2, w: 460, y: -76 }], { h: 280, paper: this.paper });
    if (m.fairy) this.fairy = new FairyLights(K.group, [[379, 3, -108], [378, 10, -54], [378, 3, 0], [378, 10, 54], [379, 3, 108]].map((p) => new THREE.Vector3(...p)), { sag: 4, per: 7, bulb: 0.9, halo: 8 });
  }

  buildKitchen(K, mood) {
    const g = K.group, m = MOODS[mood];
    // the kitchen floor far below the table, a wall of cupboards behind
    const M = K.M, FY = -76, ZW = -150;
    M.tiles({ floor: true, x0: -300, x1: 420, y0: ZW, y1: 290, z: FY, w: 36, h: 36, bond: 0, grout: 0x8b948f, rough: 0.35, vary: 0.08, tilt: 0.0015, colorAt: (u, v, i, j) => ((i + j) % 2 ? 0xe9e3d6 : m.floor), seed: 6 });
    this.paper = K.TX.toTexture(M.leafPaper(m.paper));
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(720, 280), K.std({ color: 0xf1e6cf, roughness: 0.95 }));
    wall.position.set(60, FY + 140, ZW - 0.4); g.add(wall);
    // cream tiles over the worktop, sage-green cupboards, the window over the sink between them
    this.pane = paneWindow(g, { x: 66, y: 76, z: ZW + 0.4, w: 112, h: 72, sky: m.sky(3), depth: 3, snow: m.snow || 0 });
    M.tiles({ x0: -300, x1: 420, y0: 16, y1: 128, z: ZW, w: 15, h: 7.5, color: m.tiles, grout: 0xcfc3a8, vary: 0.1, seed: 14, skip: (x, y) => Math.abs(x - 66) < 50 && y > 44 && y < 108 });
    const sage = { color: m.wood[0], rough: 0.5 }, sageD = { color: m.wood[1], rough: 0.55 }, brass = { color: 0xd9b45e, metal: 1, rough: 0.28 };
    const door = (x, y, z, w, h, knob) => [{ geo: M.box(w, h, 1.6, 0.4), pos: [x, y, z], ...sageD }, ...[-1, 1].flatMap((s) => [{ geo: M.box(w, 6.4, 1.2, 0.35), pos: [x, y + s * (h / 2 - 3.2), z + 1], ...sage }, { geo: M.box(6.4, h - 12, 1.2, 0.35), pos: [x + s * (w / 2 - 3.2), y, z + 1], ...sage }]), { geo: new THREE.SphereGeometry(1.5, 14, 10), pos: [x + knob * (w / 2 - 3.2), y - Math.sign(y) * (h / 2 - 9), z + 2.8], ...brass }];
    const parts = [];
    for (const [a, n] of [[-300, 5], [164, 4]]) { parts.push({ geo: M.box(n * 58, 72, 26, 0.6), pos: [a + n * 29, 72, ZW + 13], ...sageD }); for (let k = 0; k < n; k++) parts.push(...door(a + 29 + k * 58, 72, ZW + 26.8, 56, 69, k % 2 ? -1 : 1)); }
    parts.push({ geo: M.box(720, 86, 54, 0.6), pos: [60, FY + 44, -122], ...sageD }); for (let k = 0; k < 12; k++) parts.push(...door(-270 + k * 60, FY + 44, -94.2, 57, 76, k % 2 ? -1 : 1));
    parts.push({ geo: M.box(720, 3.4, 62, 0.8), pos: [60, 13.8, -119.6], color: 0xb98552, rough: 0.4, code: S.wood });
    M.build(parts);
    M.place('home/taps', 66, 15.5, -134); M.place('kitchen/mixer', -34, 16.4, -118, { ry: 0.5 }); M.place('home/jar', -84, 15.5, -124); M.place('kitchen/cookbook', -120, 15.5, -120, { ry: 0.3 }); M.place('kitchen/bowl', 164, 15.5, -118, { ry: 1 }); M.place('kitchen/flourbag', 214, 15.5, -120, { ry: 0.2 }); M.place('home/candle', 40, this.pane.sillY, ZW + 6, { scale: 0.62 });
    // the dresser at the far end, under the other window, with the good things on it
    const dress = [{ geo: M.box(36, 76, 210, 0.8), pos: [0, 38, 0], ...sageD }, { geo: M.box(42, 3.4, 218, 0.9), pos: [-1, 77.7, 0], color: 0xb98552, rough: 0.4, code: S.wood }];
    for (let k = 0; k < 4; k++) { const z = -78 + k * 52; dress.push({ geo: M.box(1.6, 48, 48, 0.4), pos: [-18.6, 27, z], ...sage }, { geo: M.box(1.6, 18, 48, 0.4), pos: [-18.6, 62.5, z], ...sage }, { geo: new THREE.SphereGeometry(1.7, 14, 10), pos: [-20.6, 62.5, z], ...brass }, { geo: new THREE.SphereGeometry(1.7, 14, 10), pos: [-20.6, 44, z + (k % 2 ? -18 : 18)], ...brass }); }
    M.build(dress, { x: 401, y: FY, z: 0 });
    M.place('kitchen/cake', 396, 3.4, 4); M.place('home/jar', 398, 3.4, -46); M.place('home/teapot', 394, 3.4, 52, { ry: 1.2 }); M.place('kitchen/house1', 396, 4.6, -84, { ry: -1.2, scale: 1.8 }); M.place('home/candle', 396, 3.4, 86, { ry: -1.5 });
    // the table: broad planks of polished wood on four turned legs
    M.build([{ geo: M.box(271, 3.6, 113, 0.9), pos: [90, -2, 0], color: 0x9a6a44, rough: 0.36, code: S.wood }, { geo: M.box(246, 9, 92, 0.6), pos: [90, -8, 0], color: 0x8a5a36, rough: 0.45, code: S.wood },
      ...[-32, 212].flatMap((x) => [-44, 44].map((z) => ({ geo: K.lathe([[0.01, 0], [2.6, 0], [3.4, 3], [2.6, 8], [4.2, 40], [4.8, 56], [3.6, 59], [4.8, 62], [4.8, 72], [0.01, 72]], 18), pos: [x, FY, z], color: 0x8a5a36, rough: 0.45, code: S.woodUp })))]);
    M.boards({ x0: -45, x1: 225, z0: -56, z1: 56, w: 14, len: 300, colors: m.table, rough: 0.36, gap: 0.05, bevel: 0.1, under: 0x3a2414, seed: 77 });
    // polished till it shines: the caps, the egg cups and the breakfast things reflected in it
    const gloss = new THREE.Mesh(new THREE.PlaneGeometry(270, 112).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x000000, transparent: true, opacity: 0, depthWrite: false }));
    gloss.position.set(90, 0.013, 0); gloss.userData.live = true; g.add(gloss);
    this.ctx.R.addMirror(gloss, { y: 0, strength: 0.24, blur: 3, over: true });
    // breakfast: fruit, mugs, a pot of tea in its cosy, toast in the rack, jam, the cereal and the milk
    M.place('home/fruitbowl', 211, 0, -42, { scale: 0.9 }); K.contact(211, -42, 9, 9, 0.4);
    M.place('kitchen/mug', -25, 0, 38, { ry: 0.7 }); K.contact(-25, 38, 6, 6, 0.4); M.place('kitchen/mug', -6, 0, 47, { ry: 2.2 }); K.contact(-6, 47, 6, 6, 0.4);
    M.place('home/teapot', 208, 0, 43, { ry: 0.25 }); K.contact(208, 43, 12, 10, 0.4);
    M.place('home/toastrack', 28, 0, 46, { ry: 0.1 }); K.contact(28, 46, 10, 5, 0.3);
    M.many('kitchen/toast', [-6, -2, 2].map((x) => ({ x: 28 + x * Math.cos(0.1), y: 7.6, z: 46 - x * Math.sin(0.1), order: 'YXZ', ry: 0.1, rz: Math.PI / 2, rx: 0, sx: 0.88, sy: 0.9, sz: 0.62 })));
    M.place('home/jam', 52, 0, 45, { ry: 0.4 }); K.contact(52, 45, 4.5, 4.5, 0.35);
    M.place('home/milk', -5, 0, -43, { ry: 0.4 }); K.contact(-5, -43, 5, 5, 0.4);
    M.many('kitchen/salt', [{ x: 186, z: 47, s: 0.9 }]); M.many('kitchen/pepper', [{ x: 193, z: 45, s: 0.9 }]);
    M.place('kitchen/eggbox', 88, 0, 44, { ry: 1.5 }); K.contact(88, 44, 16, 12, 0.35);
    const bc = K.TX.makeCanvas(256, 384), b2 = bc.getContext('2d');
    b2.fillStyle = '#f2c230'; b2.fillRect(0, 0, 256, 384); b2.fillStyle = '#d9472b'; b2.beginPath(); b2.moveTo(0, 0); b2.lineTo(256, 0); b2.lineTo(256, 78); b2.quadraticCurveTo(128, 120, 0, 78); b2.fill();
    b2.fillStyle = '#fff'; b2.font = '58px "Lilita One", Impact, sans-serif'; b2.textAlign = 'center'; b2.fillText('CRUNCH', 128, 66);
    b2.fillStyle = '#f7f4ec'; b2.beginPath(); b2.ellipse(128, 292, 104, 60, 0, 0, Math.PI * 2); b2.fill(); b2.fillStyle = '#3d7bd9'; b2.beginPath(); b2.moveTo(24, 292); b2.quadraticCurveTo(34, 372, 128, 376); b2.quadraticCurveTo(222, 372, 232, 292); b2.fill();
    for (let k = 0; k < 26; k++) { b2.strokeStyle = k % 3 ? '#c98a4b' : '#a86a30'; b2.lineWidth = 8; b2.beginPath(); b2.arc(48 + (k * 61) % 160, 250 + (k * 37) % 42, 9, 0, Math.PI * 2); b2.stroke(); }
    const side = K.std({ color: 0xf2c230, roughness: 0.7 }), box = new THREE.Mesh(new THREE.BoxGeometry(15, 23, 5.4), [side, side, side, side, K.std({ map: K.TX.toTexture(bc, { wrap: false }), roughness: 0.6 }), side]);
    box.position.set(-25, 11.5, -45); box.rotation.y = 0.25; box.castShadow = true; g.add(box); K.contact(-25, -45, 9, 4, 0.4, 0.25);
  }
}
