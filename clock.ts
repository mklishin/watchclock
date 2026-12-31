import * as THREE from 'three';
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
  return new THREE.ExtrudeGeometry(s, { depth, bevelSize: 0.05, bevelThickness: 0.05 });
}

// wrist strap: links along an ellipse around the arm + invisible arm that hides the far side
function strap(g: THREE.Object3D, m: THREE.Material, width: number, ribs: number) {
  const n = 72, rx = 1.3, rz = 0.75, cz = -0.65;
  const step = (Math.PI * (rx + rz)) / n;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, x = Math.sin(a) * rx, z = cz + Math.cos(a) * rz;
    const thick = ribs && i % ribs === 0 ? 0.07 : 0.11;
    add(g, new THREE.BoxGeometry(step * (ribs ? 1.08 : 0.82), width, thick), m, x, 0, z)
      .rotation.y = Math.atan2(Math.sin(a) / rz, Math.cos(a) / rx);
  }
  const arm = add(g, new THREE.CylinderGeometry(1, 1, 2.4, 48, 1, true),
    new THREE.MeshBasicMaterial({ colorWrite: false }), 0, 0, -0.85);
  arm.scale.set(1.2, 1, 0.63); arm.renderOrder = -1;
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

export function createCasio() {
  const group = new THREE.Group();
  const resin = mat(0x1c1c1c, 0.1, 0.55), chrome = mat(0xc9ced4, 1, 0.22), face = mat(0x0c0d10, 0.4, 0.35);
  for (const y of [-0.98, 0.98]) add(group, rounded(1.3, 0.3, 0.12, 0.18), resin, 0, y, -0.2);
  for (const x of [-0.8, 0.8]) for (const y of [-0.72, 0.72]) add(group, disc(0.055, 0.04), chrome, x, y, 0.235);
  strap(group, mat(0x17181a, 0.05, 0.7), 1.15, 3);
  add(group, rounded(2.05, 1.9, 0.42, 0.28), resin, 0, 0, -0.18);
  add(group, rounded(1.86, 1.66, 0.3, 0.06), chrome, 0, 0, 0.11);
  add(group, rounded(1.74, 1.54, 0.25, 0.05), face, 0, 0, 0.17);
  for (const x of [-1.09, 1.09]) for (const y of [-0.45, 0.45])
    add(group, new THREE.CylinderGeometry(0.09, 0.09, 0.14, 24).rotateZ(Math.PI / 2), chrome, x, y, -0.03);

  const canvas = (w: number, h: number) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    return { c, ctx: c.getContext('2d')!, t };
  };
  // printed face
  const print = canvas(1024, 900), p2 = print.ctx;
  p2.textAlign = 'center'; p2.fillStyle = '#e8eaed';
  p2.font = 'bold 100px Arial'; p2.fillText('CASIO', 512, 130);
  p2.font = '34px Arial';
  p2.fillText('ALARM  CHRONOGRAPH', 512, 190);
  p2.fillStyle = '#5aa2e8'; p2.fillText('◀ LIGHT', 150, 80); p2.fillText('MODE ▶', 880, 840);
  p2.fillStyle = '#d9b44a'; p2.fillText('WATER RESIST', 512, 800);
  p2.strokeStyle = '#3f7fc4'; p2.lineWidth = 8; p2.strokeRect(78, 218, 868, 528);
  add(group, new THREE.PlaneGeometry(1.68, 1.48),
    new THREE.MeshStandardMaterial({ map: print.t, transparent: true, depthWrite: false }), 0, 0, 0.276);

  const lcd = canvas(1024, 610), ctx = lcd.ctx;
  const screen = new THREE.MeshStandardMaterial({ map: lcd.t, emissiveMap: lcd.t, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.25, transparent: true });
  add(group, new THREE.PlaneGeometry(1.38, 0.82), screen, 0, -0.09, 0.28);
  let last = '';
  function update(now: Date, light: boolean) {
    const key = `${Math.floor(now.getTime() / 1000)}${light}`;
    if (key === last) return; last = key;
    const on = light ? '#0b2a14' : '#18201a', off = light ? '#8de89a' : '#939e8b';
    ctx.fillStyle = light ? '#a4ffa4' : '#9ea995'; ctx.fillRect(0, 0, 1024, 610);
    ctx.fillStyle = on; ctx.font = 'bold 72px Arial';
    ctx.textAlign = 'left'; ctx.fillText(['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'][now.getDay()], 60, 110);
    ctx.textAlign = 'right'; ctx.fillText(String(now.getDate()), 960, 110);
    const num = (v: number, x: number, y: number, w: number, h: number, gap: number) =>
      [Math.floor(v / 10), v % 10].forEach((d, i) => digit(ctx, d, x + i * (w + gap), y, w, h, on, off));
    num(now.getHours(), 50, 220, 120, 300, 55);
    num(now.getMinutes(), 440, 220, 120, 300, 55);
    num(now.getSeconds(), 790, 360, 75, 160, 40);
    ctx.fillStyle = on; ctx.fillRect(382, 300, 32, 32); ctx.fillRect(382, 420, 32, 32);
    screen.emissiveIntensity = light ? 0.7 : 0; lcd.t.needsUpdate = true;
  }
  return { group, update };
}

