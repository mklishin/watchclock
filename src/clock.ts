import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
// procedural surface relief: leather grain or brushed metal, drawn once
const grains: THREE.CanvasTexture[] = [];
const grain = (brushed: boolean) => grains[+brushed] ??= drawGrain(brushed);
function drawGrain(brushed: boolean) {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d')!; x.fillStyle = '#888'; x.fillRect(0, 0, 256, 256);
  for (let i = 0; i < (brushed ? 900 : 2600); i++) {
    const v = 80 + Math.random() * 120; x.fillStyle = `rgb(${v},${v},${v})`;
    if (brushed) x.fillRect(Math.random() * 256, Math.random() * 256, 30 + Math.random() * 90, 1);
    else { x.beginPath(); x.arc(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 3, 0, 7); x.fill(); }
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
const mat = (color: number, metalness = 0.2, roughness = 0.5) =>
  new THREE.MeshPhysicalMaterial({ color, metalness, roughness, clearcoat: 0.3, transparent: true });
function add(g: THREE.Object3D, geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(geo, m); mesh.position.set(x, y, z); g.add(mesh); return mesh;
}
const disc = (r: number, h: number) => new THREE.CylinderGeometry(r, r, h, 64).rotateX(Math.PI / 2);
function rounded(w: number, h: number, r: number, depth: number) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(-x - r, y); s.quadraticCurveTo(-x, y, -x, y + r);
  s.lineTo(-x, -y - r); s.quadraticCurveTo(-x, -y, -x - r, -y);
  s.lineTo(x + r, -y); s.quadraticCurveTo(x, -y, x, -y - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return new THREE.ExtrudeGeometry(s, { depth, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 5, curveSegments: 32 });
}

// 7-segment digit, segments a..g
const SEG = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abfgcd'];
function digit(ctx: CanvasRenderingContext2D, d: number, x: number, y: number, w: number, h: number, on: string, off: string) {
  const t = w * 0.2, m = h / 2;
  const bar = (x1: number, y1: number, x2: number, y2: number) => {
    ctx.beginPath(); ctx.moveTo(x + x1, y + y1); ctx.lineTo(x + x2, y + y2); ctx.stroke();
  };
  const pos: Record<string, [number, number, number, number]> = {
    a: [t, 0, w - t, 0], b: [w, t, w, m - t], c: [w, m + t, w, h - t], d: [t, h, w - t, h],
    e: [0, m + t, 0, h - t], f: [0, t, 0, m - t], g: [t, m, w - t, m],
  };
  ctx.lineWidth = t; ctx.lineCap = 'round';
  for (const k in pos) { ctx.strokeStyle = SEG[d].includes(k) ? on : off; bar(...pos[k]); }
}

function texture(w: number, h: number, draw?: (c: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d')!; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; draw?.(ctx);
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  return { ctx, map };
}
const printed = (map: THREE.Texture) => new THREE.MeshStandardMaterial({ map, roughness: 0.4, transparent: true, depthWrite: false });
function glass(g: THREE.Object3D, geo: THREE.BufferGeometry, z: number) {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.04, metalness: 0, clearcoat: 1,
    transparent: true, opacity: 0.09, depthWrite: false });
  m.userData.base = 0.09; add(g, geo, m, 0, 0, z);
}
// many equal meshes -> one InstancedMesh per geometry and material (far fewer draw calls)
function instance(root: THREE.Group) {
  root.updateMatrixWorld(true);
  const toRoot = root.matrixWorld.clone().invert(), sets = new Map<string, THREE.Mesh[]>();
  root.traverse(o => {
    if (!(o instanceof THREE.Mesh)) return;
    const key = `${o.geometry.uuid} ${(o.material as THREE.Material).uuid}`;
    sets.set(key, [...(sets.get(key) ?? []), o]);
  });
  root.clear();
  for (const list of sets.values()) {
    const all = new THREE.InstancedMesh(list[0].geometry, list[0].material, list.length);
    list.forEach((m, i) => all.setMatrixAt(i, new THREE.Matrix4().multiplyMatrices(toRoot, m.matrixWorld)));
    root.add(all);
  }
}
// each watch gets a random strap, the two never match
const STRAPS = ['steel', 'gold', 'leather', 'rubber'];
const randomStrap = () => STRAPS.splice(Math.floor(Math.random() * STRAPS.length), 1)[0];
// strap around the wrist + invisible arm that hides the far side
function strap(g: THREE.Object3D, kind: string) {
  const band = new THREE.Group(); band.rotation.z = Math.PI / 2; g.add(band); // joins the case at 12 and 6
  const leather = kind === 'leather' || kind === 'rubber', gold = kind === 'gold', n = leather ? 90 : 44, rx = 1.55, rz = 0.85, cz = -0.75;
  const step = (Math.PI * (rx + rz)) / n;
  const main = kind === 'rubber' ? mat(0x151618, 0, 0.6) : leather ? mat(0x8a4b23, 0, 0.75) : gold ? mat(0xd4a84f, 1, 0.3) : mat(0xb9bec4, 1, 0.3);
  const extra = kind === 'rubber' ? mat(0x2a2c30, 0, 0.5) : leather ? mat(0xe8d3ac, 0, 0.8) : gold ? mat(0xf0cd7a, 1, 0.18) : mat(0xe3e7ea, 1, 0.18);
  main.bumpMap = grain(!leather); main.bumpScale = leather ? 2.5 : 0.6;
  const cache: Record<string, RoundedBoxGeometry> = {};
  const box = (w: number, h: number, d: number) => cache[`${w} ${h} ${d}`] ??= new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * 0.35);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    if (Math.cos(a) < -0.45) continue; // behind the arm, never seen
    const link = new THREE.Group(); band.add(link);
    link.position.set(Math.sin(a) * rx, 0, cz + Math.cos(a) * rz);
    link.rotation.y = Math.atan2(Math.sin(a) / rz, Math.cos(a) / rx);
    if (leather) {
      add(link, box(step * 1.12, 1.1, 0.11), main);
      if (i % 2) for (const y of [-0.46, 0.46]) add(link, new THREE.BoxGeometry(step * 0.9, 0.025, 0.02), extra, 0, y, 0.056);
    } else {
      for (const y of [-0.42, 0.42]) add(link, box(step * 0.9, 0.3, 0.1), main, 0, y, 0);
      add(link, box(step * 0.9, 0.48, 0.13), extra);
    }
  }
  instance(band);
  const arm = add(band, new THREE.CylinderGeometry(1, 1, 2.4, 48, 1, true), new THREE.MeshBasicMaterial({ colorWrite: false }), 0, 0, -0.95);
  arm.scale.set(1.43, 1, 0.73); arm.renderOrder = -1;
}

