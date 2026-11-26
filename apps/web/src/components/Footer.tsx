import { Link } from '@/theming/components';
import { useAppVersion } from '@/hooks/api/useAppVersion';
import { Flex, Image, Text } from '@chakra-ui/react';
import { FaDiscord } from 'react-icons/fa';
import { JSX } from 'react';

export default function Footer(): JSX.Element {
  const currentYear = new Date().getFullYear();
  const { version } = useAppVersion();

  return (
    <Flex
      as={'footer'}
      bg={'bg'}
      color={'fg'}
      py={'4'}
      px={{ base: '4', sm: '8' }}
      justify={'center'}
      align={'center'}
      position={'relative'}
      _after={{
        content: '""',
        position: 'absolute',
        insetInline: 0,
        bottom: 0,
        height: '1px',
        // Continue the footer background into the space reserved by a bottom anchor ad.
        boxShadow: '0 100vmax 0 100vmax {colors.bg}',
        clipPath: 'inset(100% 0 -200vmax)',
        pointerEvents: 'none',
      }}
    >
      <Flex
        direction={{ base: 'column', md: 'row' }}
        align={'center'}
        gap={{ base: '2', md: '0' }}
        fontWeight={'medium'}
      >
        <Flex align={'center'} gap={'2'}>
          <Text>
            {'© Bedrock Tweaks '}
            {currentYear}
          </Text>
          {version && (
            <>
              <Text>{'|'}</Text>
              <Text>{`v${version}`}</Text>
            </>
          )}
        </Flex>

        <Text mx={'2'} hideBelow={'md'}>
          {'|'}
        </Text>

        <Link to={'/privacy'} variant={'nav'}>
          {'Privacy Policy'}
        </Link>

        <Text mx={'2'} hideBelow={'md'}>
          {'|'}
        </Text>

        <Link to={'/terms'} variant={'nav'}>
          {'Terms and Conditions'}
        </Link>

        <Text mx={'2'} hideBelow={'md'}>
          {'|'}
        </Text>

        <Link asChild variant={'nav'} target={'_blank'} rel={'noopener noreferrer'}>
          <a href={'/discord'} aria-label={'Join the Discord'}>
            <FaDiscord size={20} />
          </a>
        </Link>

        <Text mx={'2'} hideBelow={'md'}>
          {'|'}
        </Text>

        <Link asChild variant={'nav'} className={'group'} display={'inline-block'} fontSize={'sm'} color={'home.muted'} _hover={{ color: 'fg', textDecoration: 'none' }}>
          <a href={'https://drav.dev'} aria-label={'by drav.dev'}>
            {'by'}
            <Image
              src={'/assets/images/drav_dev-white.svg'}
              alt={'drav.dev'}
              display={'inline-block'}
              h={'3.121ex'}
              w={'auto'}
              ml={'0.45em'}
              verticalAlign={'-0.973ex'}
              opacity={0.75}
              transitionProperty={'opacity'}
              transitionDuration={'moderate'}
              _groupHover={{ opacity: 1 }}
            />
          </a>
        </Link>
      </Flex>
    </Flex>
  );
}
