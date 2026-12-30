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

export function createCasio() {
  const group = new THREE.Group();
  add(group, rounded(2, 1.8, 0.3, 0.3), mat(0x1c1c1c, 0.5), 0, 0, -0.15);
  const c = document.createElement('canvas'); c.width = 512; c.height = 360;
  const ctx = c.getContext('2d')!;
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const screen = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0, transparent: true });
  add(group, new THREE.PlaneGeometry(1.64, 1.15), screen, 0, 0, 0.22);
  let last = '';
  function update(now: Date, light: boolean) {
    const key = `${Math.floor(now.getTime() / 1000)}${light}`;
    if (key === last) return; last = key;
    const p = (n: number) => String(n).padStart(2, '0');
    ctx.fillStyle = light ? '#12351c' : '#151a17'; ctx.fillRect(0, 0, 512, 360);
    ctx.fillStyle = light ? '#a4ffa4' : '#b4bfb2'; ctx.textAlign = 'center';
    ctx.font = '36px sans-serif'; ctx.fillText('CASIO', 256, 55);
    ctx.font = 'bold 150px monospace'; ctx.fillText(`${p(now.getHours())}:${p(now.getMinutes())}`, 256, 230);
    ctx.font = 'bold 72px monospace'; ctx.fillText(p(now.getSeconds()), 410, 320);
    screen.emissiveIntensity = light ? 0.8 : 0; tex.needsUpdate = true;
  }
  return { group, update };
}

export function createBreitling() {
  const group = new THREE.Group();
  const steel = mat(0xd8dde2, 1, 0.25), white = mat(0xf2f0e6), blue = mat(0x123f8c, 0.5, 0.3);
  add(group, disc(1.12, 0.3), steel);
  add(group, new THREE.TorusGeometry(0.96, 0.14, 16, 64), blue, 0, 0, 0.16).scale.z = 0.5;
  add(group, disc(0.84, 0.04), mat(0x080c14), 0, 0, 0.16);
  add(group, disc(0.12, 0.25).rotateX(Math.PI / 2), steel, 1.2, 0, 0); // crown
  const tick = (r: number, i: number, n: number, w: number, h: number, z: number) => {
    const a = (i / n) * Math.PI * 2;
    add(group, new THREE.BoxGeometry(w, h, 0.04), white, Math.sin(a) * r, Math.cos(a) * r, z).rotation.z = -a;
  };
  for (let i = 0; i < 60; i++) tick(0.97, i, 60, 0.012, i % 5 ? 0.05 : 0.12, 0.23);
  for (let i = 0; i < 12; i++) tick(0.66, i, 12, i % 3 ? 0.08 : 0.13, 0.18, 0.2);
  const hand = (w: number, len: number, z: number, m: THREE.Material) => {
    const pivot = new THREE.Group(); group.add(pivot);
    add(pivot, new THREE.BoxGeometry(w, len, 0.03), m, 0, len / 2 - 0.1, z); return pivot;
  };
  const h = hand(0.12, 0.56, 0.24, white), m = hand(0.09, 0.8, 0.28, white), s = hand(0.025, 0.86, 0.32, mat(0xe0452f));
  add(group, disc(0.07, 0.06), steel, 0, 0, 0.33);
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
