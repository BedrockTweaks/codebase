import { Section, SECTION_PATH_MAP } from '@/models';
import { shareCodePrefix, shareCodeSchema } from '@bt/types';
import { createFileRoute, notFound, redirect } from '@tanstack/react-router';

export const Route = createFileRoute('/s/$code')({
  beforeLoad: ({ params: { code } }) => {
    const section = Object.values(Section).find(key => shareCodePrefix[key] === code[0]);

    if (!section || !shareCodeSchema.safeParse(code).success) {
      throw notFound();
    }

    throw redirect({ to: SECTION_PATH_MAP[section], hash: `s=${code}`, replace: true });
  },
});
