import { isMobile, load, save } from './utils';
const root = document.querySelector<HTMLElement>('#app')!;

async function desktop() {
  root.innerHTML = '<div class="center"><p>Это приложение работает только на смартфоне.<br>Откройте ссылку на телефоне.</p><canvas></canvas></div>';
  const QR = await import('qrcode');
  await QR.toCanvas(root.querySelector('canvas')!, location.href, { width: 220 });
}

async function app() {
  const [{ createUI }, { startCamera, stopCamera }, { getBrightness }] =
    await Promise.all([import('./ui'), import('./camera'), import('./brightness')]);
  const ui = createUI(root);
  const { hasTorch, setTorch } = await import('./camera');
  const { beep } = await import('./beep');
  let torch = false;
  ui.torch.onclick = async () => { if (await setTorch(ui.video, !torch)) torch = !torch; };
  const { timeInWords } = await import('./words');
  let timer = 0;
  const hush = () => { clearTimeout(timer); ui.say.hidden = true; ui.ask.disabled = false; };
  ui.ask.onclick = () => {
    ui.say.textContent = timeInWords(new Date());
    ui.say.hidden = false; ui.ask.disabled = true;
    timer = window.setTimeout(hush, 5000);
  };
  let type = load('type') === 'diver' ? 'diver' : 'retro';
  let glow = load('glow') === '1';
  let session: (() => void) | undefined;
  // build the hand tracker once, while the person is still reading the menu
  let tracking: Promise<import('@mediapipe/tasks-vision').HandLandmarker> | undefined;
  const warm = () => tracking ??= import('./hand').then(h => h.createHand()).catch(e => { tracking = undefined; throw e; });
  setTimeout(() => {
    void import('./scene'); void import('./clock'); warm().catch(() => {});
    for (const n of ['face-retro.png', 'dial-diver.jpg']) new Image().src = import.meta.env.BASE_URL + n;
  }, 100);

  ui.start.onclick = async () => {
    ui.start.disabled = true; ui.error.textContent = ''; ui.intro.hidden = true; ui.loading.hidden = false;
    try {
      if (!document.createElement('canvas').getContext('webgl2')) throw new Error('WebGL не поддерживается');
      const camera = startCamera(ui.video);
      const [, { createScene }, { createRetro, createDiver, setOpacity }] =
        await Promise.all([camera, import('./scene'), import('./clock')]);
      const { measure, createFollower } = await import('./follow');
      const follower = createFollower();
      const tracker = await warm(), view = createScene();
      root.append(view.renderer.domElement);
      root.querySelectorAll('.bar').forEach(b => root.append(b));
      const retro = createRetro(), diver = createDiver();
      const holder = view.scene.add(retro.group, diver.group) && [retro.group, diver.group];
      let placed = false;
      let seen = -1e9, detected = 0, measured = 0, videoTime = -1, shown = 0, size = 1, prev = 0, dark = false;
      const onResize = () => view.resize(dark);
      addEventListener('resize', onResize);
      ui.live(true); ui.loading.hidden = true;

      view.renderer.setAnimationLoop(t => {
        const dt = Math.min((t - prev) / 1000, 0.1); prev = t;
        if (ui.video.readyState < 2) return;
        if (t - measured > 400) {
          measured = t;
          const b = getBrightness(ui.video), was = dark;
          dark = b < 30;
          ui.light.textContent = dark ? 'Слишком темно, часы не видно' : b <= 55 ? 'Слабый свет' : 'Свет: хорошо';
          if (was !== dark) view.resize(dark);
        }
        const lost = t - seen > 900;
        const every = t - seen > 3000 ? 300 : 0;
        if (!dark && ui.video.currentTime !== videoTime && t - detected >= every) {
          videoTime = ui.video.currentTime; detected = t;
          const r = tracker.detectForVideo(ui.video, t);
          if (r.landmarks[0]) {
            follower.push(measure(r.landmarks[0], ui.video.videoWidth, ui.video.videoHeight, innerWidth, innerHeight), t); seen = t;
          }
        }
        ui.status.hidden = dark;
        // offered in the dark, and stays while lit so it can be switched off
        ui.torch.hidden = !((dark || torch) && hasTorch(ui.video));
        ui.torch.setAttribute('aria-pressed', String(torch));
        ui.status.textContent = t - seen > 900 ? 'Покажи руку' : 'Рука найдена';
        const active = type === 'retro' ? retro : diver;
        const lit = glow && active === retro;
        // dark: only backlit Casio stays, frozen at its last place
        const pose = dark || lost ? undefined : follower.step(dt);
        if (pose) placed = true; else if (!dark && lost) placed = false;
        const visible = dark ? lit && placed : !lost && placed;
        shown = Math.max(0, Math.min(1, shown + (visible ? dt : -dt) / 0.35));
        holder.forEach(g => g.visible = g === active.group && shown > 0);
        const g = active.group;
        if (pose) {
          holder.forEach(o => { o.position.set(pose.x, pose.y, 0); o.rotation.set(0, 0, pose.top - Math.PI / 2); });
          size = pose.size * 0.38;
        }
        g.scale.setScalar(size * (0.6 + 0.4 * shown)); setOpacity(g, shown);
        active.update(new Date(), lit);
        ui.retro.setAttribute('aria-pressed', String(active === retro));
        ui.diver.setAttribute('aria-pressed', String(active === diver));
        ui.glow.setAttribute('aria-pressed', String(glow));
        ui.glow.hidden = active !== retro;
        view.renderer.render(view.scene, view.camera);
      });

      session = () => {
        view.renderer.setAnimationLoop(null); view.renderer.dispose(); view.renderer.forceContextLoss();
        view.renderer.domElement.remove(); removeEventListener('resize', onResize);
        hush(); torch = false; stopCamera(ui.video); ui.live(false); session = undefined;
      };
    } catch (e) {
      stopCamera(ui.video);
      ui.loading.hidden = true; ui.intro.hidden = false;
      ui.error.textContent = `Не удалось запустить: ${(e as Error).message}. Разрешите камеру и повторите.`;
    }
    ui.start.disabled = false;
  };
  ui.off.onclick = () => session?.();
  const pick = (v: string) => {
    save('type', type = v);
    root.querySelectorAll<HTMLElement>('[data-type]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.type === v)));
  };
  root.querySelectorAll<HTMLElement>('[data-type]').forEach(b => b.onclick = () => pick(b.dataset.type!));
  pick(type);
  ui.glow.onclick = () => { glow = !glow; if (glow) beep(); save('glow', glow ? '1' : '0'); };
}
isMobile() ? app() : desktop();
