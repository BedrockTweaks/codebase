import { defineSlotRecipe } from '@chakra-ui/react';
import { toastAnatomy } from '@chakra-ui/react/anatomy';

export const toastSlotRecipe = defineSlotRecipe({
  slots: toastAnatomy.keys(),
  base: {
    root: {
      'bg': 'bg.panel',
      'color': 'fg',
      'borderRadius': 'md',
      '&[data-type=success]': { bg: 'status.success', color: 'fg' },
      '&[data-type=info]': { bg: 'status.info', color: 'fg' },
      '&[data-type=warning]': { bg: 'status.warn', color: 'fg' },
      '&[data-type=error]': { bg: 'status.error', color: 'fg' },
    },
  },
});
