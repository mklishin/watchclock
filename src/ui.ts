export function createUI(root: HTMLElement) {
  root.innerHTML = `<video playsinline muted></video>
  <div class="bar top" hidden><span class="chip" id="status" role="status"></span><span class="chip" id="light"></span></div>
  <div class="center" id="intro"><h1>HandClock AR</h1><button id="start">Включить камеру</button><p id="error" role="alert"></p></div>
  <div class="bar bottom" hidden><button id="casio">Casio</button><button id="breitling">Breitling</button><button id="glow">Подсветка</button><button id="off">Выключить камеру</button></div>`;
  const $ = <T extends HTMLElement = HTMLElement>(s: string) => root.querySelector<T>(s)!;
  return { video: $<HTMLVideoElement>('video'), start: $<HTMLButtonElement>('#start'), off: $('#off'), intro: $('#intro'),
    error: $('#error'), status: $('#status'), light: $('#light'), casio: $('#casio'), breitling: $('#breitling'), glow: $('#glow'),
    live: (on: boolean) => { root.querySelectorAll<HTMLElement>('.bar').forEach(b => b.hidden = !on); $('#intro').hidden = on; } };
}
