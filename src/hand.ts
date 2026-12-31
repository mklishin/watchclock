import { FilesetResolver, HandLandmarker } from '@mediapipe/tasks-vision';
declare const __MP__: string;
export const MODEL = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
export async function createHand(): Promise<HandLandmarker> {
  const vision = await FilesetResolver.forVisionTasks(`https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${__MP__}/wasm`);
  const make = (delegate: 'GPU' | 'CPU') => HandLandmarker.createFromOptions(vision, {
    baseOptions: { delegate, modelAssetPath: MODEL },
    runningMode: 'VIDEO', numHands: 1, minHandDetectionConfidence: 0.4, minHandPresenceConfidence: 0.5, minTrackingConfidence: 0.5 });
  return make('GPU').catch(() => make('CPU'));
}
