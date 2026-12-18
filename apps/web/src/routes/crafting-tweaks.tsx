import { AdSense } from '@bt/adsense';
import { AdSlotPlaceholder } from '@/components/AdSlotPlaceholder';
import { SectionPageFooter, SectionPageLayout, SectionPageShell } from '@/components/pack-selection';
import { ADSENSE_CONFIG } from '@/config/adsense';
import { craftingTweaksQueryOptions, useCraftingTweaks, useDownloadCraftingTweaks } from '@/hooks/api/useCraftingTweaks';
import { createFileRoute } from '@tanstack/react-router';
import { JSX } from 'react';

export const Route = createFileRoute('/crafting-tweaks')({
  component: CraftingTweaks,
  loader: ({ context: { queryClient } }) => queryClient.ensureQueryData(craftingTweaksQueryOptions),
  head: () => ({
    meta: [
      {
        title: 'Bedrock Tweaks - Crafting Tweaks',
      },
    ],
  }),
});

function CraftingTweaks(): JSX.Element {
  const { data } = useCraftingTweaks();
  const downloadMutation = useDownloadCraftingTweaks();

  return (
    <SectionPageShell section={data.section}>
      <AdSlotPlaceholder placement={'craftingTweaksTop'} format={'responsive'}>
        <AdSense slot={ADSENSE_CONFIG.slots.craftingTweaksTop} responsive={true} />
      </AdSlotPlaceholder>
      <SectionPageLayout
        data={data}
        downloadMutation={downloadMutation}
      />
      <AdSlotPlaceholder placement={'craftingTweaksBottom'} format={'responsive'}>
        <AdSense slot={ADSENSE_CONFIG.slots.craftingTweaksBottom} responsive={true} />
      </AdSlotPlaceholder>
      <SectionPageFooter />
    </SectionPageShell>
  );
}
