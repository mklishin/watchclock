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
  const sun = new THREE.DirectionalLight(0xffffff, 1.2);
  sun.position.set(1, 2, 3);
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

type P = { x: number; y: number; z: number };

// Reject single-frame handedness glitches instead of flipping the watch face.
let stableSide = 0;
let candidateSide = 0;
let candidateFrames = 0;

function resolveHandSide(categoryName: string, score: number) {
  if (score < 0.65 || (categoryName !== 'Left' && categoryName !== 'Right')) {
    return stableSide;
  }

  // Rear camera is not mirrored: MediaPipe's handedness label is reversed.
  const next = categoryName === 'Left' ? -1 : 1;
  if (next !== candidateSide) {
    candidateSide = next;
    candidateFrames = 1;
  } else {
    candidateFrames++;
  }

  if (!stableSide && candidateFrames >= 3) stableSide = next;
  else if (stableSide !== next && candidateFrames >= 8) stableSide = next;
  return stableSide;
}

export function handPose(
  lm: NormalizedLandmark[],
  world: P[],
  hand: { categoryName: string; score: number },
  video: HTMLVideoElement
) {
  if (!lm?.length || !world?.length || video.videoWidth === 0 || video.videoHeight === 0) {
    return undefined;
  }

  const vw = video.videoWidth, vh = video.videoHeight;
  // Match object-fit: cover, including the centered crop on the shorter axis.
  const k = Math.max(innerWidth / vw, innerHeight / vh);
  const s = (i: number) => new THREE.Vector2(
    (lm[i].x - 0.5) * vw * k,
    (0.5 - lm[i].y) * vh * k
  );
  // MediaPipe world coordinates converted to Three.js (Y up, camera-facing Z positive).
  const w = (i: number) => new THREE.Vector3(world[i].x, -world[i].y, -world[i].z);

  // Use 3D bone lengths; 2D lengths produce scale errors when the hand tilts.
  let pixelLength = 0, worldLength = 0;
  for (const [a, b] of [[0, 5], [0, 9], [0, 17], [5, 17]]) {
    pixelLength += s(a).distanceTo(s(b));
    worldLength += w(a).distanceTo(w(b));
  }
  if (worldLength < 1e-4) return undefined;

  const ppm = pixelLength / worldLength;
  const wrist = w(0);
  const indexBase = w(5).sub(wrist);
  const pinkyBase = w(17).sub(wrist);
  const middleBase = w(9).sub(wrist);
  const palmNormal = indexBase.clone().cross(pinkyBase);
  if (palmNormal.lengthSq() < 1e-8 || middleBase.lengthSq() < 1e-8) return undefined;

  const side = resolveHandSide(hand.categoryName, hand.score);
  if (!side) return undefined;

  const y = middleBase.normalize(); // 12 o'clock points toward the fingers
  const z = palmNormal.normalize().multiplyScalar(side);
  z.addScaledVector(y, -z.dot(y));
  if (z.lengthSq() < 1e-6) return undefined;
  z.normalize();
  const x = y.clone().cross(z).normalize();

  const width = w(5).distanceTo(w(17)) * ppm;
  if (!Number.isFinite(width) || width < 8 || width > Math.max(innerWidth, innerHeight) * 0.8) {
    return undefined;
  }

  const scale = width * 0.42;
  const position = new THREE.Vector3(s(0).x, s(0).y, 0)
    .addScaledVector(y, -width * 0.35)
    .addScaledVector(z, scale * 0.65);

  const quaternion = new THREE.Quaternion()
    .setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z))
    .normalize();

  return { position, quaternion, scale };
}
