import { Box, Flex, Grid, Image, Text } from '@chakra-ui/react';
import { Link } from '@/theming/components';
import { JSX } from 'react';

export default function Header(): JSX.Element {
  return (
    <Box
      as={'header'}
      position={'fixed'}
      height={'5rem'}
      zIndex={'sticky'}
      left={'0'}
      top={'0'}
      width={'full'}
      px={{ base: '2', sm: '8' }}
      bg={'bg'}
    >
      <Grid
        alignItems={'center'}
        templateColumns={{ base: 'auto minmax(0, 1fr) auto', md: 'minmax(0, 1fr) auto minmax(0, 1fr)' }}
        columnGap={{ base: '2', md: 0 }}
        height={'full'}
      >
        {/* Logo */}
        <Link to={'/'} unstyled aria-label={'Bedrock Tweaks home'} display={'flex'} alignItems={'center'} justifySelf={'start'}>
          <Image
            src={'/logo192.png?v=3'}
            alt={'Bedrock Tweaks'}
            width={192}
            height={192}
            h={{ base: '12', md: '16' }}
            w={'auto'}
          />
        </Link>

        <Box
          containerType={{ base: 'inline-size', md: 'normal' }}
          fontSize={{ base: 'lg', md: '3xl', lg: '4xl' }}
          fontWeight={'semibold'}
          whiteSpace={'nowrap'}
        >
          <Link
            to={'/'}
            unstyled
            color={'fg'}
            display={{ base: 'none', md: 'block' }}
            css={{ '@container (min-width: 8em)': { display: 'block' } }}
          >
            {'Bedrock Tweaks'}
          </Link>
        </Box>

        {/* Navigation */}
        <Flex
          gap={{ base: '4', md: '8' }}
          align={'center'}
          color={'fg'}
          justifySelf={'end'}
          whiteSpace={'nowrap'}
        >
          <Link to={'/resource-packs'} variant={'nav'}>
            <Text hideBelow={'lg'}>{'Resource Packs'}</Text>
            <Text hideFrom={'lg'}>{'RP\'s'}</Text>
          </Link>
          <Link to={'/addons'} variant={'nav'}>
            <Text>{'Addons'}</Text>
          </Link>
          <Link to={'/crafting-tweaks'} variant={'nav'}>
            <Text hideBelow={'lg'}>{'Crafting Tweaks'}</Text>
            <Text hideFrom={'lg'}>{'CT\'s'}</Text>
          </Link>
        </Flex>
      </Grid>
    </Box>
  );
}
