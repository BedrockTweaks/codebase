import { createRecipeContext, defineRecipe, type HTMLChakraProps, type RecipeVariantProps } from '@chakra-ui/react';

export const packCardRecipe = defineRecipe({
  base: {
    cursor: 'pointer',
    position: 'relative',
    borderWidth: '1px',
    borderRadius: 'xl',
    p: 4,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'space-between',
    textAlign: 'center',
    w: 'full',
    h: 'full',
    gap: 3,
    transitionProperty: 'background, border-color, transform, box-shadow',
    transitionDuration: 'moderate',
    _focusVisible: {
      outline: '2px solid',
      outlineColor: 'primary.300',
      outlineOffset: '2px',
    },
    _active: { transform: 'scale(0.98)' },
    _motionReduce: {
      transitionDuration: '0ms',
      _active: { transform: 'none' },
    },
  },
  variants: {
    state: {
      idle: {
        bg: 'home.elevated',
        borderColor: 'home.line',
        _hover: { bg: 'gray.850', borderColor: 'gray.300' },
      },
      selected: {
        bg: 'primary.900',
        borderColor: 'primary.300',
        _hover: { bg: 'primary.800', borderColor: 'primary.200' },
      },
      disabled: {
        cursor: 'not-allowed',
        bg: 'home.canvas',
        borderColor: 'home.line',
        _hover: { bg: 'home.canvas', borderColor: 'home.line' },
        _active: { transform: 'none' },
      },
    },
  },
  defaultVariants: { state: 'idle' },
});

const { withContext } = createRecipeContext({ key: 'packCard' });

export const PackCard = withContext<HTMLDivElement, HTMLChakraProps<'div', RecipeVariantProps<typeof packCardRecipe>>>('div');
