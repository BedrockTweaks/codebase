import { createRecipeContext, defineRecipe, type HTMLChakraProps, type RecipeVariantProps, type UnstyledProp } from '@chakra-ui/react';
import { Link as RouterLink } from '@tanstack/react-router';

export const linkRecipe = defineRecipe({
  base: {
    textDecoration: 'none',
    cursor: 'pointer',
    transitionProperty: 'all',
    transitionDuration: 'moderate',
  },
  variants: {
    variant: {
      action: {
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '3',
        minH: '14',
        px: '6',
        borderRadius: 'lg',
        bg: 'primary.solid',
        color: 'primary.contrast',
        fontWeight: 'semibold',
        _hover: { bg: 'primary.600', textDecoration: 'none' },
        _active: {
          bg: 'primary.700',
          transform: 'translateY(1px) scale(0.97)',
          transitionDuration: 'faster',
        },
        _motionReduce: {
          transitionDuration: '0ms',
          _active: { transform: 'none' },
        },
      },
      nav: {
        color: 'fg',
        _hover: {
          textDecoration: 'underline',
        },
      },
      link: {
        color: 'primary.300',
        _hover: {
          textDecoration: 'underline',
        },
      },
      underline: {
        color: 'fg',
        textDecoration: 'underline',
      },
    },
  },
  defaultVariants: {
    variant: 'link',
  },
});

const { withContext } = createRecipeContext({ key: 'link' });

export const Link = withContext<HTMLAnchorElement, HTMLChakraProps<typeof RouterLink, RecipeVariantProps<typeof linkRecipe>> & UnstyledProp>(RouterLink);
