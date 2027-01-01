import { isMobile, load, save } from './utils';
const root = document.querySelector<HTMLElement>('#app')!;

async function desktop() {
  root.innerHTML = `<div class="center stub">
    <h1 class="brand">Который час</h1>
    <div class="qr"><p>Это приложение работает только на смартфоне.<br>Откройте ссылку на телефоне.</p><canvas></canvas></div>
    <nav class="links"><a href="https://www.linkedin.com/in/mklishin/" target="_blank" rel="noopener">LinkedIn</a><a href="https://mklishin.github.io/" target="_blank" rel="noopener">Резюме</a></nav>
  </div>`;
  const QR = await import('qrcode');
  await QR.toCanvas(root.querySelector('canvas')!, location.href, { width: 220 });
}

async function app() {
  const [{ createUI }, { startCamera, stopCamera, hasTorch, setTorch }, { getBrightness }, { timeInWords }, { beep }, { initAwards, unlock, sawTime, has, emojiConfetti }] =
    await Promise.all([import('./ui'), import('./camera'), import('./brightness'), import('./words'), import('./beep'), import('./awards')]);
  const ui = createUI(root);
  
  initAwards(root, ui.intro);
  
  root.querySelectorAll<HTMLAnchorElement>('.links a').forEach(a =>
    a.addEventListener('click', () => unlock(a.href.includes('linkedin') ? 'net' : 'hr')));
  let type = load('type') === 'diver' ? 'diver' : 'retro';
  let glow = load('glow') === '1', torch = false;
  const tried = new Set<string>();

  // heavy parts are built once and reused after returning from the menu
  let asked = 0;
  let tracking: Promise<import('@mediapipe/tasks-vision').HandLandmarker> | undefined;
  const warm = () => tracking ??= import('./hand').then(h => h.createHand()).catch(e => { tracking = undefined; throw e; });
  let building: ReturnType<typeof build> | undefined;
  let pause: (() => void) | undefined;

  // a separate two-hand finder: the watch tracker stays fast with one hand
  let probe: import('@mediapipe/tasks-vision').HandLandmarker | undefined, probing = false;
  const countHands = (t: number) => {
    if (probe) {
      try {
        if (probe.detectForVideo(ui.video, t).landmarks.length < 2) return;
        unlock('octopus'); probe.close(); probe = undefined;
      } catch { probe = undefined; } // no award this time, the game goes on
    } else if (!probing) {
      probing = true;
      void import('./hand').then(h => h.createHand(false, 2, 0.3)).then(p => { probe = p; }).catch(() => {});
    }
  };

  async function build() {
    if (!document.createElement('canvas').getContext('webgl2')) throw new Error('WebGL не поддерживается');
    const [{ createScene }, { createRetro, createDiver, setOpacity }, { measure, createFollower, isThumbUp }, first] =
      await Promise.all([import('./scene'), import('./clock'), import('./follow'), warm()]);
    let tracker = first, cpu = false, broken = '';
    const view = createScene(), follower = createFollower();
    root.append(view.renderer.domElement);
    root.querySelectorAll('.bar, .say, .toast').forEach(b => root.append(b));
    const retro = createRetro(), diver = createDiver();
    view.scene.add(retro.group, diver.group);
    const holder = [retro.group, diver.group];

    return function run() {
      let thumbSince = 0, cheered = false, painted = '', faded = '', drawn = true, probed = 0, placed = false, dark = false, found = false, second = 0;
      let seen = -1e9, since = 0, detected = 0, measured = 0, videoTime = -1, shown = 0, size = 1, prev = performance.now();
      follower.reset();
      view.renderer.domElement.hidden = false; view.resize();
      const onResize = () => view.resize(dark);
      addEventListener('resize', onResize);

      view.renderer.setAnimationLoop(t => {
        const dt = Math.max(0, Math.min((t - prev) / 1000, 0.1)); prev = t;
        if (ui.video.readyState < 2) return;
        if (t - measured > 400) {
          measured = t;
          const b = getBrightness(ui.video), was = dark;
          dark = b < 30;
          ui.light.textContent = dark ? 'Слишком темно, часы не видно' : b <= 55 ? 'Слабый свет' : 'Свет: хорошо';
          if (dark) unlock('dark');
          if (was !== dark) view.resize(dark);
        }
        const every = t - seen > 3000 ? 300 : 50; // the follower smooths the gaps
        if (!dark && ui.video.currentTime !== videoTime && t - detected >= every) {
          videoTime = ui.video.currentTime; detected = t;
          try {
            const r = tracker.detectForVideo(ui.video, t);
            // thumb held for 1 s: one salute per gesture
            const up = !!r.landmarks[0] && isThumbUp(r.landmarks[0], ui.video.videoWidth, ui.video.videoHeight);
            if (!up) { thumbSince = 0; cheered = false; }
            else if (!thumbSince) thumbSince = t;
            else if (!cheered && t - thumbSince > 1000) { cheered = true; unlock('thumb'); emojiConfetti(); }
            if (r.landmarks[0]) {
              follower.push(measure(r.landmarks[0], ui.video.videoWidth, ui.video.videoHeight, innerWidth, innerHeight), t); seen = t;
            }
          } catch (e) {
            // some phones fail on GPU only while detecting: rebuild once on CPU
            if (!cpu) {
              cpu = true;
              import('./hand').then(h => h.createHand(true)).then(n => { tracker = n; tracking = Promise.resolve(n); })
                .catch(err => { broken = (err as Error).message; });
            } else broken = (e as Error).message;
          }
        }
        const lost = t - seen > 500;
        if (!dark && !lost && !has('octopus') && t - probed > 2000) { probed = t; countHands(t); }
        if (!lost !== found) { found = !lost; since = t; if (found) unlock('hand'); }
        const msg = broken ? `Ошибка: ${broken}` : found ? 'Рука найдена' : 'Покажи руку';
        const fade = found && t - since > 3000, noTorch = !((dark || torch) && hasTorch(ui.video));
        const state = `${dark}${msg}${fade}${noTorch}${torch}${glow}${type}`;
        if (state !== painted) {
          painted = state;
          ui.status.hidden = dark; ui.status.textContent = msg; ui.status.classList.toggle('fade', fade);
          ui.torch.hidden = noTorch; ui.torch.setAttribute('aria-pressed', String(torch));
          ui.glow.setAttribute('aria-pressed', String(glow)); ui.glow.hidden = type !== 'retro';
        }

        const active = type === 'retro' ? retro : diver;
        const lit = glow && active === retro;
        const pose = dark || lost ? undefined : follower.step(dt);
        if (pose) {
          placed = true; size = pose.size * 0.38;
          holder.forEach(o => { o.position.set(pose.x, pose.y, 0); o.rotation.set(0, 0, pose.top - Math.PI / 2); });
          tried.add(type); if (tried.size === 2) unlock('both');
        } else if (!dark && lost) placed = false;
        // in the dark only the backlit watch stays, frozen at its last place
        const visible = dark ? lit && placed : !lost && placed;
        shown = Math.max(0, Math.min(1, shown + (visible ? dt : -dt) / 0.35));
        holder.forEach(g => g.visible = g === active.group && shown > 0);
        active.group.scale.setScalar(size * (0.6 + 0.4 * shown));
        if (`${type}${shown}` !== faded) { faded = `${type}${shown}`; setOpacity(active.group, shown); }
        const now = new Date();
        active.update(now, lit);
        if (shown === 1 && now.getSeconds() !== second) { second = now.getSeconds(); sawTime(now); }
        // one last frame after hiding, to clear the canvas
        if (shown > 0 || drawn) view.renderer.render(view.scene, view.camera);
        drawn = shown > 0;
      });

      return () => {
        view.renderer.setAnimationLoop(null); view.renderer.domElement.hidden = true;
        removeEventListener('resize', onResize);
      };
    };
  }

  let timer = 0;
  const hush = () => { clearTimeout(timer); ui.say.hidden = true; ui.ask.disabled = false; };
  ui.ask.onclick = () => {
    const now = new Date();
    ui.say.textContent = timeInWords(now);
    ui.say.hidden = false; ui.ask.disabled = true;
    timer = window.setTimeout(hush, 5000);
    unlock('ask'); if (++asked === 5) unlock('chat'); if (now.getHours() < 5) unlock('night');
  };

  let visited = false;
  ui.start.onclick = async () => {
    ui.start.disabled = true; ui.error.textContent = '';
    if (!visited) { ui.intro.hidden = true; ui.loading.hidden = false; }
    try {
      building ??= build();
      const [run] = await Promise.all([building, startCamera(ui.video)]);
      ui.live(true); ui.loading.hidden = true;
      const stop = run();
      unlock(visited ? 'back' : 'start');
      visited = true;
      pause = () => {
        stop(); hush(); torch = false; stopCamera(ui.video); ui.live(false);
        ui.start.textContent = 'Показать время'; pause = undefined;
      };
    } catch (e) {
      building?.catch(() => { building = undefined; });
      stopCamera(ui.video);
      ui.loading.hidden = true; ui.intro.hidden = false;
      ui.error.textContent = `Не удалось запустить: ${(e as Error).message}. Разрешите камеру и повторите.`;
    }
    ui.start.disabled = false;
  };
  ui.off.onclick = () => pause?.();
  ui.torch.onclick = async () => {
    if (await setTorch(ui.video, !torch)) { torch = !torch; if (torch) unlock('torch'); }
  };
  const pick = (v: string) => {
    save('type', type = v);
    root.querySelectorAll<HTMLElement>('[data-type]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.type === v)));
  };
  root.querySelectorAll<HTMLElement>('[data-type]').forEach(b => b.onclick = () => { if (b.dataset.type !== type) unlock('style'); pick(b.dataset.type!); });
  pick(type);
  ui.glow.onclick = () => { glow = !glow; save('glow', glow ? '1' : '0'); if (glow) { beep(); unlock('glow'); } };

  // fetch code, model and dial pictures while the menu is being read
  setTimeout(() => {
    void import('./scene'); void import('./clock'); void import('./follow');
    import('./hand').then(h => {
      h.onProgress(p => { ui.loading.querySelector('h2')!.textContent = `Загружаю часы… ${p}%`; });
      return h.preload();
    }).catch(() => {});
    for (const n of ['faces/retro.webp', 'faces/diver.webp']) {
      const img = new Image(); img.crossOrigin = 'anonymous'; img.src = import.meta.env.BASE_URL + n;
    }
  }, 100);
}
isMobile() ? app() : desktop();
