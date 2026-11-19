import { shareCodePrefix, shareCodeSchema } from '@bt/types';
import { createFileRoute, notFound, redirect } from '@tanstack/react-router';

const collectionPaths = {
  [shareCodePrefix.resource_packs]: '/resource-packs',
  [shareCodePrefix.crafting_tweaks]: '/crafting-tweaks',
  [shareCodePrefix.addons]: '/addons',
} as const;

export const Route = createFileRoute('/s/$code')({
  beforeLoad: ({ params: { code } }) => {
    const to = Object.entries(collectionPaths).find(([prefix]) => prefix === code[0])?.[1];

    if (!to || !shareCodeSchema.safeParse(code).success) {
      throw notFound();
    }

    throw redirect({ to, hash: `s=${code}`, replace: true });
  },
});
