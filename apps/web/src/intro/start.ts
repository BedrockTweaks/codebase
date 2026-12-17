// This function runs inline before hydration. Keep it independent of module scope.
function showIntro(): void {
  const dialog = document.querySelector<HTMLDialogElement>('#bt-intro');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  if (!dialog?.showModal || reducedMotion.matches) {
    return;
  }

  const navigation = performance.getEntriesByType('navigation')[0];
  const replay = navigation instanceof PerformanceNavigationTiming && navigation.type === 'reload'
    && navigation.serverTiming?.some(entry => entry.name === 'bt-cache-bypass');

  try {
    if (!replay && localStorage.getItem('bt-intro-seen')) {
      return;
    }

    localStorage.setItem('bt-intro-seen', '1');
  } catch {
    // With no persistent storage, only play on an explicit refresh.
    if (!replay) {
      return;
    }
  }

  const controller = new AbortController();
  const { signal } = controller;
  const close = (): void => dialog.close();
  const timeout = setTimeout(() => {
    if (!dialog.querySelector('canvas[data-ready]')) {
      close();
    }
  }, 1500);

  dialog.addEventListener('close', () => {
    clearTimeout(timeout);
    controller.abort();
  }, { once: true });
  dialog.addEventListener('click', close, { signal });
  reducedMotion.addEventListener('change', close, { signal });
  window.addEventListener('pagehide', close, { signal });
  dialog.showModal();
}

export const introScript = `(${showIntro.toString()})();`;

export function startPlayer(): void {
  const dialog = document.querySelector<HTMLDialogElement>('#bt-intro[open]');
  const canvas = dialog?.querySelector('canvas');

  if (!dialog || !canvas) {
    return;
  }

  const controller = new AbortController();
  const { signal } = controller;
  const close = (): void => dialog.close();
  const timeout = setTimeout(close, 4000);

  dialog.addEventListener('close', () => {
    clearTimeout(timeout);
    controller.abort();
  }, { once: true });
  canvas.addEventListener('webglcontextlost', close, { signal });

  import('./player').then(async ({ play }) => {
    if (!dialog.open) {
      return;
    }

    await play(canvas, signal, (opacity) => {
      dialog.style.opacity = String(opacity);
    });
  }).finally(close).catch(() => {
    // Loading the site must also work without WebGL or the animation assets.
  });
}
