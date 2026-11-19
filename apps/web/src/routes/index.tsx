import { AdSlotPlaceholder } from '@/components/AdSlotPlaceholder';
import { Link, PackCard } from '@/theming/components';
import { Box, Flex, Grid, Heading, Image, Stack, Text, useSlotRecipe } from '@chakra-ui/react';
import { createFileRoute } from '@tanstack/react-router';
import { ArrowDown, ArrowUpRight } from 'lucide-react';
import { JSX } from 'react';
import { FaDiscord, FaGithub } from 'react-icons/fa';

export const Route = createFileRoute('/')({
  component: Landing,
  head: () => ({
    meta: [{ title: 'Bedrock Tweaks' }],
  }),
});

const previews = [
  { name: 'Short Swords', image: 'short-swords.png' },
  { name: '3D Mace', image: '3d-mace.png' },
  { name: 'Dark UI', image: 'dark-ui.png' },
  { name: 'Lower Fire', image: 'lower-fire.png' },
  { name: 'Sun & Moon', image: 'sun-and-moon.png' },
  { name: 'Craftable Blackstone', image: 'craftable-blackstone.png' },
] as const;

function Landing(): JSX.Element {
  const recipe = useSlotRecipe({ key: 'home' });
  const styles = recipe();

  return (
    <Box as={'main'} css={styles.root}>
      <Grid css={styles.layout}>
        <Box css={styles.rail}>
          <AdSlotPlaceholder placement={'homepageLeftSidebar'} format={'rail'} />
        </Box>
        <Box css={styles.container}>
          <Box as={'section'} aria-labelledby={'home-title'} css={styles.hero}>
            <Box>
              <Heading as={'h1'} id={'home-title'} css={styles.title}>
                {'Minecraft Bedrock.'}
                <br />
                <Box as={'span'} color={'home.accent'}>{'Your way.'}</Box>
              </Heading>
              <Text css={styles.description}>
                {'Small details. New possibilities. More ways to make Minecraft yours.'}
              </Text>
              <Link asChild variant={'action'} mt={'8'}>
                <a href={'#collections'}>
                  {'Explore the collections'}
                  <ArrowDown size={18} aria-hidden={'true'} />
                </a>
              </Link>
            </Box>

            <Box css={styles.showcase} aria-label={'A selection of Bedrock Tweaks packs'}>
              <Grid css={styles.heroPacks}>
                {previews.map((preview, index) => (
                  <PackCard
                    key={preview.image}
                    asChild
                    css={styles.heroPack}
                  >
                    <Link
                      to={index === 5 ? '/crafting-tweaks' : '/resource-packs'}
                      unstyled
                      aria-label={`Explore ${preview.name} and more ${index === 5 ? 'Crafting Tweaks' : 'Resource Packs'}`}
                    >
                      <Image src={`/assets/images/home/${preview.image}`} alt={''} css={styles.heroPackIcon} htmlWidth={90} htmlHeight={90} />
                      <Text css={styles.heroPackName}>{preview.name}</Text>
                    </Link>
                  </PackCard>
                ))}
              </Grid>
            </Box>
          </Box>

          <Box mb={{ base: '10', md: '12' }}>
            <AdSlotPlaceholder placement={'homepageTop'} format={'banner'} />
          </Box>

          <Box as={'section'} id={'collections'} aria-label={'Collections'} scrollMarginTop={'28'}>
            <Grid templateColumns={{ base: '1fr', lg: 'repeat(3, minmax(0, 1fr))' }} gap={'4'}>
              <Link to={'/resource-packs'} unstyled className={'group'} css={styles.collection}>
                <Box maxW={'65%'}>
                  <Text css={styles.eyebrow} mb={'4'}>{'A fresh perspective'}</Text>
                  <Heading as={'h2'} fontSize={{ base: '3xl', md: '4xl' }} fontWeight={'bold'} letterSpacing={'-0.04em'} mb={'4'}>{'Resource Packs'}</Heading>
                  <Text color={'home.muted'} lineHeight={'tall'}>{'Refresh the look and feel, from your interface to the world around you.'}</Text>
                </Box>
                <Image src={'/assets/images/home/3d-mace.png'} alt={''} css={styles.collectionArtwork} htmlWidth={90} htmlHeight={90} loading={'lazy'} />
                <Flex align={'center'} gap={'3'} mt={'8'} fontWeight={'semibold'}>
                  {'Explore Resource Packs'}
                  <ArrowUpRight size={19} aria-hidden={'true'} />
                </Flex>
              </Link>
              <Link to={'/addons'} unstyled className={'group'} css={styles.collection}>
                <Box maxW={'65%'}>
                  <Text css={styles.eyebrow} mb={'4'}>{'More ways to play'}</Text>
                  <Heading as={'h2'} fontSize={{ base: '3xl', md: '4xl' }} fontWeight={'bold'} letterSpacing={'-0.04em'} mb={'4'}>{'Addons'}</Heading>
                  <Text fontSize={'2xs'} fontWeight={'semibold'} letterSpacing={'wide'} textTransform={'uppercase'} color={'home.accent'} bg={'primary.subtle'} px={'3'} py={'1'} borderRadius={'full'} display={'inline-block'} mb={'4'}>{'Coming Soon'}</Text>
                  <Text color={'home.muted'} lineHeight={'tall'}>{'More ways to make your world your own.'}</Text>
                </Box>
                <Image src={'/assets/images/soontm.webp'} alt={''} css={styles.collectionArtwork} objectFit={'contain'} loading={'lazy'} />
                <Flex align={'center'} gap={'3'} mt={'8'} fontWeight={'semibold'}>
                  {'Explore Addons'}
                  <ArrowUpRight size={19} aria-hidden={'true'} />
                </Flex>
              </Link>
              <Link to={'/crafting-tweaks'} unstyled className={'group'} css={styles.collection}>
                <Box maxW={'65%'}>
                  <Text css={styles.eyebrow} mb={'4'}>{'A little more practical'}</Text>
                  <Heading as={'h2'} fontSize={{ base: '3xl', md: '4xl' }} fontWeight={'bold'} letterSpacing={'-0.04em'} mb={'4'}>{'Crafting Tweaks'}</Heading>
                  <Text color={'home.muted'} lineHeight={'tall'}>{'Thoughtful recipe changes that make your crafting table work for you.'}</Text>
                </Box>
                <Image src={'/assets/images/home/craftable-blackstone.png'} alt={''} css={styles.collectionArtwork} htmlWidth={90} htmlHeight={90} loading={'lazy'} />
                <Flex align={'center'} gap={'3'} mt={'8'} fontWeight={'semibold'}>
                  {'Explore Crafting Tweaks'}
                  <ArrowUpRight size={19} aria-hidden={'true'} />
                </Flex>
              </Link>
            </Grid>
          </Box>

          <Box mt={{ base: '10', md: '12' }}>
            <AdSlotPlaceholder placement={'homepageBottom'} format={'banner'} />
          </Box>

          <Box as={'section'} aria-labelledby={'community-title'} css={styles.community}>
            <Box>
              <Heading as={'h2'} id={'community-title'} css={styles.sectionTitle} mb={'4'}>{'Better, together.'}</Heading>
              <Text color={'home.muted'} maxW={'lg'} lineHeight={'tall'}>{'Have an idea, found a bug, or just want to talk tweaks? Come say hello.'}</Text>
            </Box>
            <Stack gap={'4'} align={{ base: 'stretch', md: 'center' }}>
              <Link asChild variant={'action'} target={'_blank'} rel={'noopener noreferrer'}>
                <a href={'/discord'}>
                  <FaDiscord size={20} aria-hidden={'true'} />
                  {'Join the Discord'}
                  <ArrowUpRight size={17} aria-hidden={'true'} />
                </a>
              </Link>
              <Link asChild variant={'nav'} target={'_blank'} rel={'noopener noreferrer'} fontSize={'sm'} gap={'2'} justifyContent={'center'}>
                <a href={'/github'}>
                  <FaGithub size={16} aria-hidden={'true'} />
                  {'Contribute on GitHub'}
                </a>
              </Link>
            </Stack>
          </Box>
          <Text color={'home.muted'} fontSize={'sm'} textAlign={'center'} mt={'10'} lineHeight={'tall'}>
            {'An unofficial port of '}
            <Link asChild variant={'nav'} target={'_blank'} rel={'noopener noreferrer'} textDecoration={'underline'} textUnderlineOffset={'3px'}>
              <a href={'https://vanillatweaks.net'}>{'Vanilla Tweaks'}</a>
            </Link>
            {', made for Minecraft Bedrock Edition.'}
          </Text>
        </Box>
        <Box css={styles.rail}>
          <AdSlotPlaceholder placement={'homepageRightSidebar'} format={'rail'} />
        </Box>
      </Grid>
    </Box>
  );
}
