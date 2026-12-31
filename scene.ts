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
let upright = 1; // keeps 12 o'clock from pointing down, with hysteresis
export function handPose(lm: NormalizedLandmark[], video: HTMLVideoElement) {
  const vw = video.videoWidth, vh = video.videoHeight, k = Math.max(innerWidth / vw, innerHeight / vh);
  const p = (i: number) => new THREE.Vector3((lm[i].x - 0.5) * vw * k, (0.5 - lm[i].y) * vh * k, -lm[i].z * vw * k);
  const wrist = p(0), y = p(9).sub(wrist);
  // two measures of hand size: the larger one survives a tilted hand
  const size = Math.max(p(5).distanceTo(p(17)), y.length() * 0.62);
  y.normalize();
  const z = p(5).sub(wrist).cross(p(17).sub(wrist)).normalize();
  if (z.z < 0) z.negate(); // dial always faces the viewer
  z.lerp(new THREE.Vector3(0, 0, 1), 0.35); // less wobble, dial stays readable
  z.addScaledVector(y, -z.dot(y)).normalize();
  const position = wrist.addScaledVector(y, -size * 0.25).addScaledVector(z, size * 0.2);
  if (y.y * upright < -0.35) upright = -upright;
  const top = y.clone().multiplyScalar(upright), x = top.clone().cross(z);
  return { position, quaternion: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, top, z)), scale: size * 0.42 };
}
