import { DialogRoot as ChakraDialogRoot, defineSlotRecipe, type DialogRootProps as ChakraDialogRootProps, type RecipeVariantProps } from '@chakra-ui/react';
import { dialogAnatomy } from '@chakra-ui/react/anatomy';
import { createElement, type JSX } from 'react';

export const dialogSlotRecipe = defineSlotRecipe({
  slots: dialogAnatomy.keys(),
  base: {
    content: {
      bg: 'bg.panel',
      color: 'fg',
      borderRadius: 'xl',
    },
  },
  variants: {
    variant: {
      selector: {
        content: { bg: 'transparent' },
      },
    },
  },
});

export type DialogRootProps = Omit<ChakraDialogRootProps, 'variant'> & RecipeVariantProps<typeof dialogSlotRecipe>;

export function DialogRoot(props: DialogRootProps): JSX.Element {
  return createElement(ChakraDialogRoot, props);
}
