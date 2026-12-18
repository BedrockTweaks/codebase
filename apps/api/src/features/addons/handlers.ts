import { getConfig } from '@/config';
import type { Context } from 'hono';
import { handlePackDownload } from '../shared/create-pack';
import { PACK_LISTING_CACHE_CONTROL } from '../shared/listing';
import type { AddonsResponse, GeneratedPackResult } from '../shared/responses';
import { prepareAddons } from './assembly';
import { getAddonCatalog } from './catalog';

export const handleGetAddons = async (c: Context): Promise<AddonsResponse> => {
  try {
    const config = getConfig();
    const { listing } = await getAddonCatalog(config);

    return c.json(listing, 200, {
      'Cache-Control': config.production ? PACK_LISTING_CACHE_CONTROL : 'no-store',
    });
  } catch (error) {
    console.error('Failed to load add-on catalog:', error);

    return c.json({
      message: 'Add-ons are temporarily unavailable. Please try again later.',
      statusCode: 503,
    }, 503, { 'Cache-Control': 'no-store' });
  }
};

export const handleCreateAddon = async (c: Context): Promise<GeneratedPackResult> => handlePackDownload(c, 'addons', prepareAddons);
