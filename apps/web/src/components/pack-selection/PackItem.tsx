import { usePackSelectionActions } from '@/contexts';
import { Pack, Section } from '@/models';
import { PackCard } from '@/theming/components';
import { getApiUrl } from '@/utils/api';
import { Box, Image, Text, VStack } from '@chakra-ui/react';
import { JSX, memo } from 'react';

function getPackIconUrl(section: Section, categoryId: string, pack: Pack): string | undefined {
  const path = pack.iconPath ?? (pack.iconExtension && `files/${categoryId}/${pack.id}/pack_icon.${pack.iconExtension}`);

  return path && `${getApiUrl(true)}/static/${section}/${path}`;
}

interface PackItemProps {
  pack: Pack;
  categoryId: string;
  selected: boolean;
  conflictsWith?: string;
  /** Eager load the icon: only worth it for categories open on first paint. */
  eager?: boolean;
}

/**
 * Memoised, and takes `selected` as a prop rather than reading it from the selection
 * state: a category renders up to 58 of these, and recomputing the Chakra styles for
 * all of them on every click is what made the interaction slow. Cards update when
 * their selection or conflict warning changes.
 */
function PackItemComponent({ pack, categoryId, selected, conflictsWith, eager }: PackItemProps): JSX.Element {
  const { togglePack, section } = usePackSelectionActions();

  const handleClick = (): void => {
    if (pack.disabled) {
      return;
    }

    togglePack(categoryId, pack.id);
  };

  // Resolved server-side, so the browser asks for the right extension once. Undefined
  // means the pack ships no icon at all; the 90px box is still reserved so a missing
  // icon does not reflow the grid.
  const iconUrl = getPackIconUrl(section, categoryId, pack);

  return (
    // asChild rather than as={'button'}: a real <button> is focusable and
    // keyboard-operable, and Chakra's polymorphic `as` does not accept `type`.
    // aria-disabled instead of disabled keeps the card discoverable by screen
    // readers, which is the point of the visual "disabled" overlay.
    <PackCard
      asChild
      state={pack.disabled ? 'disabled' : selected ? 'selected' : 'idle'}
    >
      <button
        type={'button'}
        onClick={handleClick}
        aria-pressed={selected}
        aria-disabled={pack.disabled}
      >
        {/* A <button> only admits phrasing content, so everything inside is a span;
            they are flex items either way, which blockifies them. */}
        <VStack as={'span'} gap={'2'} alignItems={'center'}>
          <Box as={'span'} display={'block'} position={'relative'} boxSize={'90px'}>
            {iconUrl && (
              <Image
                src={iconUrl}
                alt={`${pack.name} icon`}
                w={'90px'}
                h={'90px'}
                objectFit={'cover'}
                imageRendering={'pixelated'}
                loading={eager ? 'eager' : 'lazy'}
              />
            )}

            {pack.disabled && (
              <Image
                src={'/assets/images/disabled_overlay.png'}
                alt={''}
                position={'absolute'}
                top={0}
                left={0}
                w={'90px'}
                h={'90px'}
              />
            )}
          </Box>

          <Text as={'span'} fontWeight={'semibold'} opacity={pack.disabled ? 0.7 : 1} color={'fg'}>
            {`${pack.name} `}
          </Text>

          {pack.description && (
            <Text as={'span'} fontSize={'sm'} opacity={pack.disabled ? 0.7 : 1} color={'home.muted'} lineHeight={'short'}>
              {`${pack.description} `}
            </Text>
          )}

          {pack.message && (
            <Text
              as={'span'}
              fontSize={'xs'}
              opacity={pack.disabled ? 0.7 : 1}
              color={`status.${pack.message.severity}`}
              dangerouslySetInnerHTML={{ __html: pack.message.text }}
            />
          )}

          {conflictsWith && (
            <Text as={'span'} color={'status.warn'} fontSize={'xs'} lineClamp={2}>
              {`Conflicts with ${conflictsWith}`}
            </Text>
          )}
        </VStack>

        {pack.version && (
          <Text
            as={'span'}
            fontSize={'xs'}
            opacity={pack.disabled ? 0.7 : 1}
            color={'home.muted'}
          >
            {pack.minEngineVersion
              ? `v${pack.version} · Bedrock ${pack.minEngineVersion.join('.')}+`
              : pack.version}
          </Text>
        )}
      </button>
    </PackCard>
  );
}

export const PackItem = memo(PackItemComponent);
