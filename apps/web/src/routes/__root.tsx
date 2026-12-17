import { AdSenseAutoAds, AdSenseProvider } from '@bt/adsense';
import { useGoogleAnalytics } from '@bt/analytics';
import { Toaster } from '@/components/Toaster';
import { ADSENSE_CONFIG } from '@/config/adsense';
import { ANALYTICS_CONFIG } from '@/config/analytics';
import { usePageViewTracking } from '@/hooks/usePageViewTracking';
import { PackImportProvider } from '@/contexts/PackImportContext';
import { system } from '@/theming';
import { Box, ChakraProvider, Flex } from '@chakra-ui/react';
import { TanStackDevtools } from '@tanstack/react-devtools';
import type { QueryClient } from '@tanstack/react-query';
import { ReactQueryDevtoolsPanel } from '@tanstack/react-query-devtools';
import {
  HeadContent,
  Scripts,
  createRootRouteWithContext,
  useRouterState,
} from '@tanstack/react-router';
import { TanStackRouterDevtoolsPanel } from '@tanstack/react-router-devtools';
import { JSX } from 'react';
import Footer from '../components/Footer';
import Header from '../components/Header';
import { OpeningBlock } from '../intro/OpeningBlock';
import { introScript, startPlayer } from '../intro/start';
import appCss from '../styles.css?url';

if (!import.meta.env.SSR) {
  startPlayer();
}

interface MyRouterContext {
  queryClient: QueryClient;
}

/** Crawlers reject relative og:image/twitter:image, so social cards need an absolute origin. */
const SITE_URL = 'https://bedrocktweaks.net';

export const Route = createRootRouteWithContext<MyRouterContext>()({
  head: () => ({
    meta: [
      {
        charSet: 'utf-8',
      },
      {
        name: 'viewport',
        content: 'width=device-width, initial-scale=1',
      },
      {
        title: 'Bedrock Tweaks',
      },
      {
        name: 'author',
        content: 'DrAv0011',
      },
      {
        name: 'description',
        content: 'We tweak parts of vanilla Minecraft Bedrock that we believe can be a little better through resource packs, addons, and crafting tweaks. Ported Vanilla Tweaks to Minecraft Bedrock.',
      },
      {
        name: 'keywords',
        content: 'vanilla,tweaks,vanillatweaks,vanilla tweaks,minecraft,texture pack,resource,pack,resourcepack,bedrock,bedrock vanilla tweaks,mcpe vanilla tweaks,vanilla tweaks mcpe,vanilla tweaks bedrock,vanilla tweaks mobile,bedrock tweaks,mcpe tweaks,minecraft pocket edition,mcpe,vanilla tweaks pocket edition,bedrocktweaks,mcpetweaks,vanillatweaksmcpe,minecraft bedrock,minecraft bedrock edition,vanilla tweaks minecraft,vanilla tweaks datapack,vanilla tweaks texture pack,vanilla tweaks resource pack,minecraft bedrock texture pack,mcpe texture pack,minecraft bedrock resource pack',
      },
      {
        property: 'og:title',
        content: 'Bedrock Tweaks',
      },
      {
        property: 'og:description',
        content: 'We tweak parts of vanilla Minecraft Bedrock that we believe can be a little better through resource packs, addons, and crafting tweaks. Ported Vanilla Tweaks to Minecraft Bedrock.',
      },
      {
        property: 'og:image',
        content: `${SITE_URL}/assets/images/banner.png?v=3`,
      },
      {
        property: 'og:url',
        content: SITE_URL,
      },
      {
        property: 'og:type',
        content: 'website',
      },
      {
        name: 'twitter:card',
        content: 'summary_large_image',
      },
      {
        name: 'twitter:title',
        content: 'Bedrock Tweaks',
      },
      {
        name: 'twitter:description',
        content: 'We tweak parts of vanilla Minecraft Bedrock that we believe can be a little better through resource packs, addons, and crafting tweaks. Ported Vanilla Tweaks to Minecraft Bedrock.',
      },
      {
        name: 'twitter:url',
        content: SITE_URL,
      },
      {
        name: 'twitter:image',
        content: `${SITE_URL}/assets/images/banner.png?v=3`,
      },
    ],
    links: [
      {
        // The @font-face lives in appCss, so the font is only discovered after the
        // stylesheet has been fetched and parsed. Preloading starts it in parallel.
        rel: 'preload',
        as: 'font',
        type: 'font/woff2',
        href: '/fonts/Urbanist/Urbanist-VariableFont_wght.woff2',
        crossOrigin: 'anonymous',
      },
      {
        rel: 'icon',
        type: 'image/x-icon',
        href: '/favicon.ico?v=3',
      },
      {
        rel: 'apple-touch-icon',
        href: '/logo192.png?v=3',
      },
      {
        rel: 'manifest',
        href: '/manifest.json?v=3',
      },
      {
        rel: 'stylesheet',
        href: appCss,
      },
    ],
  }),

  shellComponent: RootDocument,
});

function RootDocument({ children }: { children: React.ReactNode }): JSX.Element {
  useGoogleAnalytics(ANALYTICS_CONFIG.measurementId);
  usePageViewTracking();
  const isHomePage = useRouterState({ select: state => state.location.pathname === '/' });

  return (
    <html lang={'en'}>
      <head>
        <HeadContent />
      </head>
      <body>
        {/* Start before hydration so the page never flashes behind the intro. */}
        <dialog id={'bt-intro'} aria-label={'Bedrock Tweaks'} suppressHydrationWarning>
          <button type={'button'} aria-label={'Skip intro'}>
            <canvas aria-hidden={'true'} suppressHydrationWarning />
            <OpeningBlock />
          </button>
        </dialog>
        <script dangerouslySetInnerHTML={{ __html: introScript }} suppressHydrationWarning />
        <ChakraProvider value={system}>
          <AdSenseProvider clientId={ADSENSE_CONFIG.clientId}>
            {!isHomePage && <AdSenseAutoAds />}
            {/* The background is its own fixed layer rather than a background-attachment:
                fixed on the scrolling element. Both pin the image to the viewport, but
                fixed attachment repaints it on every scroll frame, while a fixed element
                is composited once and left alone. */}
            <Box
              position={'fixed'}
              inset={0}
              zIndex={0}
              pointerEvents={'none'}
              bgImage={'url(/assets/images/background.png)'}
              bgSize={'cover'}
              bgPos={'center'}
            />

            <Flex
              direction={'column'}
              minH={'100vh'}
              position={'relative'}
              zIndex={1}
              bgImage={'bedrockFade'}
            >
              <Header />
              <Box flex={1}>
                <PackImportProvider>{children}</PackImportProvider>
              </Box>
              <Footer />
              <Toaster />
            </Flex>
          </AdSenseProvider>
        </ChakraProvider>

        {import.meta.env.DEV && (
          <TanStackDevtools
            config={{
              position: 'bottom-right',
            }}
            plugins={[
              {
                name: 'Tanstack Router',
                render: <TanStackRouterDevtoolsPanel />,
              },
              {
                name: 'Tanstack Query',
                render: <ReactQueryDevtoolsPanel />,
              },
            ]}
          />
        )}
        <Scripts />
      </body>
    </html>
  );
}
