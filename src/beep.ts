let audio: AudioContext | undefined;
// one quiet short beep; call from a tap, iOS requires that
export function beep() {
  try {
    audio ??= new AudioContext(); void audio.resume();
    const osc = audio.createOscillator(), gain = audio.createGain(), t = audio.currentTime;
    osc.frequency.value = 2000;
    gain.gain.setValueAtTime(0.04, t); gain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
    osc.connect(gain).connect(audio.destination); osc.start(t); osc.stop(t + 0.12);
  } catch { /* no audio */ }
}
