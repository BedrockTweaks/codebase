// Vite bundles the player and its scene as one standalone script. It runs on
// the main thread via import(), independently of the React entry point.
import playerUrl from './playIntro.ts?worker&url';

// This function runs inline before hydration. Keep it independent of module scope.
export async function showIntro(loadPlayer: () => Promise<unknown>): Promise<void> {
  const dialog = document.querySelector<HTMLDialogElement>('#bt-intro');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  if (!dialog?.showModal || reducedMotion.matches || !dialog.querySelector('canvas')) {
    return;
  }

  const navigation = performance.getEntriesByType('navigation')[0];
  const replay = navigation instanceof PerformanceNavigationTiming && navigation.type === 'reload'
    && navigation.serverTiming?.some(entry => entry.name === 'bt-cache-bypass');

  try {
    if (!replay && localStorage.getItem('bt-intro-seen')) {
      return;
    }
  } catch {
    // With no persistent storage, only play on an explicit refresh.
    if (!replay) {
      return;
    }
  }

  const controller = new AbortController();
  const { signal } = controller;
  const close = (): void => dialog.close();
  const skip = (): void => dialog.close('skipped');
  const timeout = setTimeout(close, 4000);

  dialog.addEventListener('close', () => {
    clearTimeout(timeout);
    controller.abort();

    if (dialog.returnValue === 'played' || dialog.returnValue === 'skipped') {
      try {
        localStorage.setItem('bt-intro-seen', '1');
      } catch {
        // Storage may be disabled even when the initial read succeeded.
      }
    }
  }, { once: true });
  dialog.addEventListener('click', skip, { signal });
  dialog.addEventListener('cancel', skip, { signal });
  reducedMotion.addEventListener('change', close, { signal });
  window.addEventListener('pagehide', close, { signal });
  dialog.showModal();

  try {
    await loadPlayer();
  } catch {
    close();
  } finally {
    // Once loaded, the player handles its own playback timeout.
    clearTimeout(timeout);
  }
}

export const introScript = `(${showIntro.toString()})(() => import(${JSON.stringify(playerUrl)}));`;
