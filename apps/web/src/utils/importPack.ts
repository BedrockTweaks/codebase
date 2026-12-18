import { Section } from '@/models';
import { bedrockTweaksManifestSchema, type SharedPack } from '@bt/types';

const MAX_MANIFEST_BYTES = 128 * 1024;
const sectionsByModule = { resources: Section.ResourcePacks, data: Section.CraftingTweaks };

export async function readPackSelection(file: File): Promise<SharedPack> {
  const isAddon = /\.mcaddon$/i.test(file.name);
  const allowNested = isAddon || /\.zip$/i.test(file.name);

  if (!allowNested && !/\.mcpack$/i.test(file.name)) {
    throw new Error('Choose a .mcpack, .mcaddon or .zip containing a Bedrock Tweaks pack.');
  }

  try {
    const { BlobReader, ZipReader } = await import('@zip.js/zip.js');
    const zip = new ZipReader(new BlobReader(file), { useWebWorkers: false });

    try {
      for await (const entry of zip.getEntriesGenerator()) {
        const isManifest = entry.filename === 'manifest.json' || (allowNested && /^[^/]+\/manifest\.json$/.test(entry.filename));

        if (entry.directory || !isManifest || entry.uncompressedSize > MAX_MANIFEST_BYTES) {
          continue;
        }

        const bytes = new Uint8Array(MAX_MANIFEST_BYTES);
        let length = 0;

        await entry.getData(new WritableStream<Uint8Array>({
          write(chunk): void {
            if (length + chunk.byteLength > bytes.length) {
              throw new Error('Pack manifest is too large.');
            }

            bytes.set(chunk, length);
            length += chunk.byteLength;
          },
        }), { checkSignature: true });

        const json: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(0, length)));
        const manifest = bedrockTweaksManifestSchema.safeParse(json).data;

        if (!manifest || (isAddon && manifest.metadata.section !== Section.Addons)) {
          continue;
        }

        const moduleType = manifest.modules.map(module => module.type).find(type => type === 'resources' || type === 'data');
        const categories = Object.entries(manifest.metadata.selected_packs)
          .filter(([id, packs]) => id !== 'combinations' && packs.length > 0)
          .map(([id, packs]) => ({ id, packs }));

        if (moduleType && categories.length > 0) {
          const section = manifest.metadata.section ?? sectionsByModule[moduleType];

          return { section, name: manifest.header.name, categories };
        }
      }
    } finally {
      await zip.close();
    }
  } catch {
    throw new Error('This pack file could not be read. Try selecting the original download.');
  }

  throw new Error('This file has no saved Bedrock Tweaks selection.');
}
