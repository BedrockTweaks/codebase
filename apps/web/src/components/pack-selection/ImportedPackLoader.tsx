import { usePackImport } from '@/contexts/PackImportContext';
import { usePackSelectionActions } from '@/contexts/PackSelectionContext';
import type { SharedPack } from '@bt/types';
import { useEffect, useRef } from 'react';
import { notifyPackRestored } from './notifyPackRestored';

export function ImportedPackLoader(): null {
  const { pendingPack, clearPendingPack } = usePackImport();
  const { section, restorePack } = usePackSelectionActions();
  const restored = useRef<SharedPack | undefined>(undefined);

  useEffect(() => {
    if (!pendingPack || pendingPack.section !== section || restored.current === pendingPack) {
      return;
    }

    restored.current = pendingPack;
    notifyPackRestored('Pack imported', restorePack(pendingPack));
    clearPendingPack(pendingPack);
  }, [clearPendingPack, pendingPack, restorePack, section]);

  return null;
}
