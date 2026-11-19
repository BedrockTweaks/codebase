import { AdSense } from '@bt/adsense';
import { AdSlotPlaceholder } from '@/components/AdSlotPlaceholder';
import { SectionPageFooter, SectionPageLayout, SectionPageShell } from '@/components/pack-selection';
import { ADSENSE_CONFIG } from '@/config/adsense';
import {
  resourcePacksQueryOptions,
  useDownloadResourcePacks,
  useResourcePacks,
} from '@/hooks/api/useResourcePacks';
import { Box } from '@chakra-ui/react';
import { createFileRoute } from '@tanstack/react-router';
import { JSX } from 'react';

export const Route = createFileRoute('/resource-packs')({
  component: ResourcePacks,
  loader: ({ context: { queryClient } }) => queryClient.ensureQueryData(resourcePacksQueryOptions),
  head: () => ({
    meta: [
      {
        title: 'Bedrock Tweaks - Resource Packs',
      },
    ],
  }),
});

function ResourcePacks(): JSX.Element {
  const { data } = useResourcePacks();
  const downloadMutation = useDownloadResourcePacks();

  return (
    <SectionPageShell title={'Resource Packs'}>
      <Box mb={'8'}>
        <AdSlotPlaceholder placement={'resourcePacksTop'} format={'responsive'}>
          <AdSense slot={ADSENSE_CONFIG.slots.resourcePacksTop} responsive={true} />
        </AdSlotPlaceholder>
      </Box>
      <SectionPageLayout
        data={data}
        downloadMutation={downloadMutation}
      />
      <Box mt={'8'}>
        <AdSlotPlaceholder placement={'resourcePacksBottom'} format={'responsive'}>
          <AdSense slot={ADSENSE_CONFIG.slots.resourcePacksBottom} responsive={true} />
        </AdSlotPlaceholder>
      </Box>
      <SectionPageFooter />
    </SectionPageShell>
  );
}
