import { AdSense } from '@bt/adsense';
import { AdSlotPlaceholder } from '@/components/AdSlotPlaceholder';
import { SectionPageFooter, SectionPageLayout, SectionPageShell } from '@/components/pack-selection';
import { ADSENSE_CONFIG } from '@/config/adsense';
import { addonsQueryOptions, useAddons, useDownloadAddons } from '@/hooks/api/useAddons';
import { createFileRoute } from '@tanstack/react-router';
import { JSX } from 'react';

export const Route = createFileRoute('/addons')({
  component: Addons,
  loader: ({ context: { queryClient } }) => queryClient.ensureQueryData(addonsQueryOptions),
  head: () => ({
    meta: [
      {
        title: 'Bedrock Tweaks - Addons',
      },
    ],
  }),
});

function Addons(): JSX.Element {
  const { data } = useAddons();
  const downloadMutation = useDownloadAddons();

  return (
    <SectionPageShell section={data.section}>
      <AdSlotPlaceholder placement={'addonsTop'} format={'responsive'}>
        <AdSense slot={ADSENSE_CONFIG.slots.addonsTop} responsive={true} />
      </AdSlotPlaceholder>
      <SectionPageLayout
        data={data}
        downloadMutation={downloadMutation}
      />
      <AdSlotPlaceholder placement={'addonsBottom'} format={'responsive'}>
        <AdSense slot={ADSENSE_CONFIG.slots.addonsBottom} responsive={true} />
      </AdSlotPlaceholder>
      <SectionPageFooter />
    </SectionPageShell>
  );
}
