// A plush king: body, two arms that swing a pan or a pot lid, a hat or a crown, and a little life of its own.
import * as THREE from '../../vendor/three.bundle.js';
import { clamp, damp, lerp } from '../util.js';

// where a hat sits: [height, forward, size] on every animal's head (the hats fit a ball of radius 1.25)
const HEAD = { bear: [7.75, 0.2, 1.62], bunny: [7.45, 0.15, 1.5], cat: [7.6, 0.15, 1.6], elephant: [7.65, 0.1, 1.68], dino: [7.5, 0.5, 1.5], duckling: [7.7, 0.1, 1.6] };
const has = (M, path) => { try { M.mesh(path); return true; } catch (e) { return false; } };

export class King {
  // look: an entry of data/kings.js; tool: 'pan', 'lid' or null
  constructor(M, parent, look, { hat = 'none', tool = null, size = 1 } = {}) {
    this.M = M; this.look = look;
    this.root = new THREE.Group(); parent.add(this.root);
    this.body = new THREE.Group(); this.body.scale.setScalar(size); this.root.add(this.body);
    const im = M.place('crowd/' + look.kind, 0, 0, 0, { color: look.fur, parent: this.body }); im.frustumCulled = false;
    this.arms = new THREE.Group(); this.arms.position.y = 5; this.body.add(this.arms);
    const a = M.place(look.kind === 'duckling' ? 'crowd/arms_wing' : 'crowd/arms_fur', 0, 0, 0, { color: look.fur, parent: this.arms }); a.frustumCulled = false;
    this.head = new THREE.Group(); const [y, z, s] = HEAD[look.kind]; this.head.position.set(0, y, z); this.head.scale.setScalar(s); this.body.add(this.head);
    this.setHat(hat);
    if (tool) this.hold(tool);
    this.t = 0; this.swingT = 9; this.sad = 0; this.joy = 0; this.lift = 0.35; this.ph = (look.id.charCodeAt(0) * 7 + look.id.charCodeAt(1)) % 6;
  }
  setHat(kind) {
    if (this.hatMesh) this.head.remove(this.hatMesh);
    this.hatMesh = null; this.hat = kind;
    if (!kind || kind === 'none') return;
    const path = kind === 'king' ? (has(this.M, 'castle/crownking') ? 'castle/crownking' : 'hats/hat_crown') : 'hats/hat_' + kind;
    this.hatMesh = this.M.place(path, 0, 0, 0, { parent: this.head });
  }
  hold(tool) {
    const path = 'castle/' + tool, g = this.tool = new THREE.Group();
    // in the right paw, the flat side forward
    g.position.set(-2.5, -2.4, 1.5); g.rotation.set(Math.PI / 2, 0, 0); this.arms.add(g);
    if (has(this.M, path)) { const m = this.M.place(path, 0, tool === 'lid' ? 2.2 : 0, 0, { parent: g, ry: -Math.PI / 2 }); m.scale.setScalar(tool === 'lid' ? 0.95 : 0.78); }
  }
  swing(q = 1) { this.swingT = 0; this.swingQ = q; }
  // joy, sad: 0 to 1; look: which way the head part leans
  update(dt, { joy = 0, sad = 0, ready = 0 } = {}) {
    this.t += dt; this.swingT += dt;
    this.joy = damp(this.joy, joy, 7, dt); this.sad = damp(this.sad, sad, 7, dt); this.ready = damp(this.ready || 0, ready, 9, dt);
    const t = this.t + this.ph, hop = Math.abs(Math.sin(t * 7)) * this.joy * 1.6, breathe = 1 + Math.sin(t * 2.3) * 0.012;
    this.body.position.y = hop; this.body.scale.set(1 / breathe, breathe, 1 / breathe);
    this.body.rotation.z = Math.sin(t * 1.4) * 0.03 + Math.sin(t * 7) * 0.08 * this.joy;
    this.body.rotation.x = this.sad * 0.12 - this.ready * 0.05;
    // arms: a little up; ready to bat: the pan up beside the head; joy: up and waving
    let up = 0.25 + 0.05 * Math.sin(t * 1.9) + this.ready * 1.35 + this.joy * (1.9 + 0.4 * Math.sin(t * 11)) - this.sad * 0.2;
    const s = this.swingT;
    if (s < 0.42) up = s < 0.07 ? lerp(2.1, 0.75, s / 0.07) : lerp(0.75, up, clamp((s - 0.16) / 0.26, 0, 1));
    this.arms.rotation.x = -up;
    this.body.rotation.y = s < 0.3 ? Math.sin((s / 0.3) * Math.PI) * 0.35 : 0;
  }
  dispose() { this.root.removeFromParent(); }
}
