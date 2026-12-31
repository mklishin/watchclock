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
let upright = 1; // which way 12 o'clock looks, with hysteresis
// screen-plane pose only: MediaPipe depth is too noisy and tipped the watch into the arm
export function handPose(lm: NormalizedLandmark[], video: HTMLVideoElement) {
  const vw = video.videoWidth, vh = video.videoHeight, k = Math.max(innerWidth / vw, innerHeight / vh);
  const p = (i: number) => new THREE.Vector3((lm[i].x - 0.5) * vw * k, (0.5 - lm[i].y) * vh * k, 0);
  const wrist = p(0), arm = p(9).sub(wrist);
  const size = Math.max(p(5).distanceTo(p(17)), arm.length() * 0.62);
  arm.normalize();
  // the strap goes around the arm, so 12-6 lies across it
  const top = new THREE.Vector3(-arm.y, arm.x, 0);
  if (top.y * upright < -0.35) upright = -upright;
  top.multiplyScalar(upright);
  const z = new THREE.Vector3(0, 0, 1), x = top.clone().cross(z);
  return { position: wrist.addScaledVector(arm, -size * 0.3),
    quaternion: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, top, z)), scale: size * 0.38 };
}
