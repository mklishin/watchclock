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
  let type = load('type') === 'breitling' ? 'breitling' : 'casio';
  let glow = load('glow') === '1';
  let session: (() => void) | undefined;

  ui.start.onclick = async () => {
    ui.start.disabled = true; ui.error.textContent = 'Загрузка…';
    try {
      if (!document.createElement('canvas').getContext('webgl2')) throw new Error('WebGL не поддерживается');
      await startCamera(ui.video);
      const [{ createHand }, { createScene, handPose }, { createCasio, createBreitling, setOpacity }] =
        await Promise.all([import('./hand'), import('./scene'), import('./clock')]);
      const tracker = await createHand(), view = createScene();
      root.append(view.renderer.domElement);
      root.querySelectorAll('.bar').forEach(b => root.append(b));
      const casio = createCasio(), breitling = createBreitling();
      const holder = view.scene.add(casio.group, breitling.group) && [casio.group, breitling.group];
      let target: ReturnType<typeof handPose> | undefined;
      let seen = -1e9, detected = 0, measured = 0, videoTime = -1, shown = 0, size = 1, prev = 0, dark = false;
      const onResize = () => view.resize(dark);
      addEventListener('resize', onResize);
      ui.live(true); ui.error.textContent = '';

      view.renderer.setAnimationLoop(t => {
        const dt = Math.min((t - prev) / 1000, 0.1); prev = t;
        if (ui.video.readyState < 2) return;
        if (t - measured > 400) {
          measured = t;
          const b = getBrightness(ui.video), was = dark;
          dark = b < 30;
          ui.light.textContent = dark ? 'Слишком темно — добавьте света' : b <= 55 ? 'Слабый свет' : 'Свет: хорошо';
          if (was !== dark) view.resize(dark);
        }
        const lost = t - seen > 500;
        const every = dark ? 200 : t - seen > 3000 ? 300 : 0;
        if (ui.video.currentTime !== videoTime && t - detected >= every) {
          videoTime = ui.video.currentTime; detected = t;
          const lm = tracker.detectForVideo(ui.video, t).landmarks[0];
          if (lm) {
            target = handPose(lm, ui.video); seen = t;
          }
        }
        ui.status.textContent = t - seen > 500 ? 'Покажи руку' : 'Рука найдена';
        shown = Math.max(0, Math.min(1, shown + (lost ? -dt : dt) / 0.35));
        const active = dark || type === 'casio' ? casio : breitling;
        holder.forEach(g => g.visible = g === active.group && shown > 0);
        const g = active.group;
        if (target) {
          if (shown <= dt / 0.35) { g.position.copy(target.position); g.quaternion.copy(target.quaternion); size = target.scale; }
          g.position.lerp(target.position, 0.4); g.quaternion.slerp(target.quaternion, 0.4);
          size += (target.scale - size) * 0.4;
          // keep hidden model in place for instant switching
          holder.forEach(o => { if (o !== g) { o.position.copy(g.position); o.quaternion.copy(g.quaternion); } });
        }
        g.scale.setScalar(size * (0.6 + 0.4 * shown)); setOpacity(g, shown);
        active.update(new Date(), glow && !dark);
        ui.casio.setAttribute('aria-pressed', String(active === casio));
        ui.breitling.setAttribute('aria-pressed', String(active === breitling));
        ui.glow.setAttribute('aria-pressed', String(glow && !dark));
        ui.glow.hidden = active !== casio || dark;
        view.renderer.render(view.scene, view.camera);
      });

      session = () => {
        view.renderer.setAnimationLoop(null); view.renderer.dispose(); view.renderer.forceContextLoss();
        view.renderer.domElement.remove(); removeEventListener('resize', onResize);
        tracker.close(); stopCamera(ui.video); ui.live(false); session = undefined;
      };
    } catch (e) {
      stopCamera(ui.video);
      ui.error.textContent = `Не удалось запустить: ${(e as Error).message}. Разрешите камеру и повторите.`;
    }
    ui.start.disabled = false;
  };
  ui.off.onclick = () => session?.();
  ui.casio.onclick = () => save('type', type = 'casio');
  ui.breitling.onclick = () => save('type', type = 'breitling');
  ui.glow.onclick = () => { glow = !glow; save('glow', glow ? '1' : '0'); };
}
isMobile() ? app() : desktop();
