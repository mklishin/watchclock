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

  ui.start.onclick = async () => {
    ui.start.disabled = true; ui.error.textContent = ''; ui.intro.hidden = true; ui.loading.hidden = false;
    try {
      if (!document.createElement('canvas').getContext('webgl2')) throw new Error('WebGL не поддерживается');
      await startCamera(ui.video);
      const [{ createHand }, { createScene, handPose }, { createRetro, createDiver, setOpacity }] =
        await Promise.all([import('./hand'), import('./scene'), import('./clock')]);
      const tracker = await createHand(), view = createScene();
      root.append(view.renderer.domElement);
      root.querySelectorAll('.bar').forEach(b => root.append(b));
      const retro = createRetro(), diver = createDiver();
      const holder = view.scene.add(retro.group, diver.group) && [retro.group, diver.group];
      let target: ReturnType<typeof handPose> | undefined;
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
        const lost = t - seen > 500;
        const every = t - seen > 3000 ? 300 : 0;
        if (!dark && ui.video.currentTime !== videoTime && t - detected >= every) {
          videoTime = ui.video.currentTime; detected = t;
          const r = tracker.detectForVideo(ui.video, t);
          if (r.landmarks[0] && r.worldLandmarks[0] && r.handedness[0]?.[0]) {
            const pose = handPose(r.landmarks[0], r.worldLandmarks[0], r.handedness[0][0], ui.video);
            if (pose) {
              target = pose;
              seen = t;
            }
          }
        }
        ui.status.hidden = dark;
        ui.status.textContent = t - seen > 500 ? 'Покажи руку' : 'Рука найдена';
        const active = type === 'retro' ? retro : diver;
        const lit = glow && active === retro;
        // dark: only backlit Casio stays, frozen at its last place
        const visible = dark ? lit && !!target : !lost;
        shown = Math.max(0, Math.min(1, shown + (visible ? dt : -dt) / 0.35));
        holder.forEach(g => g.visible = g === active.group && shown > 0);
        const g = active.group;
        if (target) {
          if (shown <= dt / 0.35) { g.position.copy(target.position); g.quaternion.copy(target.quaternion); size = target.scale; }
          // adaptive smoothing: calm when still, quick when moving; same on any frame rate
          const speed = g.position.distanceTo(target.position) / size + g.quaternion.angleTo(target.quaternion);
          const a = 1 - Math.exp(-dt * (6 + 30 * Math.min(speed, 1)));
          g.position.lerp(target.position, a); g.quaternion.slerp(target.quaternion, a);
          size += (target.scale - size) * (1 - Math.exp(-dt * 6));
          // keep hidden model in place for instant switching
          holder.forEach(o => { if (o !== g) { o.position.copy(g.position); o.quaternion.copy(g.quaternion); } });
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
        hush(); tracker.close(); stopCamera(ui.video); ui.live(false); session = undefined;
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
  ui.glow.onclick = () => { glow = !glow; save('glow', glow ? '1' : '0'); };
}
isMobile() ? app() : desktop();
