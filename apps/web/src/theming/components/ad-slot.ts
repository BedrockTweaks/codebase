import { defineSlotRecipe } from '@chakra-ui/react';

export const adSlotRecipe = defineSlotRecipe({
  slots: ['root', 'viewport', 'placeholder', 'content', 'label', 'hint'],
  base: {
    root: {
      display: 'flex',
      justifyContent: 'center',
      minW: 0,
    },
    viewport: {
      'position': 'relative',
      'isolation': 'isolate',
      'maxW': 'full',
      'flexShrink': 0,
      'bg': 'home.surface/50',
      'outline': '1px dashed',
      'outlineColor': 'home.line',
      'textAlign': 'center',
      '&[data-ad-visible]': {
        'bg': 'transparent',
        'outline': 'none',
        '& [data-ad-placeholder]': { display: 'none' },
      },
    },
    placeholder: {
      position: 'absolute',
      inset: 0,
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'center',
      alignItems: 'center',
      gap: '2',
      pointerEvents: 'none',
      zIndex: 2,
    },
    content: {
      position: 'relative',
      w: 'full',
      zIndex: 1,
    },
    label: {
      color: 'home.muted',
      fontSize: '2xs',
      letterSpacing: 'widest',
      textTransform: 'uppercase',
    },
    hint: {
      color: 'home.muted',
      fontSize: 'xs',
    },
  },
  variants: {
    format: {
      banner: {
        root: { mx: { base: '-5', md: 0 } },
        viewport: {
          w: { base: '300px', md: '468px', lg: '728px' },
          h: { base: '250px', md: '60px', lg: '90px' },
        },
      },
      rail: {
        root: { display: { 'base': 'none', '2xl': 'flex' } },
        viewport: { w: '160px', h: '600px' },
      },
      responsive: {
        // AdSense can set the outer slot's height to zero while the placeholder is visible.
        root: { minH: 'min-content', my: '8' },
        viewport: { w: 'full', minH: '280px' },
      },
    },
  },
});
