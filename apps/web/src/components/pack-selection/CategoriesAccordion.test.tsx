import { PackSelectionProvider } from '@/contexts/PackSelectionContext';
import { Category, Section } from '@/models';
import { system } from '@/theming';
import { ChakraProvider } from '@chakra-ui/react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { CategoriesAccordion } from './CategoriesAccordion';

const categories: Category[] = [
  {
    id: 'visual',
    name: 'Visual',
    packs: [
      { id: 'short-swords', name: 'Short Swords', description: 'Smaller swords.', version: '1.21', incompatibilities: [] },
      { id: 'lower-fire', name: 'Lower Fire', description: 'A clearer view.', version: '1.21', incompatibilities: [] },
      { id: 'unavailable', name: 'Unavailable Tweak', description: 'Temporarily unavailable.', version: '1.21', incompatibilities: [], disabled: true },
    ],
  },
  {
    id: 'experimental',
    name: 'Experimental',
    packs: [
      { id: 'disabled', name: 'Disabled Experiment', description: 'Temporarily unavailable.', version: '1.21', incompatibilities: [], disabled: true },
    ],
  },
];

function renderCategories(catalog = categories): void {
  render(
    <ChakraProvider value={system}>
      <PackSelectionProvider section={Section.ResourcePacks} categories={catalog}>
        <CategoriesAccordion categories={catalog} />
      </PackSelectionProvider>
    </ChakraProvider>,
  );
}

afterEach(cleanup);

describe('category selection controls', () => {
  it('keeps individual and bulk selection in sync while excluding disabled packs', () => {
    renderCategories();

    const swords = screen.getByRole('button', { name: /Short Swords/ });
    const fire = screen.getByRole('button', { name: /Lower Fire/ });
    const unavailable = screen.getByRole('button', { name: /Unavailable Tweak/ });

    fireEvent.click(swords);
    expect(swords.getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(unavailable);
    expect(unavailable.getAttribute('aria-pressed')).toBe('false');

    const pickAll = screen.getByRole('button', { name: 'Pick All' });

    fireEvent.click(pickAll);
    expect(pickAll.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: 'Visual' }).getAttribute('aria-expanded')).toBe('true');
    expect(swords.getAttribute('aria-pressed')).toBe('true');
    expect(fire.getAttribute('aria-pressed')).toBe('true');
    expect(unavailable.getAttribute('aria-pressed')).toBe('false');

    fireEvent.click(pickAll);
    expect(pickAll.getAttribute('aria-pressed')).toBe('false');
    expect(swords.getAttribute('aria-pressed')).toBe('false');
    expect(fire.getAttribute('aria-pressed')).toBe('false');
  });

  it('defers closed categories and disables bulk selection when no packs are available', async () => {
    renderCategories();

    expect(screen.queryByRole('button', { name: /Disabled Experiment/ })).toBeNull();
    const categoryTrigger = screen.getByRole('button', { name: /^Experimental/ });

    fireEvent.focus(categoryTrigger);
    fireEvent.click(categoryTrigger);

    const disabledPack = await screen.findByRole('button', { name: /Disabled Experiment/ });

    expect(disabledPack.getAttribute('aria-disabled')).toBe('true');
    const controls = screen.getAllByRole('button', { name: 'Pick All' });

    expect(controls.filter(button => button.hasAttribute('disabled'))).toHaveLength(1);
  });

  it('replaces a choice across the parent and its descendants and omits Pick All', async () => {
    renderCategories([
      {
        id: 'hearts', name: 'Hearts', mutuallyExclusive: true, packs: [
          { id: 'red', name: 'Red Hearts', description: '', version: '1', incompatibilities: [] },
          { id: 'blue', name: 'Blue Hearts', description: '', version: '1', incompatibilities: [] },
        ],
      },
      {
        id: 'hearts/pride', name: 'Pride', packs: [
          { id: 'rainbow', name: 'Rainbow Hearts', description: '', version: '1', incompatibilities: [] },
        ],
      },
      {
        id: 'hearts/winter', name: 'Winter', packs: [
          { id: 'ice', name: 'Ice Hearts', description: '', version: '1', incompatibilities: [] },
        ],
      },
    ]);

    const red = screen.getByRole('button', { name: /Red Hearts/ });
    const blue = screen.getByRole('button', { name: /Blue Hearts/ });
    const pride = screen.getByRole('button', { name: 'Pride' });

    fireEvent.click(red);
    fireEvent.click(blue);
    expect(red.getAttribute('aria-pressed')).toBe('false');
    expect(blue.getAttribute('aria-pressed')).toBe('true');

    fireEvent.focus(pride);
    fireEvent.click(pride);

    const rainbow = await screen.findByRole('button', { name: /Rainbow Hearts/ });

    expect(screen.queryByRole('button', { name: 'Pick All' })).toBeNull();
    fireEvent.click(rainbow);
    expect(blue.getAttribute('aria-pressed')).toBe('false');
    expect(rainbow.getAttribute('aria-pressed')).toBe('true');

    const winter = screen.getByRole('button', { name: 'Winter' });

    fireEvent.focus(winter);
    fireEvent.click(winter);

    const ice = await screen.findByRole('button', { name: /Ice Hearts/ });

    fireEvent.click(ice);
    expect(rainbow.getAttribute('aria-pressed')).toBe('false');
    expect(ice.getAttribute('aria-pressed')).toBe('true');
    expect(screen.queryByRole('button', { name: 'Pick All' })).toBeNull();
    fireEvent.click(ice);
    expect(ice.getAttribute('aria-pressed')).toBe('false');
  });
});
