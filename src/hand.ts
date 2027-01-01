import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';
declare const __MP__: string;
const WASM = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${__MP__}/wasm`;
const MODEL = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

let model: Promise<Uint8Array> | undefined, listener = (_: number) => {};
export const onProgress = (f: (percent: number) => void) => { listener = f; };
// model is stored on the phone, so only the first visit downloads it
async function download() {
  const store = await caches.open('model-v1').catch(() => undefined);
  const hit = await store?.match(MODEL);
  if (hit) return new Uint8Array(await hit.arrayBuffer());
  const res = await fetch(MODEL);
  if (!res.ok || !res.body) throw new Error('модель руки не скачалась');
  const total = Number(res.headers.get('content-length')) || 7819105, reader = res.body.getReader();
  const parts: BlobPart[] = []; let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value); got += value.length; listener(Math.min(99, Math.round(got / total * 100)));
  }
  const blob = new Blob(parts);
  void store?.put(MODEL, new Response(blob)).catch(() => {});
  return new Uint8Array(await blob.arrayBuffer());
}
// start downloading model and engine while the menu is shown
export function preload() {
  model ??= download().catch(e => { model = undefined; throw e; });
  for (const f of ['vision_wasm_internal.js', 'vision_wasm_internal.wasm']) void fetch(`${WASM}/${f}`).catch(() => {});
  return model;
}
const limit = <T>(p: Promise<T>, ms: number) => Promise.race([p, new Promise<T>((_, no) =>
  setTimeout(() => no(new Error('поиск руки не загрузился, проверьте интернет')), ms))]);

export async function createHand(cpu = false, hands = 1, sure = 0.4): Promise<HandLandmarker> {
  const [vision, buffer] = await limit(Promise.all([FilesetResolver.forVisionTasks(WASM), preload()]), 90000);
  const make = (delegate: 'GPU' | 'CPU') => limit(HandLandmarker.createFromOptions(vision, {
    baseOptions: { delegate, modelAssetBuffer: buffer.slice() }, runningMode: 'VIDEO', numHands: hands,
    minHandDetectionConfidence: sure, minHandPresenceConfidence: sure, minTrackingConfidence: 0.5 }), 45000);
  return cpu ? make('CPU') : make('GPU').catch(() => make('CPU'));
}
