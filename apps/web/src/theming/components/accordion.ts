import { accordionAnatomy } from '@chakra-ui/react/anatomy';
import { defineSlotRecipe } from '@chakra-ui/react';

export const accordionSlotRecipe = defineSlotRecipe({
  slots: accordionAnatomy.keys(),
  base: {
    root: {
      display: 'flex',
      flexDirection: 'column',
      gap: '3',
      bg: 'transparent',
    },
    item: {
      pb: 0,
      bg: 'home.surface',
      borderWidth: '1px',
      borderBottomWidth: '1px',
      borderColor: 'home.line',
      borderRadius: 'xl',
    },
    itemTrigger: {
      borderRadius: 'xl',
      bg: 'transparent',
      color: 'home.text',
      fontWeight: 'semibold',
      justifyContent: 'space-between',
      gap: '3',
      px: { base: '4', md: '5' },
      py: '4',
      _hover: {
        bg: 'home.elevated',
      },
      _focusVisible: {
        outline: '2px solid',
        outlineColor: 'primary.300',
        outlineOffset: '-2px',
      },
      _open: {
        borderBottomLeftRadius: '0',
        borderBottomRightRadius: '0',
      },
    },
    itemContent: {
      borderRadius: 'none',
    },
    itemIndicator: {
      rotate: 'none',
      _open: { rotate: 'none' },
    },
    itemBody: {
      pt: '3',
      px: { base: '4', md: '5' },
      pb: '5',
      border: 0,
      borderBottomRadius: 'xl',
    },
  },
});
