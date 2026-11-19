import { Message } from './common';
import type { Pack } from './pack';

export interface Category {
  id: string;
  name: string;
  mutuallyExclusive?: boolean;
  packs: Pack[];
  message?: Message;
}
