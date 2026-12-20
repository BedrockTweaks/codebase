import { getConfig, type Config } from '@/config';
import type { CreatePackDto, Section } from '@bt/types';
import type { Context } from 'hono';
import { type AssemblePackCallback, type FinalizePackCallback } from './assembly';
import {
  computeAssemblyCacheKey,
  evictAssemblyCacheIfNeeded,
  evictDownloadsIfNeeded,
  generateDownloadId,
  getAssembledPackPath,
  getCachedAssembly,
  prepareDownloadPath,
  runExclusiveAssembly,
  saveAssemblyCache,
} from './cache';
import { buildStaticDownloadUrl, DOWNLOAD_EXTENSION_BY_SECTION, sanitizeFileNameSegment } from './download-url';
import { recordGeneratedDownload, type DownloadContents } from './download-analytics';
import { getMergedPackSelection } from './generation';
import type { GeneratedPackResult } from './responses';
import { InvalidSelectionError } from './selection-error';

export interface AssemblyPlan extends DownloadContents {
  packsPaths: string[];
  assemble: (assemblyZipPath: string) => Promise<void>;
  finalize: (assemblyZipPath: string, outputPath: string, downloadUrl: string) => Promise<void>;
}

export const handleCreatePack = (
  c: Context,
  section: Exclude<Section, 'addons'>,
  onAssemble: AssemblePackCallback,
  onFinalize: FinalizePackCallback,
): Promise<GeneratedPackResult> => handlePackDownload(c, section, async (selection, config) => {
  const resolved = await getMergedPackSelection(selection, section, config);

  return {
    ...resolved,
    assemble: zipPath => onAssemble(resolved.packsPaths, zipPath, config),
    finalize: (zipPath, outputPath, downloadUrl) => onFinalize(selection, zipPath, outputPath, downloadUrl, config),
  };
});

export const handlePackDownload = async (
  c: Context,
  section: Section,
  prepare: (selection: CreatePackDto, config: Config) => Promise<AssemblyPlan>,
): Promise<GeneratedPackResult> => {
  const config = getConfig();
  const createPackDto: CreatePackDto = await c.req.json();

  try {
    const { packsPaths, selectedPacks, includedPacks, combinations, minEngineVersion, revision, assemble, finalize } = await prepare(createPackDto, config);
    const assemblyKey = computeAssemblyCacheKey(section, createPackDto, revision);
    const assemblyZipPath = getAssembledPackPath(assemblyKey, config);

    // Cache hits update lastAccessed, so concurrent readers also share the lookup.
    await runExclusiveAssembly(assemblyKey, async () => {
      const cached = await getCachedAssembly(assemblyKey, packsPaths, section, config);

      if (!cached) {
        await assemble(assemblyZipPath);
        await saveAssemblyCache(assemblyKey, packsPaths, config);
      }
    });

    const downloadId = generateDownloadId();
    const safeName = sanitizeFileNameSegment(createPackDto.name);
    const filename = `${safeName}.${DOWNLOAD_EXTENSION_BY_SECTION[section]}`;
    const outputPath = await prepareDownloadPath(downloadId, filename, config);
    const forwardedProto = c.req.header('x-forwarded-proto');
    const downloadUrl = buildStaticDownloadUrl(c.req.url, section, downloadId, createPackDto.name, forwardedProto);

    await finalize(assemblyZipPath, outputPath, downloadUrl);

    await recordGeneratedDownload(config, {
      downloadId,
      section,
      selectedPacks,
      includedPacks,
      combinations,
      minEngineVersion,
      revision,
    }, outputPath);

    // Both run after finalize so eviction cannot delete the assembly it reads.
    void evictAssemblyCacheIfNeeded(config);
    void evictDownloadsIfNeeded(config);

    return c.json(
      {
        downloadUrl,
        packName: createPackDto.name,
      },
      200,
    );
  } catch (error) {
    // The client sent a selection packs.json does not offer, so this is not
    // something a Discord ticket can help with.
    if (error instanceof InvalidSelectionError) {
      return c.json(
        {
          message: error.message,
          statusCode: 400,
        },
        400,
      );
    }

    console.error(`Error creating ${section} pack:`, error);

    return c.json(
      {
        message: 'Failed to generate pack. Please contact us on Discord',
        statusCode: 500,
      },
      500,
    );
  }
};
