import { PackSelectionProvider } from '@/contexts';
import { PackImportProvider } from '@/contexts/PackImportContext';
import { Category, DownloadRequest, Section } from '@/models';
import { routeTree } from '@/routeTree.gen';
import { system } from '@/theming';
import * as packArchive from '@/utils/importPack';
import { ChakraProvider } from '@chakra-ui/react';
import type { GeneratedPackResponse } from '@bt/types';
import { QueryClient, QueryClientProvider, useMutation } from '@tanstack/react-query';
import { type AnyRouter, createMemoryHistory, createRootRoute, createRoute, createRouter, Outlet, RouterProvider } from '@tanstack/react-router';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, type Mock, vi } from 'vitest';
import { TextReader, Uint8ArrayWriter, ZipWriter } from '@zip.js/zip.js';
import { File } from 'node:buffer';
import { JSX } from 'react';
import { CategoriesAccordion } from './CategoriesAccordion';
import { ImportedPackLoader } from './ImportedPackLoader';
import { SelectedPacks } from './SelectedPacks';
import { SharedPackLoader } from './SharedPackLoader';
import { toaster } from '../Toaster';

const categories: Category[] = [{
  id: 'visual',
  name: 'Visual',
  packs: [
    { id: 'swords', name: 'Short Swords', description: 'Shorter swords.', version: '1', incompatibilities: [] },
    { id: 'fire', name: 'Lower Fire', description: 'Lower fire.', version: '1', incompatibilities: [] },
    { id: 'disabled', name: 'Disabled Tweak', description: 'Unavailable.', version: '1', incompatibilities: [], disabled: true },
  ],
}];

const originalClipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
const shareCode = 'r2cb8wq5m';

function mockClipboard(writeText: Clipboard['writeText']): void {
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
}

type DownloadMutation = (request: DownloadRequest) => Promise<GeneratedPackResponse>;

async function renderSelection(hash = '', catalog = categories, path = '/resource-packs'): Promise<{ download: Mock<DownloadMutation>; router: AnyRouter }> {
  const download = vi.fn<(request: DownloadRequest) => Promise<GeneratedPackResponse>>(async request => ({
    packName: request.name,
    downloadUrl: 'https://example.test/download/pack.mcpack',
  }));

  function Selection({ section }: { section: Section }): JSX.Element {
    const mutation = useMutation({ mutationFn: download });

    return (
      <PackSelectionProvider categories={catalog} section={section}>
        <SharedPackLoader />
        <ImportedPackLoader />
        <CategoriesAccordion categories={catalog} />
        <SelectedPacks compatibleVersions={[1, 21]} onDownload={mutation} />
      </PackSelectionProvider>
    );
  }

  const root = createRootRoute({ component: () => <PackImportProvider><Outlet /></PackImportProvider> });
  const home = createRoute({ getParentRoute: () => root, path: '/', component: () => <h1>{'Home'}</h1> });
  const resource = createRoute({ getParentRoute: () => root, path: '/resource-packs', component: () => <Selection section={Section.ResourcePacks} /> });
  const crafting = createRoute({ getParentRoute: () => root, path: '/crafting-tweaks', component: () => <Selection section={Section.CraftingTweaks} /> });
  const router = createRouter({ routeTree: root.addChildren([home, resource, crafting]), history: createMemoryHistory({ initialEntries: [`${path}${hash}`] }) });
  const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } });

  await router.load();
  render(
    <ChakraProvider value={system}>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </ChakraProvider>,
  );

  return { download, router };
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();

  if (originalClipboard) {
    Object.defineProperty(navigator, 'clipboard', originalClipboard);
  } else {
    Reflect.deleteProperty(navigator, 'clipboard');
  }
});

beforeEach(() => {
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
});

async function makePack(packIds: string[], type = 'resources', asZip = false): Promise<File> {
  const zip = new ZipWriter(new Uint8ArrayWriter(), { useWebWorkers: false });

  await zip.add(asZip ? 'pack/manifest.json' : 'manifest.json', new TextReader(JSON.stringify({
    header: { name: 'Previous download' },
    modules: [{ type }],
    metadata: {
      generated_with: { bedrock_tweaks: ['1.2.3'] },
      selected_packs: { combinations: ['an_old_combination'], visual: packIds },
    },
  })));

  return new File([await zip.close()], asZip ? 'old-pack.zip' : 'old-pack.mcpack');
}

