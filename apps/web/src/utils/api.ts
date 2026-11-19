import type { DownloadRequest, SectionResponse } from '@/models';
import { shareCodeResponseSchema, sharedPackSchema, type GeneratedPackResponse, type SharedPack } from '@bt/types';

export function getApiUrl(publicOnly: boolean = false): string {
  if (!publicOnly && typeof window === 'undefined') {
    // Server / SSR
    return process.env.API_URL!;
  }

  // Browser / public-facing
  return import.meta.env.VITE_API_URL!;
}

/**
 * Fetch section data (resource-packs, addons, or crafting-tweaks)
 * @param section - The section endpoint name
 */
export async function fetchSectionData(section: string): Promise<SectionResponse> {
  const response = await fetch(`${getApiUrl()}/api/${section}`);

  if (!response.ok) {
    throw new Error(`Failed to fetch ${section}: ${response.statusText}`);
  }

  return response.json();
}

/**
 * Create a pack and return its static download URL
 * @param section - The section endpoint name
 * @param data - Download request with selected categories and packs
 * @returns Download URL and generated pack metadata
 */
export async function downloadPacks(
  section: string,
  data: DownloadRequest,
): Promise<GeneratedPackResponse> {
  const response = await fetch(`${getApiUrl()}/api/${section}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    // Handle JSON error response
    const errorJson = await response.json();

    throw new Error(errorJson.message || `Failed to download ${section}: ${response.statusText}`);
  }

  return response.json();
}

export async function createShare(selection: SharedPack): Promise<string> {
  const response = await fetch(`${getApiUrl()}/api/shares`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(selection),
  });

  if (response.status === 413) {
    throw new Error('This selection is too large to share.');
  }

  if (response.status === 507) {
    throw new Error('Share storage is full.');
  }

  if (!response.ok) {
    throw new Error('Could not save this share. Please try again.');
  }

  return shareCodeResponseSchema.parse(await response.json()).code;
}

export async function fetchSharedPack(code: string, signal?: AbortSignal): Promise<SharedPack> {
  const response = await fetch(`${getApiUrl()}/api/shares/${code}`, { signal });

  if (response.status === 404) {
    throw new Error('This share link could not be found.');
  }

  if (!response.ok) {
    throw new Error('Could not load this share. Please try again.');
  }

  return sharedPackSchema.parse(await response.json());
}

interface VersionResponse {
  version: string;
}

/**
 * Fetch the latest released version.
 *
 * The API caches the upstream GitHub lookup for a day and serves it with a
 * cache header, so visitors never call GitHub themselves and the release API's
 * unauthenticated rate limit is never a factor.
 */
export async function fetchLatestVersion(): Promise<string> {
  const response = await fetch(`${getApiUrl()}/api/version`);

  if (!response.ok) {
    throw new Error('Failed to fetch version');
  }

  const data: VersionResponse = await response.json();

  return data.version;
}
