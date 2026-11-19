import { PackSelectionProvider, usePackConflicts } from '@/contexts/PackSelectionContext';
import { DownloadRequest, SectionResponse } from '@/models';
import type { GeneratedPackResponse } from '@bt/types';
import { Button, DialogRoot } from '@/theming/components';
import {
  Box,
  DialogBackdrop,
  DialogBody,
  DialogContent,
  DialogPositioner,
  Grid,
  GridItem,
  Portal,
} from '@chakra-ui/react';
import { UseMutationResult } from '@tanstack/react-query';
import { JSX, ReactNode, useState } from 'react';
import { CategoriesAccordion } from './CategoriesAccordion';
import { ImportedPackLoader } from './ImportedPackLoader';
import { SelectedPacks } from './SelectedPacks';
import { SharedPackLoader } from './SharedPackLoader';

interface SectionPageLayoutProps {
  data: SectionResponse;
  downloadMutation: UseMutationResult<GeneratedPackResponse, Error, DownloadRequest>;
  children?: ReactNode;
}

function MobileReviewButton({ onClick }: { onClick: () => void }): JSX.Element {
  const { hasConflicts } = usePackConflicts();

  return (
    <Button onClick={onClick} size={'lg'} colorPalette={'primary'}>
      {hasConflicts ? 'Review conflicts' : 'Download'}
    </Button>
  );
}

export function SectionPageLayout({ data, downloadMutation }: SectionPageLayoutProps): JSX.Element {
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  return (
    <PackSelectionProvider categories={data.categories} section={data.section} combinations={data.combinations}>
      <SharedPackLoader />
      <ImportedPackLoader />
      <Grid
        templateColumns={{ base: 'minmax(0, 1fr)', md: 'minmax(0, 1fr) 300px' }}
        gap={6}
      >
        {/* Accordion section */}
        <GridItem minW={0}>
          <CategoriesAccordion categories={data.categories} />
        </GridItem>

        {/* Sidebar - desktop only */}
        <GridItem hideBelow={'md'}>
          <SelectedPacks compatibleVersions={data.version} onDownload={downloadMutation} />
        </GridItem>
      </Grid>

      {/* Mobile floating download button */}
      <Box
        display={{ base: 'block', md: 'none' }}
        position={'fixed'}
        bottom={'24'}
        left={'4'}
        zIndex={'1000'}
      >
        <MobileReviewButton onClick={() => setIsDialogOpen(true)} />
      </Box>

      {/* Mobile dialog */}
      <DialogRoot open={isDialogOpen} onOpenChange={e => setIsDialogOpen(e.open)} placement={'center'} variant={'selector'}>
        <Portal>
          <DialogBackdrop />
          <DialogPositioner>
            <DialogContent maxH={'calc(100dvh - 2rem)'} overflowY={'auto'}>
              <DialogBody p={0}>
                <SelectedPacks
                  compatibleVersions={data.version}
                  onDownload={downloadMutation}
                  onClose={() => setIsDialogOpen(false)}
                />
              </DialogBody>
            </DialogContent>
          </DialogPositioner>
        </Portal>
      </DialogRoot>
    </PackSelectionProvider>
  );
}
