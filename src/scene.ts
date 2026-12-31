import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { NormalizedLandmark } from '@mediapipe/tasks-vision';
export function createScene() {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  renderer.domElement.className = 'gl';
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.7;
  renderer.toneMapping = THREE.NeutralToneMapping;
  pmrem.dispose();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 5000);
  camera.position.z = 2000;
  const sun = new THREE.DirectionalLight(0xffffff, 1.2); sun.position.set(1, 2, 3);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x445566, 0.6), sun);
  const resize = (low = false) => {
    const w = innerWidth, h = innerHeight;
    renderer.setPixelRatio(low ? 1 : Math.min(devicePixelRatio, 2));
    renderer.setSize(w, h);
    Object.assign(camera, { left: -w / 2, right: w / 2, top: h / 2, bottom: -h / 2 });
    camera.updateProjectionMatrix();
  };
  resize();
  return { renderer, scene, camera, resize };
}
let side = 0; // smoothed handedness vote
type P = { x: number; y: number; z: number };
export function handPose(lm: NormalizedLandmark[], world: P[], hand: { categoryName: string; score: number }, video: HTMLVideoElement) {
  const vw = video.videoWidth, vh = video.videoHeight, k = Math.max(innerWidth / vw, innerHeight / vh);
  const s = (i: number) => new THREE.Vector2((lm[i].x - 0.5) * vw * k, (0.5 - lm[i].y) * vh * k);
  const w = (i: number) => new THREE.Vector3(world[i].x, -world[i].y, -world[i].z); // metres, y up
  // pixels per metre from several bones: stable when the hand is tilted
  let px = 0, m = 0;
  for (const [a, b] of [[0, 5], [0, 9], [0, 17], [5, 17]]) {
    px += s(a).distanceTo(s(b)); m += Math.hypot(world[a].x - world[b].x, world[a].y - world[b].y);
  }
  const ppm = px / Math.max(m, 1e-4), width = w(5).distanceTo(w(17)) * ppm;
  // rear camera is not mirrored, so label "Left" means a right hand
  side = side * 0.8 + (hand.categoryName === 'Left' ? -0.2 : 0.2) * hand.score;
  const wrist = w(0), y = w(9).sub(wrist).normalize();
  const z = w(5).sub(wrist).cross(w(17).sub(wrist)).normalize().multiplyScalar(side < 0 ? -1 : 1); // back of hand
  z.addScaledVector(y, -z.dot(y)).normalize();
  const x = y.clone().cross(z);
  const scale = width * 0.42;
  const position = new THREE.Vector3(s(0).x, s(0).y, 0)
    .addScaledVector(y, -width * 0.35) // onto forearm
    .addScaledVector(z, scale * 0.65); // strap centre = arm centre
  return { position, quaternion: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)), scale };
}
