import { SECTION_PATH_MAP } from '@/models';
import { readPackSelection } from '@/utils/importPack';
import { toaster } from '@/components/Toaster';
import type { SharedPack } from '@bt/types';
import { useRouter } from '@tanstack/react-router';
import { createContext, type JSX, type ReactNode, useCallback, useContext, useEffect, useRef, useState } from 'react';

interface PackImportState {
  isImporting: boolean;
  importFile: (file: File) => Promise<void>;
  pendingPack: SharedPack | undefined;
  clearPendingPack: (pack: SharedPack) => void;
  dragFeedback: string | undefined;
}

const PackImportContext = createContext<PackImportState | null>(null);
const packMimeTypes = new Set([
  '', 'application/octet-stream', 'application/zip', 'application/x-zip', 'application/x-zip-compressed',
  'application/x-minecraft', 'application/x-minecraft-pack', 'application/x-minecraft-addon',
]);
const multipleFiles = 'Drop one pack at a time';
const wrongFileType = 'Choose a .mcpack, .mcaddon or .zip file';

function isPackDropTarget(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest('[data-pack-drop-target]') !== null;
}

export function PackImportProvider({ children }: { children: ReactNode }): JSX.Element {
  const router = useRouter();
  const [pendingPack, setPendingPack] = useState<SharedPack>();
  const [isImporting, setIsImporting] = useState(false);
  const [dragFeedback, setDragFeedback] = useState<string>();
  const importing = useRef(false);

  const importFile = useCallback(async (file: File): Promise<void> => {
    if (importing.current) {
      return;
    }

    importing.current = true;
    setIsImporting(true);

    try {
      const pack = await readPackSelection(file);
      const to = SECTION_PATH_MAP[pack.section];
      const { pathname, hash } = router.state.location;

      if (pathname !== to || hash) {
        await router.navigate({ to, hash: '', replace: pathname === to });
      }

      setPendingPack(pack);
    } catch (error) {
      toaster.error({
        title: 'Unable to import pack',
        description: error instanceof Error ? error.message : 'Try selecting the original download.',
      });
    } finally {
      importing.current = false;
      setIsImporting(false);
    }
  }, [router]);

  const clearPendingPack = useCallback((pack: SharedPack): void => {
    setPendingPack(current => current === pack ? undefined : current);
  }, []);

  useEffect(() => {
    let dragDepth = 0;

    const clearDrag = (): void => {
      dragDepth = 0;
      setDragFeedback(undefined);
    };

    const updateDrag = (event: DragEvent): void => {
      const transfer = event.dataTransfer;

      if (!transfer?.types.includes('Files')) {
        return;
      }

      event.preventDefault();

      if (event.type === 'dragenter') {
        dragDepth++;
      }

      const files = Array.from(transfer.items).filter(item => item.kind === 'file');
      // A missing or generic MIME hint is common for .mcpack. Validate the file on drop.
      const error = files.length > 1 ? multipleFiles : files.some(file => !packMimeTypes.has(file.type)) ? wrongFileType : undefined;

      transfer.dropEffect = !error && !importing.current && isPackDropTarget(event.target) ? 'copy' : 'none';
      setDragFeedback(error ?? (importing.current ? 'Reading pack…' : 'Drop a .mcpack, .mcaddon or .zip here'));
    };

    const leave = (): void => {
      if (--dragDepth <= 0) {
        clearDrag();
      }
    };

    const drop = (event: DragEvent): void => {
      const transfer = event.dataTransfer;

      if (!transfer || (!transfer.files.length && !transfer.types.includes('Files'))) {
        return;
      }

      event.preventDefault();
      clearDrag();

      if (!isPackDropTarget(event.target)) {
        return;
      }

      if (transfer.files.length === 1) {
        void importFile(transfer.files[0]);
      } else if (transfer.files.length > 1) {
        toaster.error({ title: multipleFiles });
      }
    };

    window.addEventListener('dragenter', updateDrag);
    window.addEventListener('dragover', updateDrag);
    window.addEventListener('dragleave', leave);
    window.addEventListener('drop', drop);
    window.addEventListener('blur', clearDrag);

    return (): void => {
      window.removeEventListener('dragenter', updateDrag);
      window.removeEventListener('dragover', updateDrag);
      window.removeEventListener('dragleave', leave);
      window.removeEventListener('drop', drop);
      window.removeEventListener('blur', clearDrag);
    };
  }, [importFile]);

  return (
    <PackImportContext.Provider value={{ isImporting, importFile, pendingPack, clearPendingPack, dragFeedback }}>
      {children}
    </PackImportContext.Provider>
  );
}

export function usePackImport(): PackImportState {
  const context = useContext(PackImportContext);

  if (!context) {
    throw new Error('usePackImport must be used within PackImportProvider');
  }

  return context;
}
