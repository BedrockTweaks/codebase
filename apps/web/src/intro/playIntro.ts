import { play } from './player';

const dialog = document.querySelector<HTMLDialogElement>('#bt-intro[open]');
const canvas = dialog?.querySelector('canvas');

// The user may already have skipped while the bundle was in flight.
if (dialog && canvas) {
  const controller = new AbortController();
  const { signal } = controller;
  const close = (): void => dialog.close();
  const timeout = setTimeout(close, 4000);

  dialog.addEventListener('close', () => {
    clearTimeout(timeout);
    controller.abort();
  }, { once: true });
  canvas.addEventListener('webglcontextlost', close, { signal });

  play(canvas, signal, (opacity) => {
    dialog.style.opacity = String(opacity);
  }).then(() => dialog.close('played'), close);
}
