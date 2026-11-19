import { usePackSelectionActions } from '@/contexts';
import { useSharedPack } from '@/hooks/api/useSharedPacks';
import { shareCodeSchema } from '@bt/types';
import { useRouterState } from '@tanstack/react-router';
import { useEffect, useRef } from 'react';
import { toaster } from '../Toaster';
import { notifyPackRestored } from './notifyPackRestored';

export function SharedPackLoader(): null {
  const hash = useRouterState({ select: state => state.location.hash });
  const { section, restorePack } = usePackSelectionActions();
  const fragment = hash.match(/^#?s=(.*)$/)?.[1];
  const code = shareCodeSchema.safeParse(fragment).data;
  const { data: shared, error } = useSharedPack(code);
  const previousHash = useRef<string | undefined>(undefined);

  useEffect(() => {
    if (previousHash.current === hash || (code && !shared && !error)) {
      return;
    }

    previousHash.current = hash;

    if (fragment === undefined) {
      return;
    }

    if (!shared || shared.section !== section) {
      toaster.error({
        title: 'Unable to open shared pack',
        description: shared ? 'This pack link belongs to a different collection.' : (error?.message ?? 'This pack link is invalid.'),
      });

      return;
    }

    notifyPackRestored('Shared pack loaded', restorePack(shared));
  }, [code, error, fragment, hash, restorePack, section, shared]);

  return null;
}
