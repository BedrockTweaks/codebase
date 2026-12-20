import type { Config } from '@/config';
import type { Section } from '@bt/types';
import { appendFile, mkdir, stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { getDownloadsDir } from './cache';

export interface DownloadPack {
  id: string;
  version?: string;
  uuid?: string;
  kind?: 'behavior' | 'resource';
  minEngineVersion?: number[];
  dependencies?: { uuid: string; version: string }[];
}

export interface DownloadContents {
  selectedPacks: DownloadPack[];
  includedPacks: DownloadPack[];
  combinations: string[];
  minEngineVersion: number[];
  revision?: string;
}

interface GeneratedDownload extends DownloadContents {
  downloadId: string;
  section: Section;
}

export const getDownloadAnalyticsDir = (config: Config): string => `${resolve(getDownloadsDir(config))}-analytics`;

export async function recordGeneratedDownload(config: Config, download: GeneratedDownload, outputPath: string): Promise<void> {
  try {
    const directory = getDownloadAnalyticsDir(config);
    const { size } = await stat(outputPath);

    await mkdir(directory, { recursive: true, mode: 0o750 });
    const event = { schemaVersion: 1, timestamp: new Date().toISOString(), ...download, sizeBytes: size };

    await appendFile(join(directory, 'generated.jsonl'), JSON.stringify(event) + '\n', { mode: 0o640 });
  } catch (error) {
    console.error(`Failed to record generated download ${download.downloadId}:`, error);
  }
}
