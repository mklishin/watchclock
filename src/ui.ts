export function createUI(root: HTMLElement) {
  root.innerHTML = `<video playsinline muted></video>
  <div class="bar top" hidden><span class="chip" id="status" role="status"></span><span class="chip" id="light"></span></div>
  <div class="center" id="intro"><h1>Который час</h1><p>Выбери часы</p>
    <div class="row"><button data-type="retro">Ретро, сталь</button><button data-type="diver">Глубина, сталь</button></div>
    <button id="start">Включить камеру</button>
    <ul><li>Покажи запястье камере</li><li>«Который час?» — время словами</li><li>Подсветка — для ретро в темноте</li></ul>
    <nav class="links"><a href="https://mklishin.github.io/" target="_blank" rel="noopener">резюме</a><a href="https://www.linkedin.com/in/mklishin/" target="_blank" rel="noopener">LinkedIn</a></nav><p id="error" role="alert"></p></div>
  <div class="center" id="loading" hidden><h2>Загружаю часы…</h2><div class="spin"></div>
    <ul><li>Покажи руку камере</li><li>Ретро / Глубина: выбор часов</li><li>Подсветка: ретро в темноте</li><li>Который час? — время словами</li></ul></div>
  <div class="say" id="say" role="status" hidden></div>
  <div class="bar bottom" hidden><button id="retro" data-type="retro">Ретро</button><button id="diver" data-type="diver">Глубина</button><button id="torch" hidden>Фонарик</button><button id="ask">Который час?</button><button id="glow">Подсветка</button><button id="off">Меню</button></div>`;
  const $ = <T extends HTMLElement = HTMLElement>(s: string) => root.querySelector<T>(s)!;
  return { video: $<HTMLVideoElement>('video'), start: $<HTMLButtonElement>('#start'), off: $('#off'), intro: $('#intro'),
    error: $('#error'), status: $('#status'), light: $('#light'), retro: $('#retro'), diver: $('#diver'), glow: $('#glow'), torch: $('#torch'), ask: $<HTMLButtonElement>('#ask'), say: $('#say'), loading: $('#loading'),
    live: (on: boolean) => { root.querySelectorAll<HTMLElement>('.bar').forEach(b => b.hidden = !on); $('#intro').hidden = on; } };
}