describe('importing a downloaded pack', () => {
  it('reopens a pack from the file picker and downloads an edited copy', async () => {
    const file = await makePack(['swords', 'removed']);
    const notify = vi.spyOn(toaster, 'create');
    const { download } = await renderSelection();
    const input = screen.getByLabelText('Choose a Bedrock Tweaks pack file');
    const openPicker = vi.spyOn(input, 'click');

    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    fireEvent.click(screen.getByRole('button', { name: 'Import pack' }));
    expect(openPicker).toHaveBeenCalledOnce();
    fireEvent.change(input, { target: { files: [file] } });

    await screen.findByDisplayValue('Previous download');
    expect(notify).toHaveBeenCalledWith(expect.objectContaining({
      type: 'warning',
      title: 'Pack imported',
      description: 'One tweak is no longer available and was left out.',
    }));
    fireEvent.click(screen.getByRole('button', { name: /Lower Fire/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Download' }));

    await waitFor(() => expect(download).toHaveBeenCalledWith({
      name: 'Previous download',
      categories: [{ id: 'visual', packs: ['swords', 'fire'] }],
    }, expect.anything()));
  });

  it('highlights the selection panel from anywhere on the page and accepts a ZIP only in that panel', async () => {
    const file = await makePack(['fire'], 'resources', true);
    const read = vi.spyOn(packArchive, 'readPackSelection');

    await renderSelection();
    const outside = screen.getByRole('button', { name: /Short Swords/ });
    const panel = screen.getByRole('region', { name: 'Your Resource Packs' });
    const heading = within(panel).getByRole('heading');
    const hover = { files: [], types: ['Files'], items: [{ kind: 'file', type: '' }], dropEffect: 'none' };
    const drop = { ...hover, files: [file] };

    expect(panel.hasAttribute('data-pack-drop-active')).toBe(false);
    fireEvent.dragEnter(outside, { dataTransfer: hover });
    expect(hover.dropEffect).toBe('none');
    expect(panel.hasAttribute('data-pack-drop-active')).toBe(true);
    const cue = within(panel).getByRole('status');

    expect(cue.textContent).toBe('Drop a .mcpack or .zip here');

    fireEvent.drop(outside, { dataTransfer: drop });
    expect(read).not.toHaveBeenCalled();
    expect(panel.hasAttribute('data-pack-drop-active')).toBe(false);

    fireEvent.dragOver(heading, { dataTransfer: hover });
    expect(hover.dropEffect).toBe('copy');
    fireEvent.drop(heading, { dataTransfer: drop });

    await screen.findByDisplayValue('Previous download');
    expect(read).toHaveBeenCalledOnce();
    expect(panel.hasAttribute('data-pack-drop-active')).toBe(false);
    expect(screen.getByRole('button', { name: /Lower Fire/ }).getAttribute('aria-pressed')).toBe('true');
  });

  it('ignores file drops on pages without a selection panel', async () => {
    const file = await makePack(['fire']);
    const read = vi.spyOn(packArchive, 'readPackSelection');
    const { router } = await renderSelection('', categories, '/');
    const heading = screen.getByRole('heading', { name: 'Home' });
    const hover = { files: [], types: ['Files'], items: [{ kind: 'file', type: '' }] };

    fireEvent.dragEnter(heading, { dataTransfer: hover });
    fireEvent.drop(heading, { dataTransfer: { ...hover, files: [file] } });

    expect(read).not.toHaveBeenCalled();
    expect(router.state.location.pathname).toBe('/');
    expect(screen.queryByText('Drop a .mcpack or .zip here')).toBeNull();
  });

  it('opens the correct collection when importing a different kind of pack', async () => {
    const file = await makePack(['fire'], 'data');
    const { router } = await renderSelection();

    fireEvent.change(screen.getByLabelText('Choose a Bedrock Tweaks pack file'), { target: { files: [file] } });
    await screen.findByDisplayValue('Previous download');

    expect(router.state.location.pathname).toBe('/crafting-tweaks');
    expect(screen.getByRole('button', { name: /Lower Fire/ }).getAttribute('aria-pressed')).toBe('true');
  });

  it('rejects a known incompatible cursor type during hover and clears the cue on leave', async () => {
    await renderSelection();
    const heading = screen.getByRole('heading', { name: 'Your Resource Packs' });
    const drag = { files: [], types: ['Files'], items: [{ kind: 'file', type: 'image/png' }], dropEffect: 'copy' };

    fireEvent.dragOver(heading, { dataTransfer: drag });
    expect(drag.dropEffect).toBe('none');
    expect(screen.getByText('Choose a .mcpack or .zip file')).toBeTruthy();

    fireEvent.dragLeave(heading, { dataTransfer: drag });
    expect(screen.queryByText('Choose a .mcpack or .zip file')).toBeNull();
  });

  it('keeps the selection when a ZIP has no Bedrock Tweaks manifest', async () => {
    const zip = new ZipWriter(new Uint8ArrayWriter(), { useWebWorkers: false });

    await zip.add('package.json', new TextReader('{"name":"other-project"}'));
    const file = new File([await zip.close()], 'other-project.zip');
    const notify = vi.spyOn(toaster, 'error');

    await renderSelection();
    const sword = screen.getByRole('button', { name: /Short Swords/ });

    fireEvent.click(sword);
    fireEvent.change(screen.getByLabelText('Choose a Bedrock Tweaks pack file'), { target: { files: [file] } });

    await waitFor(() => expect(notify).toHaveBeenCalledWith({
      title: 'Unable to import pack',
      description: 'This file has no saved Bedrock Tweaks selection.',
    }));

    expect(sword.getAttribute('aria-pressed')).toBe('true');
  });
});

describe('sharing a pack selection', () => {
  it.each([
    ['r2cb8wq5m', '/resource-packs'],
    ['c2cb8wq5m', '/crafting-tweaks'],
  ])('opens /s/%s in %s', async (code, path) => {
    const queryClient = new QueryClient();
    const router = createRouter({
      routeTree,
      context: { queryClient },
      history: createMemoryHistory({ initialEntries: [`/s/${code}`] }),
    });

    queryClient.setQueryData([path.slice(1)], {});
    await router.load();

    expect(router.state.location.href).toBe(`${path}#s=${code}`);
  });

  it('copies a link with the current name and selected IDs', async () => {
    const writeText = vi.fn<Clipboard['writeText']>().mockResolvedValue(undefined);
    const fetch = vi.fn<typeof globalThis.fetch>().mockResolvedValue(Response.json({ code: shareCode }, { status: 201 }));

    vi.stubGlobal('fetch', fetch);
    mockClipboard(writeText);
    await renderSelection();
    fireEvent.change(screen.getByRole('textbox', { name: 'Pack name' }), { target: { value: 'My shared pack' } });
    fireEvent.click(screen.getByRole('button', { name: /Short Swords/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Share pack' }));

    await waitFor(() => expect(writeText).toHaveBeenCalledOnce());
    const url = new URL(writeText.mock.calls[0][0]);

    expect(url.pathname).toBe(`/s/${shareCode}`);
    expect(url.hash).toBe('');
    expect(url.search).toBe('');
    expect(fetch).toHaveBeenCalledWith(expect.stringMatching(/\/api\/shares$/), expect.objectContaining({ method: 'POST' }));
    const body = fetch.mock.calls[0][1]?.body;

    expect(typeof body === 'string' ? JSON.parse(body) : body).toEqual({
      section: Section.ResourcePacks,
      name: 'My shared pack',
      categories: [{ id: 'visual', packs: ['swords'] }],
    });
  });

  it('offers a selectable link when clipboard access fails', async () => {
    const writeText = vi.fn<Clipboard['writeText']>().mockRejectedValue(new Error('Clipboard unavailable'));

    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ code: shareCode }, { status: 201 })));
    mockClipboard(writeText);
    await renderSelection();
    fireEvent.click(screen.getByRole('button', { name: /Lower Fire/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Share pack' }));
    const link = await screen.findByRole<HTMLInputElement>('textbox', { name: 'Share link' });

    expect(new URL(link.value).pathname).toBe(`/s/${shareCode}`);
    expect(link.readOnly).toBe(true);
  });

  it('restores editable selections and names, leaves out unavailable tweaks, and downloads the restored selection', async () => {
    const fetch = vi.fn().mockResolvedValue(Response.json({
      section: Section.ResourcePacks,
      name: 'Restored pack',
      categories: [{ id: 'visual', packs: ['swords', 'disabled', 'removed'] }],
    }));

    vi.stubGlobal('fetch', fetch);
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const { download, router } = await renderSelection(`#s=${shareCode}`);

    await screen.findByDisplayValue('Restored pack');
    expect(fetch).toHaveBeenCalledWith(expect.stringMatching(new RegExp(`/api/shares/${shareCode}$`)), expect.anything());
    expect(screen.getByRole('button', { name: /Short Swords/ }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: /Disabled Tweak/ }).getAttribute('aria-pressed')).toBe('false');

    fireEvent.click(screen.getByRole('button', { name: /Lower Fire/ }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Pack name' }), { target: { value: 'Edited pack' } });
    // A catalog refresh keeps the recipient's edits instead of restoring the same hash again.
    await router.invalidate();
    fireEvent.click(screen.getByRole('button', { name: 'Download' }));

    await waitFor(() => expect(download).toHaveBeenCalledWith({
      name: 'Edited pack',
      categories: [{ id: 'visual', packs: ['swords', 'fire'] }],
    }, expect.anything()));
  });

  it('restores the first available pick across each exclusive subtree in saved order', async () => {
    const catalog: Category[] = [
      { ...categories[0], mutuallyExclusive: true },
      { id: 'visual/variants', name: 'Variants', packs: [
        { id: 'variant', name: 'Other Variant', description: '', version: '1', incompatibilities: [] },
      ] },
    ];

    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({
      section: Section.ResourcePacks,
      name: 'Shared variants',
      categories: [
        { id: 'visual', packs: ['disabled', 'fire', 'swords'] },
        { id: 'visual/variants', packs: ['variant'] },
      ],
    })));
    const notify = vi.spyOn(toaster, 'create');

    await renderSelection(`#s=${shareCode}`, catalog);
    await screen.findByDisplayValue('Shared variants');

    expect(screen.getByRole('button', { name: /Lower Fire/ }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: /Short Swords/ }).getAttribute('aria-pressed')).toBe('false');
    expect(within(screen.getByRole('region', { name: 'Your Resource Packs' })).queryByText('Other Variant')).toBeNull();
    expect(notify).toHaveBeenCalledWith(expect.objectContaining({
      type: 'warning',
      description: 'One tweak is no longer available and was left out. Kept the first available choice under each mutually exclusive category and skipped 2 extra tweaks.',
    }));
  });

  it('reports an unknown share code without changing the selection', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 404 })));
    const notify = vi.spyOn(toaster, 'error');

    await renderSelection(`#s=${shareCode}`);

    await waitFor(() => expect(notify).toHaveBeenCalledWith({
      title: 'Unable to open shared pack',
      description: 'This share link could not be found.',
    }));

    expect(screen.getByRole('button', { name: /Short Swords/ }).getAttribute('aria-pressed')).toBe('false');
  });

  it('warns about a selected conflict and enables download after removal', async () => {
    const catalog: Category[] = [{
      ...categories[0],
      packs: [
        { ...categories[0].packs[0], incompatibilities: ['visual/fire'] },
        ...categories[0].packs.slice(1),
      ],
    }];
    const swords = /^Short Swords/;
    const fire = /^Lower Fire/;

    await renderSelection('', catalog);
    fireEvent.click(screen.getByRole('button', { name: swords }));
    expect(within(screen.getByRole('button', { name: fire })).getByText('Conflicts with Short Swords')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: fire }));
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Download' }).disabled).toBe(true);
    expect(screen.getAllByText('Conflicts with Lower Fire')).toHaveLength(2);

    fireEvent.click(screen.getByRole('button', { name: 'Remove Short Swords' }));
    expect(screen.getByRole('button', { name: fire }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Download' }).disabled).toBe(false);
    expect(screen.queryByText('Incompatible tweaks')).toBeNull();
  });
});
