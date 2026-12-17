import { Section, SECTION_NAME_MAP } from '@/models';
import { Box, Heading, useSlotRecipe } from '@chakra-ui/react';
import { JSX, ReactNode } from 'react';
import { BisectHostingBanner } from './BisectHostingBanner';

interface SectionPageShellProps {
  section: Section;
  children: ReactNode;
}

export function SectionPageShell({ section, children }: SectionPageShellProps): JSX.Element {
  const recipe = useSlotRecipe({ key: 'catalog' });
  const styles = recipe();

  return (
    <Box as={'main'} css={styles.page}>
      <Box css={styles.container}>
        <Box hideFrom={'md'} mb={'6'}>
          <BisectHostingBanner section={section} placement={'mobile'} />
        </Box>
        <Box css={styles.header}>
          <Heading as={'h1'} css={styles.title}>{SECTION_NAME_MAP[section]}</Heading>
        </Box>
        {children}
      </Box>
    </Box>
  );
}
