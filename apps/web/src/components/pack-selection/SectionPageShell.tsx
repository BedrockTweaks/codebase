import { Box, Heading, useSlotRecipe } from '@chakra-ui/react';
import { JSX, ReactNode } from 'react';

interface SectionPageShellProps {
  title: string;
  children: ReactNode;
}

export function SectionPageShell({ title, children }: SectionPageShellProps): JSX.Element {
  const recipe = useSlotRecipe({ key: 'catalog' });
  const styles = recipe();

  return (
    <Box as={'main'} css={styles.page}>
      <Box css={styles.container}>
        <Box css={styles.header}>
          <Heading as={'h1'} css={styles.title}>{title}</Heading>
        </Box>
        {children}
      </Box>
    </Box>
  );
}
