import { system } from '@/theming';
import { ChakraProvider, createSystem } from '@chakra-ui/react';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { AdSlotPlaceholder } from './AdSlotPlaceholder';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it('keeps the responsive slot as tall as its placeholder when AdSense collapses it', () => {
  // jsdom's computed styles omit rules inside CSS cascade layers.
  const theme = createSystem(system._config, { disableLayers: true });

  render(
    <ChakraProvider value={theme}>
      <AdSlotPlaceholder placement={'craftingTweaksBottom'} format={'responsive'}>
        <ins data-ad-status={'unfilled'} />
      </AdSlotPlaceholder>
    </ChakraProvider>,
  );

  const slot = screen.getByRole('complementary', { name: 'Advertisement' });
  const viewport = slot.firstElementChild;

  if (!(viewport instanceof HTMLElement)) {
    throw new Error('Missing ad viewport');
  }

  slot.style.height = '0px';
  viewport.style.height = '0px';
  expect(getComputedStyle(viewport).minHeight).toBe('280px');
  expect(getComputedStyle(slot).minHeight).toBe('min-content');
});

it('removes the ad frame only while a filled creative can be displayed', async () => {
  render(
    <ChakraProvider value={system}>
      <AdSlotPlaceholder placement={'test'} format={'responsive'}>
        <ins>
          <iframe title={'Ad creative'} />
        </ins>
      </AdSlotPlaceholder>
    </ChakraProvider>,
  );

  const ad = screen.getByTitle('Ad creative');
  const ins = ad.closest('ins');
  const slot = screen.getByRole('complementary', { name: 'Advertisement' });

  ins?.setAttribute('data-ad-status', 'filled');
  expect(slot.querySelector('[data-ad-visible]')).toBeNull();

  vi.spyOn(ad, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 300, 250));
  ad.style.width = '300px';
  await waitFor(() => expect(slot.querySelector('[data-ad-visible]')).not.toBeNull());

  ad.style.visibility = 'hidden';
  await waitFor(() => expect(slot.querySelector('[data-ad-visible]')).toBeNull());

  ad.style.visibility = 'visible';
  ins?.setAttribute('data-ad-status', 'unfilled');
  expect(slot.querySelector('[data-ad-visible]')).toBeNull();
  expect(screen.getByText('An ad may load here')).toBeTruthy();
});