// every shop variation has its own file: public/faces/<watch>-<id>.png
// until the file exists, the backup picture or the code drawing is shown
function faceMap(name: string, w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const { ctx, map } = texture(w, h, draw);
  const img = new Image();
  img.onload = () => { ctx.clearRect(0, 0, w, h); ctx.drawImage(img, 0, 0, w, h); map.needsUpdate = true; };
  img.src = `${import.meta.env.BASE_URL}faces/${name}.webp`;
  return map;
}
function retroDraw(c: CanvasRenderingContext2D, [base, ink]: [string, string]) {
  c.fillStyle = base; c.beginPath(); c.roundRect(0, 0, 1024, 790, 150); c.fill();
  c.strokeStyle = ink; c.lineWidth = 8; c.strokeRect(78, 168, 868, 476);
  c.fillStyle = ink; c.font = 'bold 60px Georgia'; c.fillText('КОТОРЫЙ ЧАС', 512, 95);
  c.font = '34px Georgia'; c.fillText('• РЕТРО •', 512, 715);
}

export function createRetro() {
  const group = new THREE.Group();
  const silver = mat(0xc9ced4, 1, 0.25), dark = mat(0x17120f, 0.4, 0.4);
  strap(group, randomStrap());
  silver.roughnessMap = grain(true); silver.roughness = 0.5;
  add(group, rounded(2.15, 1.7, 0.42, 0.3), silver, 0, 0, -0.16);
  add(group, rounded(1.86, 1.44, 0.32, 0.05), dark, 0, 0, 0.15);
  for (const y of [-0.32, 0.32]) add(group, disc(0.11, 0.2).rotateY(Math.PI / 2), silver, 1.14, y, 0);
  add(group, new THREE.PlaneGeometry(1.8, 1.39), printed(faceMap('retro', 1024, 790, c => retroDraw(c, ['#101216', '#e3e7ea']))), 0, 0, 0.268);
  const lcd = texture(1024, 540), ctx = lcd.ctx;
  const screen = new THREE.MeshStandardMaterial({ map: lcd.map, emissiveMap: lcd.map, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.3, transparent: true });
  add(group, new THREE.PlaneGeometry(1.46, 0.77), screen, 0, -0.02, 0.274);
  glass(group, new THREE.PlaneGeometry(1.8, 1.38), 0.3);
  let last = '';
  function update(now: Date, light: boolean) {
    const sec = now.getSeconds(), key = `${Math.floor(now.getTime() / 1000)}${light}`;
    if (key === last) return; last = key;
    const on = light ? '#2b1600' : '#221b10', off = light ? '#f2a93c' : '#a8936a';
    ctx.fillStyle = light ? '#ffbe4d' : '#b7a276'; ctx.fillRect(0, 0, 1024, 540);
    [now.getHours(), now.getMinutes()].forEach((v, j) =>
      [Math.floor(v / 10), v % 10].forEach((d, i) => digit(ctx, d, 90 + j * 480 + i * 210, 80, 150, 290, on, off)));
    ctx.fillStyle = on; ctx.fillRect(495, 160, 34, 34); ctx.fillRect(495, 260, 34, 34);
    for (let i = 0; i < 60; i++) { ctx.fillStyle = i <= sec ? on : off; ctx.fillRect(62 + i * 15, 420, 9, 30); }
    ctx.fillStyle = on; ctx.font = 'bold 56px monospace';
    ctx.fillText(now.toLocaleDateString('ru-RU', { weekday: 'short', day: 'numeric', month: 'short' }).toUpperCase(), 512, 500);
    screen.emissiveIntensity = light ? 0.7 : 0; lcd.map.needsUpdate = true;
  }
  return { group, update };
}

