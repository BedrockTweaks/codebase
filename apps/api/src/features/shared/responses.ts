import type { GeneratedPackResponse, PacksJSON } from '@bt/types';
import type { TypedResponse } from 'hono';

export type PacksResponse = TypedResponse<Exclude<PacksJSON, { section: 'addons' }>, 200, 'json'>;
export type AddonsResponse
  = TypedResponse<Extract<PacksJSON, { section: 'addons' }>, 200, 'json'>
    | TypedResponse<GeneratedPackErrorBody, 503, 'json'>;

export type GeneratedPackErrorBody = {
  message: string;
  statusCode: number;
};

export type GeneratedPackErrorResponse = TypedResponse<GeneratedPackErrorBody, 500, 'json'>;
export type InvalidSelectionResponse = TypedResponse<GeneratedPackErrorBody, 400, 'json'>;
export type GeneratedPackResult
  = TypedResponse<GeneratedPackResponse, 200, 'json'>
    | InvalidSelectionResponse
    | GeneratedPackErrorResponse;
