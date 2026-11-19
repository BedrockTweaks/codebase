import { createRecipeContext, defineRecipe, type HTMLChakraProps, type RecipeVariantProps } from '@chakra-ui/react';

export const inputRecipe = defineRecipe({
  base: {
    width: '100%',
    outline: 'none',
    position: 'relative',
    appearance: 'none',
    transitionProperty: 'all',
    transitionDuration: 'moderate',
    borderRadius: 'md',
    _disabled: {
      opacity: 0.5,
      cursor: 'not-allowed',
    },
    _focusVisible: {
      borderColor: 'primary.400',
      boxShadow: '0 0 0 1px {colors.primary.400}',
    },
  },
  variants: {
    variant: {
      outline: {
        bg: 'gray.900',
        borderWidth: '1px',
        borderColor: 'gray.700',
        color: 'fg',
        _hover: {
          borderColor: 'gray.600',
          _disabled: {
            borderColor: 'gray.700',
          },
        },
        _placeholder: {
          color: 'gray.500',
        },
      },
      filled: {
        bg: 'gray.850',
        borderWidth: '2px',
        borderColor: 'transparent',
        color: 'fg',
        _hover: {
          bg: 'gray.800',
          _disabled: {
            bg: 'gray.850',
          },
        },
        _focusVisible: {
          bg: 'gray.900',
          borderColor: 'primary.400',
          boxShadow: 'none',
        },
        _placeholder: {
          color: 'gray.500',
        },
      },
    },
    size: {
      sm: {
        h: '8',
        px: '3',
        fontSize: 'sm',
      },
      md: {
        h: '10',
        px: '4',
        fontSize: 'md',
      },
      lg: {
        h: '12',
        px: '6',
        fontSize: 'lg',
      },
    },
  },
  defaultVariants: {
    variant: 'outline',
    size: 'md',
  },
});

const { withContext } = createRecipeContext({ key: 'input' });

export const Input = withContext<HTMLInputElement, HTMLChakraProps<'input', RecipeVariantProps<typeof inputRecipe>>>('input');
