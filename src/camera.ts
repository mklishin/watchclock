export async function startCamera(video: HTMLVideoElement) {
  video.srcObject = await navigator.mediaDevices.getUserMedia({ audio: false,
    video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } } });
  video.muted = true; video.playsInline = true; video.controls = false;
  await video.play();
}
export function stopCamera(video: HTMLVideoElement) {
  (video.srcObject as MediaStream | null)?.getTracks().forEach(t => t.stop());
  video.srcObject = null;
}

// torch support depends on phone and browser
const track = (v: HTMLVideoElement) => (v.srcObject as MediaStream | null)?.getVideoTracks()[0];
export const hasTorch = (v: HTMLVideoElement) => !!(track(v)?.getCapabilities?.() as { torch?: boolean } | undefined)?.torch;
export async function setTorch(v: HTMLVideoElement, on: boolean) {
  try { await track(v)!.applyConstraints({ advanced: [{ torch: on } as MediaTrackConstraintSet] }); return true; }
  catch { return false; }
}
