import { usePackConflicts, usePackName, usePackSelectionActions, useSelectedPacks } from '@/contexts/PackSelectionContext';
import { usePackImport } from '@/contexts/PackImportContext';
import { useCreateShare } from '@/hooks/api/useSharedPacks';
import { CategorySelection, DownloadRequest, SECTION_NAME_MAP } from '@/models';
import { Button, Input, Link } from '@/theming/components';
import { catalogSlotRecipe } from '@/theming/components/catalog';
import { generatePackName, resolveDownloadFileName } from '@/utils/packs';
import {
  Box,
  CloseButton,
  Flex,
  Heading,
  Image,
  Text,
  useSlotRecipe,
  VStack,
} from '@chakra-ui/react';
import type { GeneratedPackResponse } from '@bt/types';
import { UseMutationResult } from '@tanstack/react-query';
import { JSX, useMemo, useRef, useState } from 'react';
import { FileUp, Link2 } from 'lucide-react';
import { toaster } from '../Toaster';

interface SelectedPacksProps {
  compatibleVersions: number[];
  onDownload: UseMutationResult<GeneratedPackResponse, Error, DownloadRequest>;
  onClose?: () => void;
}

export function SelectedPacks({ compatibleVersions, onDownload, onClose }: SelectedPacksProps): JSX.Element {
  const { packName, setPackName } = usePackName();
  const [shareFallback, setShareFallback] = useState<{ url: string; name: typeof packName; selection: ReturnType<typeof useSelectedPacks> }>();
  const [isSharing, setIsSharing] = useState(false);
  const createShare = useCreateShare();
  const fileInput = useRef<HTMLInputElement>(null);
  const { isImporting, importFile, dragFeedback } = usePackImport();
  const dropFeedback = onClose ? undefined : dragFeedback;

  const { section, togglePack } = usePackSelectionActions();
  const selectionTitle = `Your ${SECTION_NAME_MAP[section]}`;
  const selectedPacks = useSelectedPacks();
  const shareUrl = shareFallback?.selection === selectedPacks && shareFallback.name === packName ? shareFallback.url : undefined;
  const { hasConflicts, warningsByPack } = usePackConflicts();
  const selectedCount = selectedPacks.reduce((count, category) => count + category.packs.length, 0);
  const recipe = useSlotRecipe({ recipe: catalogSlotRecipe });
  const styles = recipe();

  const generatedPackName = useMemo(() => generatePackName(section, packName), [section, packName]);

  const handleShare = async (): Promise<void> => {
    setIsSharing(true);
    setShareFallback(undefined);

    try {
      const url = createShare.mutateAsync({
        section,
        name: packName?.trim() ? packName : generatedPackName.packName,
        categories: selectedPacks.map(category => ({ id: category.id, packs: category.packs.map(pack => pack.id) })),
      }).then(code => new URL(`/s/${code}`, window.location.origin).href);

      try {
        const clipboard = navigator.clipboard;

        if (typeof ClipboardItem !== 'undefined' && typeof clipboard?.write === 'function') {
          // Start the clipboard write during the click, before the server responds.
          await Promise.all([clipboard.write([new ClipboardItem({ 'text/plain': url })]), url]);
        } else {
          await clipboard.writeText(await url);
        }

        toaster.success({ title: 'Share link copied', description: 'Anyone with the link can open and edit this pack selection.' });
      } catch {
        setShareFallback({ url: await url, name: packName, selection: selectedPacks });
      }
    } catch (error) {
      toaster.error({ title: 'Unable to share pack', description: error instanceof Error ? error.message : 'Please try again.' });
    } finally {
      setIsSharing(false);
    }
  };

  const handleDownload = (): void => {
    if (!generatedPackName.isValid) {
      toaster.error({
        title: 'Invalid Pack Name',
        description: 'Your pack name contains invalid characters. We only support ASCII characters. Downloading with a default name instead.',
      });
    }

    const categories: CategorySelection[] = selectedPacks.map(category => ({
      id: category.id,
      packs: category.packs.map(p => p.id),
    }));

    const request: DownloadRequest = {
      name: generatedPackName.packName,
      categories,
    };

    onDownload.mutate(request, {
      onSuccess: (response) => {
        const a = document.createElement('a');

        a.href = response.downloadUrl;
        a.download = resolveDownloadFileName(response.downloadUrl, response.packName);
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);

        toaster.success({
          title: 'Download Started',
          description: 'Your pack is being downloaded.',
        });
      },
      onError: (error) => {
        toaster.error({
          title: 'Download Failed',
          description: error instanceof Error ? error.message : 'An unknown error occurred during download.',
        });
      },
    });
  };

  return (
    <Box
      css={styles.selection}
      role={'region'}
      aria-label={selectionTitle}
      data-pack-drop-target={onClose ? undefined : ''}
      data-pack-drop-active={dropFeedback ? '' : undefined}
    >
      <VStack align={'stretch'} gap={0}>
        <Flex css={styles.selectionHeader}>
          <Box>
            <Heading as={'h2'} size={'md'}>{selectionTitle}</Heading>
            <Text color={'home.muted'} fontSize={'sm'} mt={'1'} aria-live={'polite'}>
              {`${selectedCount} ${selectedCount === 1 ? 'tweak' : 'tweaks'} selected`}
            </Text>
          </Box>
          {onClose && (
            <CloseButton
              onClick={onClose}
              color={'fg'}
              size={'md'}
            />
          )}
        </Flex>

        <Box css={styles.selectionBody}>
          {hasConflicts && (
            <Box role={'status'} mb={'4'} fontSize={'sm'} color={'status.warn'}>
              <Text fontWeight={'semibold'}>{'Incompatible tweaks'}</Text>
              <Text>{'Remove a conflicting tweak to download.'}</Text>
            </Box>
          )}
          {!selectedPacks.length
            ? (
                <Text color={'home.muted'} fontSize={'sm'} lineHeight={'tall'}>
                  {'Select the tweaks you like. They will appear here, ready to download together.'}
                </Text>
              )
            : (
                <VStack align={'stretch'} gap={3}>
                  {selectedPacks.map(category => (
                    <Box key={category.id}>
                      <Text
                        fontSize={'sm'}
                        fontWeight={'semibold'}
                        color={'fg'}
                        mb={1}
                      >
                        {category.name}
                      </Text>

                      <Box
                        as={'ul'}
                        pl={5}
                        color={'home.muted'}
                        fontSize={'sm'}
                      >
                        {category.packs.map((pack) => {
                          const conflictsWith = warningsByPack.get(`${category.id}/${pack.id}`);

                          return (
                            <Box as={'li'} key={pack.id} mb={1}>
                              <Flex justify={'space-between'} align={'start'} gap={'2'}>
                                <Box>
                                  <Text as={'span'}>{pack.name}</Text>
                                  {conflictsWith && (
                                    <Text color={'status.warn'} fontSize={'xs'}>
                                      {`Conflicts with ${conflictsWith}`}
                                    </Text>
                                  )}
                                </Box>
                                {conflictsWith && (
                                  <CloseButton
                                    size={'xs'}
                                    flexShrink={0}
                                    aria-label={`Remove ${pack.name}`}
                                    onClick={() => togglePack(category.id, pack.id)}
                                  />
                                )}
                              </Flex>
                            </Box>
                          );
                        })}
                      </Box>
                    </Box>
                  ))}
                </VStack>
              )}
        </Box>

        <VStack css={styles.selectionFooter}>
          <Input
            aria-label={'Pack name'}
            value={packName ?? ''}
            onChange={e => setPackName(e.target.value)}
            placeholder={'Enter pack name'}
            variant={'outline'}
          />

          <Text color={'home.muted'} fontSize={'xs'}>
            {`For Minecraft Bedrock ${compatibleVersions.join('.')}+`}
          </Text>

          <Button
            variant={'solid'}
            size={'lg'}
            width={'full'}
            disabled={!selectedPacks.length || hasConflicts || onDownload.isPending || isImporting}
            onClick={handleDownload}
          >
            {onDownload.isPending ? 'Downloading...' : 'Download'}
          </Button>

          <input
            ref={fileInput}
            type={'file'}
            accept={'.mcpack,.zip'}
            aria-label={'Choose a Bedrock Tweaks pack file'}
            hidden
            onChange={(event) => {
              const file = event.currentTarget.files?.[0];

              event.currentTarget.value = '';

              if (file) {
                void importFile(file);
              }
            }}
          />
          <Flex w={'full'} gap={'2'}>
            <Button
              type={'button'}
              variant={'outline'}
              px={'0'}
              flexShrink={0}
              aria-label={'Import pack'}
              title={'Import pack'}
              aria-busy={isImporting}
              disabled={isImporting || isSharing || onDownload.isPending}
              onClick={() => fileInput.current?.click()}
            >
              <FileUp size={18} />
            </Button>
            <Button type={'button'} variant={'outline'} flex={'1'} disabled={!selectedPacks.length || isSharing || isImporting} aria-busy={isSharing} onClick={handleShare} gap={'2'}>
              <Link2 size={18} />
              {isSharing ? 'Creating link' : 'Share pack'}
            </Button>
          </Flex>
          {isImporting && <Text role={'status'} fontSize={'xs'} color={'home.muted'}>{'Reading pack…'}</Text>}

          {shareUrl && (
            <Box>
              <Text fontSize={'sm'} color={'home.muted'} mb={'2'}>{'Copy this link to share your pack:'}</Text>
              <Input aria-label={'Share link'} value={shareUrl} readOnly onFocus={event => event.currentTarget.select()} />
            </Box>
          )}
        </VStack>
      </VStack>

      <Link
        asChild
        target={'_blank'}
        rel={'noopener noreferrer'}
        display={'block'}
        width={'full'}
      >
        <a href={`https://bisecthosting.com/drav_dev?r=${generatedPackName.prefix}`}>
          {/* asChild so the intrinsic 1026x630 lands on the <img> as real width/height
              attributes: that is what lets the browser reserve the box before the banner
              loads. w=full + h=auto is the matching half of the recipe — without it the
              height attribute would be applied as a presentational hint and squash it. */}
          <Image asChild w={'full'} h={'auto'} borderRadius={'md'}>
            <img
              src={'https://www.bisecthosting.com/partners/custom-banners/36ed4925-a513-4942-a5d0-cfbf68400d8a.webp'}
              alt={'BisectHosting'}
              width={1026}
              height={630}
              loading={'eager'}
            />
          </Image>
        </a>
      </Link>

      {dropFeedback && (
        <Box css={styles.selectionDropIndicator} role={'status'}>
          <FileUp size={36} aria-hidden={'true'} />
          <Text>{dropFeedback}</Text>
        </Box>
      )}
    </Box>
  );
}
