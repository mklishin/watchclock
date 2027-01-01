import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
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
    renderer.setPixelRatio(low ? 1 : Math.min(devicePixelRatio, 1.5));
    renderer.setSize(w, h);
    Object.assign(camera, { left: -w / 2, right: w / 2, top: h / 2, bottom: -h / 2 });
    camera.updateProjectionMatrix();
  };
  resize();
  return { renderer, scene, camera, resize };
}
