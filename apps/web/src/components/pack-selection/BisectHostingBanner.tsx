import type { Section } from '@/models';
import { Link } from '@/theming/components';
import { PACK_FORMAT } from '@/utils/packs';
import { Image } from '@chakra-ui/react';
import type { JSX } from 'react';

const banners = {
  mobile: {
    src: 'https://www.bisecthosting.com/partners/custom-banners/253876b3-49a8-47fd-8deb-c9390893c717.webp',
    width: 1086,
    height: 180,
  },
  sidebar: {
    src: 'https://www.bisecthosting.com/partners/custom-banners/36ed4925-a513-4942-a5d0-cfbf68400d8a.webp',
    width: 1026,
    height: 630,
  },
};

interface BisectHostingBannerProps {
  section: Section;
  placement: keyof typeof banners;
}

export function BisectHostingBanner({ section, placement }: BisectHostingBannerProps): JSX.Element {
  return (
    <Link asChild target={'_blank'} rel={'noopener noreferrer sponsored'} display={'block'} width={'full'}>
      <a href={`https://bisecthosting.com/drav_dev?r=${PACK_FORMAT[section].prefix}`}>
        <Image asChild w={'full'} h={'auto'} borderRadius={'md'}>
          <img {...banners[placement]} alt={'BisectHosting'} loading={'lazy'} />
        </Image>
      </a>
    </Link>
  );
}
