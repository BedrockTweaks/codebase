import { Box, Text, useSlotRecipe } from '@chakra-ui/react';
import { JSX, ReactNode, useEffect, useRef, useState } from 'react';

interface AdSlotPlaceholderProps {
  placement: string;
  format: 'banner' | 'rail' | 'responsive';
  children?: ReactNode;
}

export function AdSlotPlaceholder({ placement, format, children }: AdSlotPlaceholderProps): JSX.Element {
  const recipe = useSlotRecipe({ key: 'adSlot' });
  const styles = recipe({ format });
  const contentRef = useRef<HTMLDivElement>(null);
  const [adVisible, setAdVisible] = useState(false);
  const hasAd = Boolean(children);

  useEffect(() => {
    const content = contentRef.current;

    if (!hasAd || !content) {
      return;
    }

    let creative: HTMLIFrameElement | null = null;

    const measure = (): void => {
      const bounds = creative?.getBoundingClientRect();
      const visible = creative && (creative.checkVisibility?.({ opacityProperty: true, visibilityProperty: true })
        ?? getComputedStyle(creative).visibility === 'visible');

      setAdVisible(Boolean(visible && bounds && bounds.width > 1 && bounds.height > 1));
    };

    const resize = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(measure);

    const synchronize = (): void => {
      const frame = content.querySelector<HTMLIFrameElement>('ins[data-ad-status="filled"] iframe');

      if (frame !== creative) {
        resize?.disconnect();
        creative = frame;

        if (frame) {
          resize?.observe(frame);
        }
      }

      measure();
    };

    const mutations = new MutationObserver(synchronize);

    mutations.observe(content, {
      subtree: true,
      childList: true,
      attributeFilter: ['data-ad-status', 'class', 'style', 'hidden'],
    });
    synchronize();

    return (): void => {
      mutations.disconnect();
      resize?.disconnect();
    };
  }, [hasAd]);

  return (
    <Box as={'aside'} aria-label={'Advertisement'} data-ad-placement={placement} css={styles.root}>
      <Box css={styles.viewport} data-ad-visible={children && adVisible ? '' : undefined}>
        <Box css={styles.placeholder} data-ad-placeholder={''}>
          <Text css={styles.label}>{'Advertisement'}</Text>
          <Text css={styles.hint}>{'An ad may load here'}</Text>
        </Box>
        {children && <Box css={styles.content} ref={contentRef}>{children}</Box>}
      </Box>
    </Box>
  );
}
