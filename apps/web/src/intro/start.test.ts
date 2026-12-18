import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { play } from './player';
import { showIntro } from './start';

vi.mock('./player', () => ({ play: vi.fn() }));

let dialog: HTMLDialogElement;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  vi.stubGlobal('performance', { getEntriesByType: () => [], now: performance.now.bind(performance) });
  vi.stubGlobal('PerformanceNavigationTiming', class {});
  vi.stubGlobal('matchMedia', () => new EventTarget());

  dialog = document.createElement('dialog');
  dialog.id = 'bt-intro';
  dialog.append(document.createElement('canvas'));

  // jsdom exposes the open attribute but does not implement modal dialogs.
  dialog.showModal = (): void => {
    dialog.open = true;
  };

  dialog.close = (value = ''): void => {
    if (dialog.open) {
      dialog.open = false;
      dialog.returnValue = value;
      dialog.dispatchEvent(new Event('close'));
    }
  };

  document.body.append(dialog);
});

afterEach(() => {
  dialog.close();
  dialog.remove();
  localStorage.clear();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
  vi.resetModules();
});

it('starts loading immediately and gives a slow download its full playback time', async () => {
  const download = Promise.withResolvers<void>();
  const playback = Promise.withResolvers<void>();

  vi.mocked(play).mockReturnValueOnce(playback.promise);

  const load = vi.fn(() => download.promise.then(() => import('./playIntro')));
  const loading = showIntro(load);

  expect(load).toHaveBeenCalledOnce();
  await vi.advanceTimersByTimeAsync(2500);
  expect(dialog.open).toBe(true);
  expect(localStorage.getItem('bt-intro-seen')).toBeNull();

  download.resolve();
  await loading;
  expect(play).toHaveBeenCalledOnce();
  await vi.advanceTimersByTimeAsync(2400);
  expect(dialog.open).toBe(true);
  playback.resolve();
  await playback.promise;
  expect(dialog.open).toBe(false);
  expect(localStorage.getItem('bt-intro-seen')).toBe('1');
});

it('dismisses a stalled download and ignores a late player without consuming the first visit', async () => {
  const download = Promise.withResolvers<void>();
  const loading = showIntro(() => download.promise.then(() => import('./playIntro')));

  await vi.advanceTimersByTimeAsync(4000);
  expect(dialog.open).toBe(false);
  download.resolve();
  await loading;
  expect(play).not.toHaveBeenCalled();
  expect(localStorage.getItem('bt-intro-seen')).toBeNull();
});

it('allows another visit to retry if WebGL fails', async () => {
  vi.mocked(play).mockRejectedValueOnce(new Error('WebGL unavailable'));
  await showIntro(() => import('./playIntro'));
  expect(play).toHaveBeenCalledOnce();
  expect(dialog.open).toBe(false);
  expect(localStorage.getItem('bt-intro-seen')).toBeNull();
});

it('reveals the page immediately if the player download fails', async () => {
  await showIntro(() => Promise.reject(new Error('Download failed')));
  expect(dialog.open).toBe(false);
  expect(localStorage.getItem('bt-intro-seen')).toBeNull();
});

it('leaves the player unloaded for reduced motion', async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: true }));

  const load = vi.fn(() => Promise.resolve());

  await showIntro(load);
  expect(load).not.toHaveBeenCalled();
  expect(dialog.open).toBe(false);
  expect(localStorage.getItem('bt-intro-seen')).toBeNull();
});

it.each(['click', 'cancel'])('remembers an explicit skip via %s even before playback', async (event) => {
  const load = vi.fn(() => Promise.resolve());
  const loading = showIntro(load);

  dialog.dispatchEvent(new Event(event));
  expect(dialog.open).toBe(false);
  await loading;
  await showIntro(load);
  expect(load).toHaveBeenCalledOnce();
});
