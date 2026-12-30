export async function startCamera(video: HTMLVideoElement) {
  video.srcObject = await navigator.mediaDevices.getUserMedia({ audio: false,
    video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } } });
  await video.play();
}
export function stopCamera(video: HTMLVideoElement) {
  (video.srcObject as MediaStream | null)?.getTracks().forEach(t => t.stop());
  video.srcObject = null;
}
