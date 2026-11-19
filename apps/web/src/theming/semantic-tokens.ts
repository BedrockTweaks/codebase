import { defineSemanticTokens } from '@chakra-ui/react';

export const semanticTokens = defineSemanticTokens({
  colors: {
    home: {
      canvas: { value: '#111214' },
      surface: { value: '#1b1c1f' },
      elevated: { value: '#242529' },
      text: { value: '{colors.gray.100}' },
      muted: { value: '#b8b8c0' },
      accent: { value: '{colors.primary.300}' },
      line: { value: 'color-mix(in srgb, {colors.fg} 12%, transparent)' },
    },
    bg: {
      DEFAULT: { value: '{colors.black}' },
      panel: { value: '{colors.gray.900}' },
      subtle: { value: '{colors.gray.950}' },
      muted: { value: '{colors.gray.850}' },
      emphasized: { value: '{colors.gray.800}' },
      inverted: { value: '{colors.white}' },
    },
    fg: {
      DEFAULT: { value: '{colors.white}' },
      muted: { value: '{colors.gray.400}' },
      subtle: { value: '{colors.gray.300}' },
      inverted: { value: '{colors.gray.900}' },
    },
    primary: {
      solid: { value: '{colors.primary.500}' },
      contrast: { value: '{colors.white}' },
      fg: { value: '{colors.primary.300}' },
      subtle: { value: '{colors.primary.900}' },
      muted: { value: '{colors.primary.800}' },
      emphasized: { value: '{colors.primary.700}' },
      focusRing: { value: '{colors.primary.400}' },
    },
    status: {
      success: { value: '{colors.green.500}' },
      info: { value: '{colors.green.500}' },
      warn: { value: '{colors.orange.500}' },
      error: { value: '{colors.red.500}' },
      secondary: { value: '{colors.gray.500}' },
    },
  },
});