export function createDiver() {
  const group = new THREE.Group();
  const titan = mat(0x8d949b, 1, 0.35), steel = mat(0xe0e4e8, 1, 0.18), teal = mat(0x08236b, 0.6, 0.22), orange = mat(0xf06a1d, 0.2, 0.4);
  strap(group, randomStrap());
  titan.roughnessMap = grain(true); titan.roughness = 0.65;
  add(group, disc(1.14, 0.32), titan);
  const teeth = new THREE.Group(), tooth = new THREE.BoxGeometry(0.07, 0.1, 0.12); group.add(teeth);
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    add(teeth, tooth, steel, Math.sin(a) * 1.12, Math.cos(a) * 1.12, 0.14).rotation.z = -a;
  }
  instance(teeth);
  add(group, new THREE.TorusGeometry(0.97, 0.13, 20, 96), teal, 0, 0, 0.17).scale.z = 0.5;
  add(group, disc(0.13, 0.24).rotateX(Math.PI / 2), steel, 1.04, -0.6, 0).rotation.z = -Math.PI / 6;
  add(group, new THREE.CircleGeometry(0.85, 96), printed(faceMap('diver', 1024, 1024, () => {})), 0, 0, 0.19);
  const ticks = new THREE.Group(); group.add(ticks);
  const small = new THREE.BoxGeometry(0.014, 0.04, 0.02), big = new THREE.BoxGeometry(0.014, 0.11, 0.02);
  const at = (r: number, i: number, n: number, geo: THREE.BufferGeometry, m: THREE.Material, z: number) => {
    const a = (i / n) * Math.PI * 2;
    add(ticks, geo, m, Math.sin(a) * r, Math.cos(a) * r, z).rotation.z = -a;
  };
  for (let i = 0; i < 60; i++) at(0.97, i, 60, i % 5 ? small : big, steel, 0.245);
  instance(ticks);
  const hand = (w: number, len: number, z: number, m: THREE.Material) => {
    const pivot = new THREE.Group(); group.add(pivot);
    const p = new THREE.Shape();
    p.moveTo(-w / 3, -0.14); p.lineTo(w / 3, -0.14); p.lineTo(w / 3, len * 0.68); p.lineTo(w, len * 0.68);
    p.lineTo(0, len); p.lineTo(-w, len * 0.68); p.lineTo(-w / 3, len * 0.68);
    add(pivot, new THREE.ExtrudeGeometry(p, { depth: 0.02, bevelSize: 0.008, bevelThickness: 0.008 }), m, 0, 0, z); return pivot;
  };
  const h = hand(0.11, 0.52, 0.24, steel), m = hand(0.09, 0.79, 0.28, orange), s = hand(0.035, 0.82, 0.32, steel);
  add(group, disc(0.07, 0.08), steel, 0, 0, 0.33);
  const R = 2.6, cap = Math.asin(0.86 / R);
  glass(group, new THREE.SphereGeometry(R, 96, 24, 0, Math.PI * 2, 0, cap).rotateX(Math.PI / 2), 0.47 - R);
  add(group, new THREE.TorusGeometry(1.11, 0.035, 16, 128), steel, 0, 0, 0.17);
  add(group, new THREE.TorusGeometry(0.85, 0.025, 12, 128), steel, 0, 0, 0.235);
  function update(now: Date) {
    const sec = now.getSeconds() + now.getMilliseconds() / 1000, min = now.getMinutes() + sec / 60, turn = -Math.PI * 2;
    s.rotation.z = turn * sec / 60; m.rotation.z = turn * min / 60; h.rotation.z = turn * ((now.getHours() % 12) + min / 60) / 12;
  }
  return { group, update };
}
export function setOpacity(o: THREE.Object3D, v: number) {
  o.traverse(c => {
    if (c instanceof THREE.Mesh) { const m = c.material as THREE.Material; m.opacity = v * (m.userData.base ?? 1); }
  });
}
