import type { RestorePackResult } from '@/contexts/PackSelectionContext';
import { toaster } from '../Toaster';

export function notifyPackRestored(title: string, { unavailable, extraChoices }: RestorePackResult): void {
  const notices: string[] = [];

  if (unavailable) {
    notices.push(unavailable === 1
      ? 'One tweak is no longer available and was left out.'
      : `${unavailable} tweaks are no longer available and were left out.`);
  }

  if (extraChoices) {
    notices.push(`Kept the first available choice under each mutually exclusive category and skipped ${extraChoices} ${extraChoices === 1 ? 'extra tweak' : 'extra tweaks'}.`);
  }

  toaster.create({
    type: notices.length ? 'warning' : 'success',
    title,
    description: notices.join(' ') || 'You can edit this selection or download it.',
  });
}