export function createBreitling() {
  const group = new THREE.Group();
  const steel = mat(0xd8dde2, 1, 0.25), white = mat(0xf2f0e6), blue = mat(0x123f8c, 0.5, 0.3);
  add(group, disc(1.12, 0.3), steel);
  add(group, new THREE.TorusGeometry(0.96, 0.14, 16, 64), blue, 0, 0, 0.16).scale.z = 0.5;
  // printed layers: sunburst dial and bezel numbers
  const print = (size: number, draw: (c: CanvasRenderingContext2D) => void) => {
    const c = document.createElement('canvas'); c.width = c.height = size;
    const ctx = c.getContext('2d')!; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; draw(ctx);
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
    return new THREE.MeshStandardMaterial({ map, roughness: 0.35, metalness: 0.2, transparent: true, depthWrite: false });
  };
  add(group, new THREE.CircleGeometry(0.84, 96), print(1024, c => {
    const g = c.createConicGradient(0, 512, 512);
    for (let i = 0; i <= 12; i++) g.addColorStop(i / 12, i % 2 ? '#1a2338' : '#080c14');
    c.fillStyle = g; c.fillRect(0, 0, 1024, 1024);
    c.fillStyle = '#f2f0e6'; c.font = 'bold 66px Georgia'; c.fillText('BREITLING', 512, 320);
    c.font = '34px Georgia'; c.fillText('SUPEROCEAN', 512, 680); c.fillText('HERITAGE', 512, 725);
  }), 0, 0, 0.182);
  for (let i = 10; i <= 50; i += 10) {
    const a = (i / 60) * Math.PI * 2;
    add(group, new THREE.PlaneGeometry(0.17, 0.17), print(128, c => {
      c.fillStyle = '#fff'; c.font = 'bold 84px Arial'; c.fillText(String(i), 64, 68);
    }), Math.sin(a) * 0.96, Math.cos(a) * 0.96, 0.26).rotation.z = -a;
  }
  for (const y of [-1.1, 1.1]) add(group, rounded(1.3, 0.34, 0.14, 0.16), steel, 0, y, -0.22);
  add(group, disc(0.12, 0.25).rotateX(Math.PI / 2), steel, 1.2, 0, 0); // crown
  const tick = (r: number, i: number, n: number, w: number, h: number, z: number) => {
    const a = (i / n) * Math.PI * 2;
    add(group, new THREE.BoxGeometry(w, h, 0.04), white, Math.sin(a) * r, Math.cos(a) * r, z).rotation.z = -a;
  };
  for (let i = 0; i < 60; i++) if (i % 10 || !i) tick(0.97, i, 60, 0.012, i % 5 ? 0.05 : 0.12, 0.23);
  for (let i = 0; i < 12; i++) tick(0.66, i, 12, i % 3 ? 0.08 : 0.13, 0.18, 0.2);
  const hand = (w: number, len: number, z: number, m: THREE.Material) => {
    const pivot = new THREE.Group(); group.add(pivot);
    const p = new THREE.Shape(); // pointed tip
    p.moveTo(-w / 2, -0.12); p.lineTo(w / 2, -0.12); p.lineTo(w / 2, len * 0.8); p.lineTo(0, len - 0.08); p.lineTo(-w / 2, len * 0.8);
    add(pivot, new THREE.ExtrudeGeometry(p, { depth: 0.02, bevelSize: 0.008, bevelThickness: 0.008 }), m, 0, 0, z); return pivot;
  };
  const h = hand(0.12, 0.56, 0.24, white), m = hand(0.09, 0.8, 0.28, white), s = hand(0.025, 0.86, 0.32, mat(0xe0452f));
  add(group, disc(0.07, 0.06), steel, 0, 0, 0.33);
  strap(group, mat(0xc4c9cf, 1, 0.35), 1.15, 0);
  function update(now: Date) {
    const sec = now.getSeconds() + now.getMilliseconds() / 1000, min = now.getMinutes() + sec / 60;
    const turn = -Math.PI * 2;
    s.rotation.z = turn * sec / 60; m.rotation.z = turn * min / 60; h.rotation.z = turn * ((now.getHours() % 12) + min / 60) / 12;
  }
  return { group, update };
}
export function setOpacity(o: THREE.Object3D, v: number) {
  o.traverse(c => { if (c instanceof THREE.Mesh) (c.material as THREE.Material).opacity = v; });
}
